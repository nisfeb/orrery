// orrery's page: a reader with buttons over /apps/orrery/api. Pure render
// functions first (tested under node), then the app that wires them to
// the API and the beacon stream.
(function () {
  'use strict';
  var API = '/apps/orrery/api';
  var KEEP = '/grubbery/api/keep/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/beacon/rev';

  // ---- render, pure ----
  function esc(s) {
    return String(s).replace(/[<>&"']/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtValue(v) {
    if (v === null || v === undefined) return '<span class="muted">cleared</span>';
    if (typeof v === 'object' && !Array.isArray(v) && typeof v.ref === 'string') {
      return '<a href="#body/' + esc(v.ref) + '">' + esc(v.ref) + '</a>';
    }
    // a twin: the same body on another ship (version 89)
    if (typeof v === 'object' && !Array.isArray(v) && typeof v.ship === 'string' && typeof v.id === 'string') return esc(v.id) + ' on ' + esc(v.ship);
    if (typeof v === 'string') return esc(ownClock(v));
    return esc(JSON.stringify(v));
  }
  // a fact that is a whole stamp is told on the reader's clock; other text as it is
  function ownClock(s) { return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(s) ? fmtTime(s) : s; }
  // a stamp in plain words on the reader's own clock: today 14:05, yesterday
  // 09:10, 21 Dec 14:05, and the year when it is another one. The ship speaks
  // UTC, a day with no time stays that day, and a stamp it cannot parse is
  // shown as it came
  function fmtTime(t, now) {
    if (!t) return '';
    var bare = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(t)), d = bare ? new Date(+bare[1], bare[2] - 1, +bare[3]) : new Date(String(t));
    if (isNaN(d.getTime())) return esc(String(t).replace('T', ' ').replace('Z', ''));
    now = new Date(now || Date.now());
    var days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    var day = days === 0 ? 'today' : days === -1 ? 'yesterday' : days === 1 ? 'tomorrow' :
      d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + (d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear());
    return day + (bare ? '' : ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()));
  }
  // when something happened, for a column or a line of its own: 12 min ago, 2 h ago, Yesterday, 21 Dec
  function when(t, now) {
    var ms = (now || Date.now()) - Date.parse(t);
    if (!t || isNaN(ms)) return fmtTime(t, now);
    if (ms >= 0 && ms < 86400000 && !/^\d{4}-\d\d-\d\d$/.test(t)) return ms < 60000 ? 'Just now' : ms < 3600000 ? Math.floor(ms / 60000) + ' min ago' : Math.floor(ms / 3600000) + ' h ago';
    var s = fmtTime(t, now).replace(/ \d\d:\d\d$/, '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function source(s) { s = s || {}; return '<code>' + esc(s.kind || '') + '</code> ' + esc(s.id || ''); }
  // an inline run of ids: linked by name when the state is at hand, the
  // id on hover
  function links(ids, byId) {
    return (ids || []).map(function (b) {
      var known = byId && byId[b];
      return '<a href="#body/' + esc(b) + '" title="' + esc(b) + '">' + esc(known && known.name ? known.name : b) + '</a>';
    }).join(', ');
  }
  // free text, such as an action's title, escaped, each id in it the ship
  // has a name for read as that name
  function namedText(t, byId) {
    return esc(t).replace(/\b[a-z]+\/[a-z0-9][a-z0-9.-]*/g, function (id) {
      var known = byId && byId[id];
      return known && known.name ? esc(known.name) : id;
    });
  }
  function badge(s) { return '<span class="badge ' + esc(s) + '">' + esc(s) + '</span>'; }
  // a table: its head row, then labelled cells, so that on a phone, where
  // the table stacks one row per card, each cell still says which column
  // it came from
  function thead(cols) { return '<table><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>'; }
  function cell(label, html) { return '<td data-label="' + esc(label) + '">' + html + '</td>'; }

  // a situation's phase from its times: closed or cancelled when status says
  // so, over once its (actual or scheduled) end has passed, under way once its
  // start has, upcoming while its start is ahead; stored status never says
  // "under way" or "over", the clock does
  function timeOf(b, name) {
    var v = b && b.attrs && b.attrs[name];
    return v && !Array.isArray(v) && typeof v.value === 'string' ? v.value : '';
  }
  // a bare date is a whole day here, not a midnight in UTC
  function isBare(t) { return /^\d{4}-\d\d-\d\d$/.test(String(t)); }
  function localDay(t) { var d = new Date(t); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function past(t, now) { return isBare(t) ? t <= localDay(now) : t <= now; }
  function phase(b, now) {
    var st = timeOf(b, 'status');
    if (st === 'closed' || st === 'cancelled') return st;
    var end = timeOf(b, 'ended') || timeOf(b, 'ends');
    var start = timeOf(b, 'started') || timeOf(b, 'starts');
    now = now || new Date().toISOString();
    // a bare end date is over once that day has passed, unless it says it has already ended
    if (end && (isBare(end) && !timeOf(b, 'ended') ? localDay(now) > end : past(end, now))) return 'over';
    if (start && past(start, now)) return 'under way';
    if (start) return 'upcoming';
    return st || 'open';
  }
  function index(state) {
    var byId = Object.create(null);
    ((state && state.bodies) || []).forEach(function (b) { byId[b.id] = b; });
    return byId;
  }
  // a list of situations, wherever one is shown: cards by name with the
  // phase and start, the id as subtext, soonest first (a start in the past
  // is ongoing and comes before one still ahead), then the ones with the
  // most open actions, then by name; never in id order and never a run of
  // bare ids. Without the state each card is named by its id. With a
  // limit, the first that many and a count of the rest.
  function startOf(b) { return timeOf(b, 'started') || timeOf(b, 'starts'); }
  function pendingOf(state) {
    var pending = Object.create(null);
    ((state && state.actions) || []).forEach(function (a) { (a.about || []).forEach(function (id) { pending[id] = (pending[id] || 0) + 1; }); });
    return pending;
  }
  function soonest(ids, state) {
    var byId = index(state), pending = pendingOf(state);
    return (ids || []).map(function (id) { return byId[id] || { id: id, name: id, attrs: {} }; }).sort(function (a, b) {
      var sa = startOf(a), sb = startOf(b);
      if (sa !== sb) { if (!sa) return 1; if (!sb) return -1; return sa < sb ? -1 : 1; }
      var na = pending[a.id] || 0, nb = pending[b.id] || 0;
      if (na !== nb) return nb - na;
      return (a.name || a.id).toLowerCase() < (b.name || b.id).toLowerCase() ? -1 : 1;
    });
  }
  function situationCards(ids, state, limit) {
    var open = soonest(ids, state), pending = pendingOf(state);
    var more = limit && open.length > limit ? open.length - limit : 0;
    if (more) open = open.slice(0, limit);
    var out = '<div class="bodies">';
    open.forEach(function (b) {
      var n = pending[b.id] || 0;
      out += '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) +
        ' <span class="muted">' + esc(phase(b)) + (startOf(b) ? ', ' + fmtTime(startOf(b)) : '') + '</span>' +
        (n ? ' <span class="muted">' + n + ' open action' + (n === 1 ? '' : 's') + '</span>' : '') +
        '<span class="id">' + esc(b.id) + '</span></a>';
    });
    return out + '</div>' + (more ? '<p class="muted">and ' + more + ' more</p>' : '');
  }

  // the bodies view (version 58): every body a node, every ref
  // attribute an edge, laid out in three dimensions and drawn on a
  // canvas; a click picks a node or an edge and the pane beside it
  // says what the ship knows. The list a hundred bodies made was not
  // something to read; the shape of the connections is.
  var KIND_COLORS = { person: '#f9a804', place: '#3b82f6', thing: '#10b981', org: '#8b5cf6', situation: '#ef4444', activity: '#f97316', note: '#6b7280', sphere: '#0f766e' };
  var EVENT_KINDS = { situation: true, activity: true };
  // hidden: the kinds the owner turned off (version 68), each a
  // checkbox above the diagram. A hidden event kind (situation,
  // activity) folds: two bodies that share one are a line saying how
  // many, beside what else relates them ("son · 25 events"). Any other
  // hidden kind is left off with its lines. The default hides only
  // activities: an open situation is what the ship works on, and from
  // 58 to 67 the default view hid every one. false is that default and
  // true or nothing hides nothing, as the tests and the pane ask
  var DEFAULT_HIDDEN = { activity: true };
  function graphOf(state, showPast, hidden) {
    if (hidden === false) hidden = DEFAULT_HIDDEN;
    if (!hidden || hidden === true) hidden = {};
    var FOLDED_KINDS = {};
    Object.keys(EVENT_KINDS).forEach(function (k) { if (hidden[k]) FOLDED_KINDS[k] = true; });
    var folding = Object.keys(FOLDED_KINDS).length > 0;
    var nodes = [], byId = Object.create(null), edges = [], seen = Object.create(null);
    (state.bodies || []).forEach(function (b) {
      var st = b.attrs && b.attrs.status, closed = !!(st && !Array.isArray(st) && (st.value === 'closed' || st.value === 'cancelled'));
      if (b.kind === 'situation' && closed && !showPast) return;
      if (hidden[b.kind] && !EVENT_KINDS[b.kind]) return;
      var n = { id: b.id, kind: b.kind, name: b.name || b.id, body: b, closed: closed, degree: 0 };
      nodes.push(n); byId[b.id] = n;
    });
    function edge(from, to, attr, at) {
      if (!byId[from] || !byId[to] || from === to) return;
      var key = from < to ? from + '|' + to + '|' + attr : to + '|' + from + '|' + attr;
      if (seen[key]) return;
      seen[key] = true;
      edges.push({ from: from, to: to, attr: attr, at: at });
      byId[from].degree += 1; byId[to].degree += 1;
    }
    nodes.forEach(function (n) {
      Object.keys(n.body.attrs || {}).forEach(function (a) {
        var rows = n.body.attrs[a];
        (Array.isArray(rows) ? rows : [rows]).forEach(function (r) {
          if (r && r.value && typeof r.value === 'object' && r.value.ref) edge(n.id, r.value.ref, a, r.at);
        });
      });
      (n.body.involved || []).forEach(function (sid) { edge(n.id, sid, 'involved', ''); });
    });
    // a person's relationship to the owner ("son", "wife") is text, not a
    // ref, and it is the line a relationship diagram is for
    var me = state.me || 'person/me';
    nodes.forEach(function (n) {
      if (n.kind !== 'person' || n.id === me) return;
      var r = n.body.attrs && n.body.attrs.relationship;
      r = Array.isArray(r) ? r[0] : r;
      if (r && typeof r.value === 'string' && r.value.trim()) edge(me, n.id, r.value.trim(), r.at || '');
    });
    if (folding) {
      var pairs = Object.create(null), order = [];
      var line = function (from, to) {
        var key = from < to ? from + '|' + to : to + '|' + from;
        if (!pairs[key]) { pairs[key] = { from: from, to: to, words: [], shared: 0, at: '' }; order.push(key); }
        return pairs[key];
      };
      edges.forEach(function (e) {
        if (FOLDED_KINDS[byId[e.from].kind] || FOLDED_KINDS[byId[e.to].kind]) return;
        var l = line(e.from, e.to);
        if (l.words.indexOf(e.attr) < 0) l.words.push(e.attr);
      });
      nodes.forEach(function (ev) {
        if (!FOLDED_KINDS[ev.kind]) return;
        var with_ = [];
        edges.forEach(function (e) {
          var other = e.from === ev.id ? e.to : e.to === ev.id ? e.from : null;
          if (other && !FOLDED_KINDS[byId[other].kind] && with_.indexOf(other) < 0) with_.push(other);
        });
        for (var i = 0; i < with_.length; i++) for (var j = i + 1; j < with_.length; j++) line(with_[i], with_[j]).shared += 1;
      });
      nodes.forEach(function (n) { n.degree = 0; });
      edges = order.map(function (key) {
        var l = pairs[key];
        // involved is what participants says from the other end: one word
        var words = l.words.length > 1 ? l.words.filter(function (w) { return w !== 'involved'; }) : l.words.slice();
        if (l.shared) words.push(l.shared + (l.shared === 1 ? ' event' : ' events'));
        byId[l.from].degree += 1; byId[l.to].degree += 1;
        return { from: l.from, to: l.to, attr: words.join(' \u00b7 '), at: l.at };
      });
      nodes = nodes.filter(function (n) { return !FOLDED_KINDS[n.kind]; });
    }
    // a body with no line is off the diagram (scattered round the rest,
    // they read as an orbit); the finder and byId still reach it
    return { nodes: nodes.filter(function (n) { return n.degree > 0; }), all: nodes, edges: edges, byId: byId, me: me };
  }
  // what a line says, read from its first end: a situation's participants
  // are each a participant
  function edgeWord(attr) { return attr === 'participants' ? 'participant' : attr; }
  // bodies that look like one: two of a kind that share a ship (the one
  // whose own ship it is counts most) or a name, a situation's name on
  // the same day only (one title recurs: two ballets are two ballets).
  // Into is the surer body: the owner, else the one whose own ship it
  // is, else the one with more attributes, so the owner is never merged
  // away; and a body with a sure match is offered no weaker one.
  function dayOf(b) {
    var a = b.attrs || {}, r = a.starts || a.started;
    r = Array.isArray(r) ? r[0] : r;
    return r && typeof r.value === 'string' ? r.value.slice(0, 10) : '';
  }
  function dupesOf(state) {
    var me = state.me || 'person/me', groups = Object.create(null), pairs = [], said = Object.create(null);
    function put(k, b, why, strong) { (groups[k] = groups[k] || []).push({ b: b, why: why, strong: strong }); }
    (state.bodies || []).forEach(function (b) {
      if (b.ship) put(b.kind + '|' + String(b.ship).toLowerCase(), b, 'both are ' + b.ship, true);
      (b.aliases || []).forEach(function (a) {
        var t = String(a).trim().toLowerCase();
        if (/^~[a-z]+(-[a-z]+)*$/.test(t)) put(b.kind + '|' + t, b, 'both are ' + t, false);
      });
      if (b.kind === 'person') rowsAt(b, 'email').forEach(function (r) { var e = typeof r.value === 'string' ? r.value.trim().toLowerCase() : ''; if (e) put('person|email|' + e, b, 'one email address in common', false); });
      var n = String(b.name || '').trim().toLowerCase();
      if (n && n.charAt(0) !== '~') put(b.kind + '|name|' + n + (b.kind === 'situation' ? '|' + dayOf(b) : ''), b, b.kind === 'situation' ? 'the same name, the same day' : 'the same name', false);
    });
    function rank(b) { return (b.id === me ? 1e9 : 0) + (b.ship ? 1e6 : 0) + Object.keys(b.attrs || {}).length; }
    Object.keys(groups).forEach(function (k) {
      var g = groups[k], strong = g.some(function (x) { return x.strong; });
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        var a = g[i].b, b = g[j].b;
        if (a.id === b.id) continue;
        // two ships are two people, whatever they are called
        if (!strong && a.ship && b.ship && String(a.ship).toLowerCase() !== String(b.ship).toLowerCase()) continue;
        var into = rank(a) >= rank(b) ? a : b, from = into === a ? b : a, key = from.id + '|' + into.id;
        if (said[key]) continue;
        said[key] = true;
        pairs.push({ from: from, into: into, why: g[i].why, strong: strong });
      }
    });
    var sure = Object.create(null);
    pairs.forEach(function (p) { if (p.strong) sure[p.from.id] = true; });
    // the owner is merged into only on a ship the other body holds as its
    // own: an alias it carries may be a wrong one a merge brought
    return pairs.filter(function (p) { return (p.strong || !sure[p.from.id]) && (p.into.id !== me || p.strong); })
      .sort(function (x, y) { return (y.strong ? 1 : 0) - (x.strong ? 1 : 0); });
  }
  // what the tidy section offers: each likely duplicate with a merge, and
  // each body with no connection at all with a open and a delete. Different
  // is not offered: the ship has no place to remember that two are not the same
  function tidyCard(state, open, gone) {
    // what the owner merged or deleted from this page is gone from the
    // list at once, whatever a refresh caught mid-way brings back
    gone = gone || {};
    var dupes = dupesOf(state).filter(function (d) { return !gone[d.from.id] && !gone[d.into.id]; }), g = graphOf(state, true, true);
    var linked = Object.create(null);
    g.nodes.forEach(function (n) { linked[n.id] = true; });
    // a sphere is ended from its own page, which says who loses it
    var loose = g.all.filter(function (n) { return n.kind !== 'sphere' && !linked[n.id] && !gone[n.id] && n.id !== (state.me || 'person/me'); });
    var nm = function (b) { return esc(b.name || b.id); };
    return '<div id="tidy" class="g2">' +
      card('Probably the same', wcRows(dupes.map(function (d) {
        return wcRow('i:' + d.into.kind, '<a href="#body/' + esc(d.from.id) + '">' + nm(d.from) + '</a> and <a href="#body/' + esc(d.into.id) + '">' + nm(d.into) + '</a>',
          esc(d.why.replace(/^./, function (c) { return c.toUpperCase(); })) + '. Merging folds ' + nm(d.from) + ' into ' + nm(d.into) + '.',
          wcBtn('Merge', 'data-merge="' + esc(d.from.id) + '" data-into="' + esc(d.into.id) + '"', 's p'));
      }), 'Nothing looks like the same one twice.')) +
      card('Connected to nothing', (loose.length ? '<p class="hint">Nothing links these to anything else. Some are worth keeping for what they say; the rest can go.</p>' : '') + wcRows(loose.map(function (n) {
        var facts = Object.keys(n.body.attrs || {}).length;
        return wcRow('i:' + n.kind, '<a href="#body/' + esc(n.id) + '">' + esc(n.name) + '</a>', esc(n.kind) + ' \u00b7 ' + facts + (facts === 1 ? ' fact' : ' facts'),
          '<a class="btn s" href="#body/' + esc(n.id) + '">Open</a>' + wcBtn('Delete', 'data-delete-body="' + esc(n.id) + '" data-name="' + esc(n.name) + '"', 's d'));
      }), 'Everything is connected to something.')) + '</div>';
  }
  // the pane with nothing picked: what to do, and what the colours are
  function emptyPane() {
    return '<p class="muted">Nothing picked. Tap a body to centre on it, or a line to see what it says.</p>' +
      '<ul class="legend">' + Object.keys(KIND_COLORS).map(function (k) { return '<li><i style="background:' + KIND_COLORS[k] + '"></i>' + esc(k) + '</li>'; }).join('') + '</ul>';
  }
  // what the pane says of a node: the body's current attributes and its
  // connections, each a link that picks the other end
  function nodePane(n, g) {
    var out = '<h2>' + esc(n.kind) + '</h2><p><strong>' + esc(n.name) + '</strong> <a class="muted" href="#body/' + esc(n.id) + '">' + esc(n.id) + ' &rarr;</a></p>';
    var attrs = Object.keys(n.body.attrs || {}).sort();
    if (attrs.length) {
      out += '<table><tbody>';
      attrs.forEach(function (a) {
        var rows = n.body.attrs[a];
        (Array.isArray(rows) ? rows : [rows]).forEach(function (r) { if (r) out += '<tr><th>' + esc(a) + '</th><td>' + fmtValue(r.value) + '</td></tr>'; });
      });
      out += '</tbody></table>';
    }
    var links = g.edges.filter(function (e) { return e.from === n.id || e.to === n.id; });
    // what is going on before who and where (version 131)
    var sitLast = function (e) { var o = g.byId[e.from === n.id ? e.to : e.from]; return o && o.kind === 'situation' ? 0 : 1; };
    links.sort(function (x, y) { return sitLast(x) - sitLast(y); });
    if (links.length) {
      out += '<h3>Connections</h3><ul class="links">';
      links.forEach(function (e) {
        var other = e.from === n.id ? e.to : e.from, o = g.byId[other];
        out += '<li><span class="muted">' + esc(e.attr) + '</span> <a href="#" data-pick="' + esc(other) + '">' + esc(o ? o.name : other) + '</a></li>';
      });
      out += '</ul>';
    }
    return out;
  }
  function edgePane(e, g) {
    var a = g.byId[e.from], b = g.byId[e.to];
    return '<h2>connection</h2><p><a href="#" data-pick="' + esc(e.from) + '">' + esc(a ? a.name : e.from) + '</a> <span class="muted">' + esc(e.attr) + '</span> <a href="#" data-pick="' + esc(e.to) + '">' + esc(b ? b.name : e.to) + '</a></p>' +
      (e.at ? '<p class="muted">since ' + fmtTime(e.at) + '</p>' : '');
  }

  // the state rides along for the names, phases and open-action counts of
  // the situations the body is involved in
  // a row another ship sent says whose it is: the person carrying that
  // ship, marked as theirs (version 93)
  function byWho(by, state, owners) {
    by = String(by || '');
    if (by.indexOf('owner/~') === 0) {
      var sh = by.slice(6);
      var lbl = '';
      var list = (owners && Array.isArray(owners.ships)) ? owners.ships : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].ship === sh && list[i].label) { lbl = list[i].label; break; }
      }
      return '<span class="peer" title="from ' + esc(sh) + '">you (' + esc(lbl || sh) + ')</span>';
    }
    if (by.charAt(0) !== '~') return esc(by);
    var who = ((state && state.bodies) || []).filter(function (b) { return b.ship === by; })[0];
    return '<span class="peer" title="from ' + esc(by) + '">' + esc(who ? who.name || who.id : by) + '</span>';
  }

  // a value struck as wrong goes from every source and the writer
  // refuses it after; a correction names a string or a ref, nothing else
  function notTrue(id, attr, value, big) {
    var named = typeof value === 'string' ? value : (value && typeof value === 'object' && typeof value.ref === 'string' ? value.ref : '');
    if (!named) return '';
    return big ? ' <button type="button" class="btn s" data-correct="' + esc(id) + '" data-attr="' + esc(attr) + '" data-value="' + esc(named) + '">Not true</button>' :
      ' <button class="small" data-correct="' + esc(id) + '" data-attr="' + esc(attr) + '" data-value="' + esc(named) + '" aria-label="not true">not true</button>';
  }
  // the owner's own words, which the ship turns into actions: filed as
  // proposals, or done at once. On a body it is about that body; under
  // an action it answers that action.
  // the ship's last reply to each box, kept past the redraw its actions cause
  var replied = Object.create(null);
  function instructBox(about, action, hint) {
    var k = esc(about + '|' + action);
    return '<div class="instruct"><label class="f">' + (action ? 'Answer it in words' : 'Tell the ship in words') + '<textarea class="i" rows="2" data-instruct-text="' + k + '" placeholder="' + esc(hint) + '"></textarea></label>' +
      '<div class="bar"><button type="button" class="btn s p" data-instruct="' + k + '">Do it</button><button type="button" class="btn s" data-instruct="' + k + '" data-propose="1">Propose</button> <span class="hint" data-instruct-note="' + k + '">' + esc(replied[about + '|' + action] || '') + '</span></div></div>';
  }

  var MOVES = { waiting: ['dismissed'], proposed: ['approved', 'dismissed'], approved: ['done', 'failed', 'dismissed'], claimed: ['dismissed'] };
  var ASSIGNABLE = ['task', 'note'];
  // whose an action is: for someone else, or sent from another ship
  function forWhom(a, state) {
    var who = a && a.payload && a.payload.assignee && a.payload.assignee.ref;
    var from = a && a.payload && a.payload.twin;
    var out = '';
    if (from) out += ' <span class="peer">from ' + esc(nameOfShip(from.ship, state)) + ', for you</span>';
    else if (who && who !== 'person/me') out += ' <span class="peer">for ' + esc(nameOfBody(who, state)) + '</span>' +
      (a.status === 'approved' ? ' <span class="muted">sent to them; open here until they finish it</span>' : '');
    return out;
  }
  function assignBox(a, state) {
    var cur = (a.payload && a.payload.assignee && a.payload.assignee.ref) || '';
    var people = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.id !== 'person/me'; });
    var shown = people.map(function (p) { return Object.assign({}, p, { name: (p.name || p.id) + (p.ship ? ' (their orrery)' : '') }); });
    return '<div class="f assign"><span>Who does it</span><span class="bar">' + personPicker('assign-who', shown, { blank: 'me', current: cur }) +
      '<button type="button" class="btn s" data-assign="' + esc(a.id) + '">Assign</button></span></div>';
  }
  var REFINABLE = ['task', 'calendar', 'message'];
  // the claimant is the by of the last claimed step in the history
  function claimant(a) {
    var who = '';
    ((a && a.history) || []).forEach(function (h) { if (h && h.status === 'claimed') who = h.by || ''; });
    return who;
  }
  // what an action will do, shown before it is approved: the recipient,
  // the text, the channel, a calendar event's times or that it is a
  // cancel. A title says what the proposer meant; the payload is what
  // the executor sends.
  function payloadLine(p, byId) {
    var keys = Object.keys(p || {}).filter(function (k) { return k !== 'why' && k !== 'twin' && k !== 'priority' && k !== 'snooze_until'; }).sort();
    if (!keys.length) return '';
    return '<div class="payload">' + keys.map(function (k) {
      // a time counted in milliseconds is told as a time
      var ms = /_ms$/.test(k) && typeof p[k] === 'number';
      return '<span class="muted">' + esc((ms ? k.slice(0, -3) : k).replace(/_/g, ' ')) + '</span> ' + (ms ? fmtTime(new Date(p[k]).toISOString()) : namedValue(p[k], byId));
    }).join(' &middot; ') + '</div>';
  }
  // why the proposer proposed it, in its words: the generator's sentence,
  // the message a reader read, the owner's own instruction
  function whyLine(p, byId) {
    return p && typeof p.why === 'string' && p.why ? '<div class="why"><span class="muted">why</span> ' + namedText(p.why, byId) + '</div>' : '';
  }
  // a value as a person reads it: a body it names by that body's name (its
  // id when the ship has no name for it), linked; anything else as it is
  function namedValue(v, byId) {
    var id = typeof v === 'string' ? v : (v && typeof v === 'object' && typeof v.ref === 'string' ? v.ref : '');
    if (id && /^[a-z0-9-]+\/[^\s]+$/.test(id) && (byId[id] || typeof v === 'object' || id.indexOf('person/') === 0)) return links([id], byId);
    return fmtValue(v);
  }
  var MOVE_LABEL = { approved: 'Approve', dismissed: 'Dismiss', done: 'Mark done', failed: 'It failed' };
  function moveButtons(a, forward) {
    return (MOVES[a.status] || []).filter(function (s) { return !forward || s === 'approved' || s === 'done'; }).map(function (s) {
      return '<button type="button" class="btn s' + (s === 'approved' || (forward && s === 'done') ? ' p' : s === 'dismissed' || s === 'failed' ? ' d' : '') + '" data-move="' + esc(a.id) + ':' + s + '">' + MOVE_LABEL[s] + '</button>';
    }).join('');
  }
  // an open action marked high whose due has passed and that is not
  // snoozed is late (version 110): the ship nags about it every fifteen
  // minutes, and the Inbox shows it first and in red. How late, in ms
  function lateBy(a, now) {
    var p = a.payload || {};
    if ((a.status !== 'proposed' && a.status !== 'approved') || p.priority !== 'high' || !a.due) return 0;
    var due = Date.parse(a.due), snooze = Date.parse(p.snooze_until || '');
    if (isNaN(due) || due >= now || (!isNaN(snooze) && snooze > now)) return 0;
    return now - due;
  }
  function span(ms) {
    var m = Math.round(ms / 60000);
    return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  }
  // the Late card (version 110): each late action with how late, and what to do about it
  function lateCard(actions, byId, now) {
    var late = actions.filter(function (a) { return lateBy(a, now) > 0; });
    if (!late.length) return '';
    return card('Late', '<div class="rows">' + late.map(function (a) {
      return '<div class="row"><span class="dot r"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div><span class="bad">Due ' + fmtTime(a.due) + ', ' + span(lateBy(a, now)) + ' ago.</span> ' +
        'High priority, so it nags every 15 minutes.</div></span><span class="e">' + moveButtons(a, true) +
        '<button type="button" class="btn s" data-snooze="' + esc(a.id) + '">Snooze 1 h</button>' +
        '<button type="button" class="btn s" data-due-open="' + esc(a.id) + '" data-due-now="' + esc(a.due || '') + '">Move due</button></span></div>';
    }).join('') + '</div>', { cls: 'late amb', icon: 'clock' });
  }
  // the whole Inbox: its head, the filters, the box for words, then the list
  function inbox(actions, state, now, filter, opts) {
    now = now || Date.now(); filter = filter || 'waiting'; opts = opts || {};
    return '<div class="bar"><h1>Inbox</h1><span class="grow"></span>' +
      '<button type="button" class="btn" data-catch-up="1">' + icon('spark') + 'Catch it up now</button>' +
      '<button type="button" class="btn p" data-new-action="1">' + icon('plus') + 'New action</button></div>' +
      inboxChips(opts.all || actions, filter, now, opts.closed) +
      inboxList(actions, state, filter, now, opts) +
      '<details class="fold"><summary>Tell the ship in words</summary>' +
      instructBox('', '', 'Tell the ship anything: "Dana was not in Barcelona", "Sam and Samuel are one person", "never propose calls"') + '</details>';
  }

  // following Armillary (version 96): which settings run on the AI this
  // ship's Armillary vendor gives it, and a way back for each the owner
  // picked by hand. Nothing shows on a ship without Armillary.
  var ARM_NAMES = { generator: 'Proposals', mail: 'Mail reader', chat: 'Chat reader', telegram: 'Telegram reader', read: 'Text you hand in', browsing: 'Browsing reader', search: 'Place lookups' };
  // the DMs and channels the ship holds, offered beside the Tlon reader's lists
  var chatLists = { dms: [], channels: [] };
  function labelOf(item) { return item.name ? esc(item.name) + ' <small class="muted">' + esc(item.id) + '</small>' : esc(item.id); }
  function pickedList(kind, ids) {
    var known = {};
    chatLists[kind].forEach(function (x) { known[x.id] = x; });
    if (!ids.length) return '<ul class="picked" data-picked="' + kind + '"><li class="muted" data-empty="1">none picked</li></ul>';
    return '<ul class="picked" data-picked="' + kind + '">' + ids.map(function (id) {
      return '<li data-id="' + esc(id) + '">' + labelOf(known[id] || { id: id }) + ' <button class="small" data-unpick="' + kind + '">remove</button></li>';
    }).join('') + '</ul>';
  }
  function matchesHtml(kind, q) {
    q = (q || '').trim().toLowerCase();
    var picked = {};
    Array.prototype.forEach.call(view.querySelectorAll('[data-picked="' + kind + '"] li[data-id]'), function (li) { picked[li.dataset.id] = true; });
    var hits = chatLists[kind].filter(function (x) { return !picked[x.id] && (!q || (x.name || '').toLowerCase().indexOf(q) >= 0 || x.id.toLowerCase().indexOf(q) >= 0); });
    if (!hits.length) return q ? '<li class="muted">nothing matches</li>' : '';
    return hits.slice(0, 30).map(function (x) { return '<li><button class="small" data-pick="' + kind + '" data-id="' + esc(x.id) + '">add</button> ' + labelOf(x) + '</li>'; }).join('') +
      (hits.length > 30 ? '<li class="muted">' + (hits.length - 30) + ' more; type to narrow</li>' : '');
  }
  // lists the reader held that are now empty (version 111): an update
  // once emptied an owner's; emptying them here clears the flag
  function listsGone(c, seen) {
    seen = seen || {};
    var had = (seen.dms || 0) + (seen.channels || 0);
    if (!had || (c.dms && c.dms.length) || (c.channels && c.channels.length)) return '';
    return '<p class="bad">Your DM and channel lists are empty, but the read of ' + fmtTime(seen.at) + ' held ' + (seen.dms || 0) + ' DM' + (seen.dms === 1 ? '' : 's') + ' and ' + (seen.channels || 0) + ' channel' + (seen.channels === 1 ? '' : 's') +
      '. Until you pick them again the reader reads every DM and no channel. If you emptied them on purpose, save them empty here and this goes.</p>';
  }
  // the co-owner ships: on the main ship the ones paired, the offers it holds and a form to add one;
  // on a co-owner ship who the main ship is. Anything that ends a pairing is asked first, by its handler
  function ownersCard(ow, state) {
    ow = obj(ow);
    var row = function (dot, title, sub, end) {
      return '<div class="row">' + (dot.length > 1 ? '<span class="muted">' + icon(dot) + '</span>' : '<span class="dot ' + dot + '"></span>') + '<span class="m"><b>' + title + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + '</span><span class="e">' + (end || '') + '</span></div>';
    };
    var btn = function (label, cls, attrs) { return '<button type="button" class="btn ' + cls + '" ' + attrs + '>' + esc(label) + '</button>'; };
    var out;
    if (ow.mode === 'delegate') {
      var mismatch = ow.primary_version && ow.local_version && ow.primary_version !== ow.local_version;
      out = '<div class="rows">' + row(ow.error || ow.permission_wait ? 'r' : 'g', 'Connected as co-owner to <code>' + esc(ow.primary || '') + '</code>',
        (ow.last_seen ? 'Last contact: ' + fmtTime(ow.last_seen) + '.' : 'Waiting for the first reply from the main ship.') +
        (mismatch ? ' The main ship is v' + esc(String(ow.primary_version)) + '; this ship is v' + esc(String(ow.local_version)) + '. Update the desk for a matching page.' : '')) + '</div>';
      if (ow.permission_wait) out += '<p class="bad">Waiting for <code>/orrery/</code> permission on Permits. Approve it on both ships if you have not.</p>';
      else if (ow.error) out += '<p class="bad">' + esc(ow.error) + '</p>';
      out += '<p class="hint">Adding or revoking other co-owner ships, making or ending keys, and backup and restore happen on <code>' + esc(ow.primary || '') + '</code>. Sharing a sphere and stopping it work here, and are signed with this ship\'s name.</p>' +
        '<div class="bar">' + btn('Disconnect from ' + (ow.primary || 'the main ship'), 'd', 'data-owner-leave="1"') + '</div>';
      return card('Ships that run as you', out, { id: 'co-owners', icon: 'key' });
    }
    var offers = Array.isArray(ow.offers) ? ow.offers : [], ships = Array.isArray(ow.ships) ? ow.ships : [];
    out = '<p class="sec">Pair other ships you control, such as a work or social ship, so they act on this ship\'s orrery with the full say you have. The readers and the executor keep running only here.</p>' +
      '<div class="rows">' + row('g', 'This ship', 'Primary. This one holds everything.', '<span class="pill a">primary</span>') + '</div>';
    if (offers.length && !ships.length) {
      out += '<div class="kick">Offered to this ship</div><div class="rows">' + offers.map(function (o) {
        return row('a', '<code>' + esc(o.host || '') + '</code>' + (o.label ? ' ' + esc(o.label) : ''), 'Offers full co-owner access to its orrery. Accepting makes this ship a co-owner of it.',
          btn('Accept', 's p', 'data-owner-accept="' + esc(o.host || '') + '"') + btn('Decline', 's', 'data-owner-decline="' + esc(o.host || '') + '"'));
      }).join('') + '</div>';
    }
    if (!ships.length) out += '<p class="sec">No other ship is paired yet.</p>';
    else out += '<div class="rows">' + ships.map(function (x) {
      // the ship keeps an old last seen, so only an answer since the invite counts
      var waiting = !(Date.parse(x.last_seen) >= Date.parse(x.added));
      return row(waiting ? 'w' : 'g', '<code>' + esc(x.ship || '') + '</code>' + (x.label ? ' ' + esc(x.label) : ''),
        'Added ' + fmtTime(x.added) + (waiting ? '. Not answered yet.' : '. Last seen ' + fmtTime(x.last_seen) + '.'),
        '<span class="pill ' + (waiting ? 'w' : 'g') + '">' + (waiting ? 'Not answered yet' : 'Connected') + '</span>' +
        btn(waiting ? 'Cancel' : 'Revoke', 's d', 'data-owner-drop="' + esc(x.ship || '') + '"' + (waiting ? ' data-waiting="1"' : '')));
    }).join('') + '</div>';
    out += '<div id="owner-add-form" class="form"><div class="f2"><label class="f">Ship<input class="i" name="ship" placeholder="~work-ship"></label>' +
      '<label class="f">Label<input class="i" name="label" maxlength="64" placeholder="work"></label></div>' + btn('Add a ship', 'p', 'data-owner-add="1"') + '</div>';
    return card('Ships that run as you', out, { id: 'co-owners', icon: 'key' });
  }
  function ownerBanner(ow) {
    ow = obj(ow);
    if (ow.mode !== 'delegate') return { html: '', warn: false };
    var p = esc(ow.primary || '');
    if (ow.permission_wait) {
      return {
        warn: true,
        html: '<span>Waiting for <code>/orrery/</code> permission on Permits to connect to <code>' + p + '</code>.</span>' +
          '<button class="small" data-owner-retry="1">retry</button>' +
          '<button class="small danger" data-owner-leave="1">disconnect</button>',
      };
    }
    if (ow.error) {
      return {
        warn: true,
        html: '<span>Primary ship <code>' + p + '</code>: ' + esc(ow.error) + '</span>' +
          '<button class="small" data-owner-retry="1">retry</button>' +
          '<button class="small danger" data-owner-leave="1">disconnect</button>',
      };
    }
    if (ow.primary_version && ow.local_version && ow.primary_version !== ow.local_version) {
      return {
        warn: false,
        html: '<span>Connected to <code>' + p + '</code> (v' + esc(String(ow.primary_version)) + '; this ship is v' + esc(String(ow.local_version)) + ' &mdash; update desk for matching UI).</span>',
      };
    }
    return { html: '', warn: false };
  }
  function importPreview(s, filename) {
    if (!s) return '';
    var parts = [
      (s.bodies || 0) + ' bodies',
      (s.observations || 0) + ' observations',
      (s.actions || 0) + ' actions',
      (s.docs || 0) + ' docs',
    ];
    var warn = (s.existing_bodies || s.existing_actions)
      ? '<p class="bad">This will replace ' + (s.existing_bodies || 0) + ' existing bodies and ' + (s.existing_actions || 0) + ' existing actions on this ship. Active shares will be cleared.</p>'
      : '<p class="muted">Active shares will be cleared on import.</p>';
    return '<p><strong>' + esc(filename || 'snapshot.jam') + '</strong> \u00b7 from <code>' + esc(s.from_ship || '') + '</code>' +
      (s.exported_at ? ' (' + fmtTime(s.exported_at) + ')' : '') +
      (s.version != null ? ' \u00b7 v' + esc(String(s.version)) : '') + '</p>' +
      '<p>' + esc(parts.join(', ')) + '.</p>' + warn +
      '<p><button class="danger" data-import-apply="1">replace ship state</button>' +
      '<button data-import-cancel="1">cancel</button></p>';
  }
  var DUMP_SAYS = { processing: ['Reading\u2026', 'a'], filed: ['Filed', 'g'], error: ['Not read', 'r'], needs_target: ['Needs you', 'w'] };
  function dumpSays(status) { var w = DUMP_SAYS[status || 'filed']; return w ? wcPill(w[0], w[1]) : wcPill(status); }
  // what the ship says of a text it could not read, with the way to put it right
  function dumpError(e) {
    return /^no model configured/.test(e) ? 'No model is set up, so the ship cannot read this. <a href="#settings/assistant">Set one up in Settings</a>, then try again.' : esc(e);
  }
  // the texts opened with See the text, by id: the list redraws while one
  // is on its way, so the list draws them and not the answer
  var dumpOpen = Object.create(null);
  function dumpText(id) { return dumpOpen[id] === undefined ? '' : '<pre class="dump-preview">' + esc(dumpOpen[id]) + '</pre>'; }
  // dumpTitle(dump): its title, or the first line with words in it, past
  // the header, numbers and times that a subtitle file begins with
  function dumpTitle(d) {
    var line = String(d.preview || '').replace(/^\s*WEBVTT[^\n]*(\n[^\n]*\S[^\n]*)*/, '').split('\n').filter(function (l) { return /\p{L}/u.test(l) && l.indexOf('-->') < 0; })[0] || '';
    return String(d.title || '').trim() || clip(line.trim(), 60) || capital(d.kind || '') || 'Pasted text';
  }
  function dumpLists(dumps, state) {
    dumps = Array.isArray(dumps) ? dumps : [];
    var bodies = (state && Array.isArray(state.bodies)) ? state.bodies : [];
    var byId = Object.create(null);
    bodies.forEach(function (b) { byId[b.id] = b; });
    var spheres = bodies.filter(function (b) { return b.kind === 'sphere'; });
    var sphereOpts = '<option value="sphere/home">Home</option>' + spheres.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name || s.id) + '</option>';
    }).join('');
    var openSits = bodies.filter(function (b) { return b.kind === 'situation' || b.kind === 'activity'; })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    var otherBodies = bodies.filter(function (b) { return b.kind !== 'situation' && b.kind !== 'activity' && b.kind !== 'sphere'; })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    var targetOpts = '<option value="">Pick a body\u2026</option>' +
      '<optgroup label="Situations &amp; activities">' + openSits.map(function (b) {
        return '<option value="' + esc(b.id) + '">' + esc((b.name || b.id) + ' (' + b.id + ')') + '</option>';
      }).join('') + '</optgroup>' + (otherBodies.length ? '<optgroup label="Other bodies">' + otherBodies.map(function (b) {
        return '<option value="' + esc(b.id) + '">' + esc((b.name || b.id) + ' (' + b.id + ')') + '</option>';
      }).join('') + '</optgroup>' : '');
    var knownSpheres = Object.create(null);
    knownSpheres['sphere/home'] = true;
    spheres.forEach(function (s) { knownSpheres[s.id] = true; });

    var need = dumps.filter(function (d) { return d.status === 'needs_target'; });
    var rest = dumps.filter(function (d) { return d.status !== 'needs_target'; });
    var out = '';
    if (need.length) {
      out += card('Needs a word from you', '<div class="rows" id="dump-needs">' + need.map(function (d) {
        var cands = Array.isArray(d.candidates) ? d.candidates : [];
        var sug = d.suggested_new || {};
        var sugName = sug.name || d.title || 'New situation';
        var rawSp = (sug.sphere || '').trim();
        var itemSphereOpts = sphereOpts;
        if (rawSp && knownSpheres[rawSp]) {
          itemSphereOpts = sphereOpts.replace('value="' + esc(rawSp) + '"', 'value="' + esc(rawSp) + '" selected');
        } else if (rawSp) {
          itemSphereOpts = '<option value="" selected>Choose sphere (suggested: ' + esc(rawSp) + ')</option>' + sphereOpts;
        }
        var truncNote = d.truncated ? ' <span class="bad">Clipped to 28 KB for extraction.</span>' : '';
        var opts = targetOpts;
        if (cands.length) opts = opts.replace('</option>', '</option><optgroup label="Suggested">' + cands.map(function (c) {
          return '<option value="' + esc(c.id) + '" title="' + esc(c.reason || '') + '">' + esc(c.name || (byId[c.id] && byId[c.id].name) || c.id) + '</option>';
        }).join('') + '</optgroup>');
        return '<div class="row dump-item" data-dump-box="' + esc(d.id) + '"><span class="dot w"></span><span class="m"><b>' + esc(dumpTitle(d)) + '</b>' +
          '<div>' + esc(d.question || 'Where should this go?') + '</div>' +
          '<details class="dump-more"><summary>Its text, or a new situation</summary>' + dumpSays('needs_target') + ' <span class="muted">' + fmtTime(d.created) + ' &middot; ' + esc(String(d.text_len || 0)) + ' B</span>' + truncNote +
          (d.summary ? '<p>' + esc(d.summary) + '</p>' : '') + (d.preview ? '<pre class="dump-preview">' + esc(d.preview) + '</pre>' : '') +
          '<p><label class="field">A new situation <input data-dump-new-name="' + esc(d.id) + '" value="' + esc(sugName) + '"></label> ' +
          '<label class="field">Sphere <select data-dump-new-sphere="' + esc(d.id) + '">' + itemSphereOpts + '</select></label> ' +
          '<button type="button" class="btn s p" data-dump-create-id="' + esc(d.id) + '">Make it and file</button> ' +
          '<button type="button" class="btn s d" data-dump-drop="' + esc(d.id) + '">Discard</button></p></details></span>' +
          '<span class="e"><select class="i" data-dump-select="' + esc(d.id) + '" aria-label="Where it goes">' + opts + '</select>' +
          '<button type="button" class="btn s p" data-dump-pick-id="' + esc(d.id) + '">Go on</button></span></div>';
      }).join('') + '</div>', { cls: 'amb' });
    }
    return out + card('Recent', !rest.length ? '<p class="muted">Nothing handed in yet.</p>' : '<div class="rows" id="dump-recent">' + rest.map(function (d) {
      var tgtLink = d.target ? '<a href="#body/' + esc(d.target) + '">' + esc((byId[d.target] && byId[d.target].name) || capital(String(d.target).replace(/^[^/]*\//, '').replace(/-/g, ' '))) + '</a>' : '';
      var sub = d.status === 'filed' ? plural2(d.filed_obs || 0, 'fact', 'facts') + ', ' + plural2(d.filed_acts || 0, 'action', 'actions') + '. ' + fmtTime(d.created)
        : d.status === 'error' ? 'Not read. Your text is kept. ' + fmtTime(d.created) : (d.status === 'processing' ? 'Reading. ' : '') + fmtTime(d.created);
      var truncNote = d.truncated ? '<p class="bad">Clipped to 28 KB for extraction.</p>' : '';
      var fold = (d.summary || d.preview ? '<p>' + esc(d.summary || clip(d.preview, 160)) + '</p>' : '') + (d.error ? '<p class="bad">' + dumpError(d.error) + '</p>' : '') + truncNote +
        '<div class="bar"><button type="button" class="btn s d" data-dump-drop="' + esc(d.id) + '">Delete</button></div>';
      return '<div class="row dump-item"><span class="dot ' + (d.status === 'error' ? 'r' : d.status === 'processing' ? 'a' : 'g') + '"></span><span class="m"><b>' + esc(dumpTitle(d)) + '</b>' +
        (tgtLink ? ' &rarr; ' + tgtLink + (d.created_situation ? ' <span class="muted">(new situation)</span>' : '') : '') + '<div>' + sub + '</div>' +
        '<details class="dump-more"' + (dumpOpen[d.id] !== undefined ? ' open' : '') + '><summary>Text and errors</summary>' + fold + '<div id="dump-raw-' + esc(d.id) + '">' + dumpText(d.id) + '</div></details></span>' +
        '<span class="e">' + (d.status === 'error' ? '<button type="button" class="btn s" data-dump-retry="' + esc(d.id) + '">Try again</button>' : '') +
        '<button type="button" class="btn s q" data-dump-view="' + esc(d.id) + '">See</button></span></div>';
    }).join('') + '</div>', {});
  }

  // what a key may do, in words: what it sees, what it may propose, whether it writes, and whether
  // it may file the sensitive attributes it never reads
  function mayText(sc) {
    sc = sc || {};
    var out = [sc.kinds && sc.kinds.length ? 'Sees ' + sc.kinds.map(esc).join(', ') : 'Sees nothing',
      sc.actions && sc.actions.length ? 'Proposes ' + sc.actions.map(esc).join(', ') : 'Proposes nothing', sc.write ? 'Writes facts' : 'Read only'];
    if (sc.sensitive === 'write') out.push('Files sensitive facts');
    return out.join('. ') + '.';
  }
  // a choice as a chip: the box inside it is the field the form reads
  function chipBox(name, value, label, on) {
    return '<label class="chip pick"><input type="checkbox" name="' + name + '" value="' + esc(value) + '"' + (on ? ' checked' : '') + '> ' + esc(label) + '</label>';
  }
  // the keys: each with its name, who it writes as, what it may do, when it was last used (the ship
  // records use to the hour) and when it ends, and a revoke; a form to make one from the schema's kinds
  // and action kinds; a token just made is shown once, until dismissed or the view is left, and never again
  function keys(clients, schema, minted, owners) {
    var isDel = !!(owners && owners.mode === 'delegate');
    var out = '';
    if (isDel) {
      out += '<p class="muted">Minting and revoking keys stay on the primary ship (<code>' + esc(owners.primary || '') + '</code>). Keys minted there also work when sent to this ship.</p>';
    }
    if (minted) {
      out += '<div class="card token"><h2>New key</h2><p>' + esc(minted.name || '') + ' <span class="muted">' + esc(minted.id || '') +
        ' \u00b7 writes as ' + esc(minted.by || '') + '</span></p>' +
        '<p>Its token, shown once. The ship keeps only a hash: put it in the client now.</p>' +
        '<p><code id="token">' + esc(minted.token || '') + '</code></p>' +
        '<p class="bar"><button type="button" class="btn s" data-copy="token">Copy</button><button type="button" class="btn s q" data-dismiss-token="1">Dismiss</button></p></div>';
    }
    var list = '';
    if (!clients || !clients.length) list = '<p class="muted">No keys yet.</p>';
    else {
      var rows = clients.slice().sort(function (a, b) { return (a.made || '') < (b.made || '') ? 1 : -1; });
      list = '<div class="scroll">' + thead(['Name', 'Writes as', 'May', 'Last used', 'Ends', '']);
      rows.forEach(function (c) {
        list += '<tr>' + cell('Name', '<b>' + esc(c.name || '') + '</b><span class="id">' + esc(c.id || '') + (c.made ? ', made ' + fmtTime(c.made) : '') + '</span>') + cell('Writes as', '<span class="mono">' + esc(c.by || '') + '</span>') +
          cell('May', mayText(c.scope)) + cell('Last used', c.used ? when(c.used) : '<span class="muted">never</span>') +
          cell('Ends', c.expires ? fmtTime(c.expires) : 'Never') +
          cell('', isDel ? '' : '<button type="button" class="btn s d" data-revoke="' + esc(c.id || '') + '" data-name="' + esc(c.name || c.id || '') + '">Revoke</button>') + '</tr>';
      });
      list += '</tbody></table></div><p class="hint">Use is recorded to the hour. A revoked key is refused within a second.</p>';
    }
    out += card('Keys', list, { icon: 'key' });
    if (isDel) return out;
    var kinds = Object.keys((schema && schema.kinds) || {}).sort();
    var actions = schema && Array.isArray(schema.actions) && schema.actions.length ? schema.actions : ['task', 'note', 'message', 'home', 'calendar'];
    out += card('New key', '<div id="mint" class="form"><div class="g3">' +
      setField('Name', '<input class="i" name="name" maxlength="200" placeholder="Laptop agent" autocomplete="off">') +
      setField('Writes as', '<input class="i" name="by" maxlength="64" placeholder="the name, if blank" autocomplete="off">') +
      setField('Ends after', '<input class="i" name="expires_days" type="number" min="1" max="3650" placeholder="never">', 'Days. Blank for never.') + '</div>' +
      '<div><div class="sm lbl">What it may see</div><div class="chips">' + kinds.map(function (k) { return chipBox('kinds', k, kindName(plural(k, 2)), true); }).join('') + '</div></div>' +
      '<div><div class="sm lbl">What it may propose</div><div class="chips">' + actions.map(function (k) { return chipBox('actions', k, kindWord(k), false); }).join('') + '</div></div>' +
      '<div class="f2">' + setTog('write', false, 'May write facts') + setTog('sensitive', false, 'May file sensitive facts', 'It never reads them. Needs write.') + '</div>' +
      '<div><button type="button" class="btn p" data-mint="1">Make the key</button></div></div>');
    return out;
  }

  // the parts of the owner's life (version 84): each sphere, what is
  // going on in it, what is filed under it and who filed it, and the
  // filings a model made that wait for the owner; whatever is under no
  // sphere is home's. Since 131 a card leads with its open situations:
  // a situation is the sphere's it is filed under, else the spheres of
  // the bodies it names (its people, its place), else home's. The
  // people, places and the rest fold under a line of counts
  var PLURAL = { person: 'people', activity: 'activities' };
  function plural(k, n) { return n === 1 ? k : PLURAL[k] || k + 's'; }
  function rowsAt(b, a) { var v = b && b.attrs && b.attrs[a]; return !v ? [] : Array.isArray(v) ? v : [v]; }
  function refIn(r) { return r && r.value && typeof r.value === 'object' ? String(r.value.ref || '') : ''; }
  function sphereRefs(b) { return rowsAt(b, 'sphere').map(refIn).filter(Boolean); }
  function situationSpheres(b, byId) {
    var own = sphereRefs(b);
    if (own.length) return own;
    var via = [];
    Object.keys(b.attrs || {}).forEach(function (a) {
      rowsAt(b, a).forEach(function (r) {
        var m = byId[refIn(r)];
        if (m && m.kind !== 'situation') sphereRefs(m).forEach(function (x) { if (via.indexOf(x) < 0) via.push(x); });
      });
    });
    return via.length ? via : ['sphere/home'];
  }
  // is a body in a sphere: a situation by its own or its people's and
  // places' spheres, a sphere as itself, anything else by its own, else Home
  function inSphere(b, sphere, byId) {
    if (!sphere) return true;
    if (b.kind === 'sphere') return b.id === sphere;
    var sp = b.kind === 'situation' ? situationSpheres(b, byId) : sphereRefs(b).length ? sphereRefs(b) : ['sphere/home'];
    return sp.indexOf(sphere) >= 0;
  }
  function kindCounts(list) {
    var n = Object.create(null);
    list.forEach(function (b) { n[b.kind] = (n[b.kind] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).map(function (k) {
      return n[k] + ' ' + plural(k, n[k]);
    }).join(', ');
  }

  function seg(id) { return String(id).split('/').map(encodeURIComponent).join('/'); }

  // ==== the frame ====
  // The shared pieces every area uses. Each is finished here and one line
  // says what it is for.

  // the seven areas in the order the top bar and the phone bar show them
  var AREAS = [
    { id: 'today', label: 'Today', icon: 'today' },
    { id: 'inbox', label: 'Inbox', icon: 'inbox' },
    { id: 'world', label: 'World', icon: 'world' },
    { id: 'capture', label: 'Capture', icon: 'capture' },
    { id: 'journal', label: 'Journal', icon: 'journal' },
    { id: 'sharing', label: 'Sharing', icon: 'share' },
    { id: 'settings', label: 'Settings', icon: 'gear' },
  ];
  // flat one-colour icons, as the path of a 24 box
  var ICONS = {
    today: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    inbox: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5',
    world: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    capture: 'M12 4v11M8 11l4 4 4-4M4 19h16',
    journal: 'M6 3h12v18H6zM9 8h6M9 12h6',
    share: 'M8 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0M22 6a3 3 0 1 0-6 0 3 3 0 0 0 6 0M22 18a3 3 0 1 0-6 0 3 3 0 0 0 6 0M8 11l8-4M8 13l8 4',
    gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
    back: 'M14 6l-6 6 6 6',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4 4',
    person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-5 4-6 8-6s7 1 8 6',
    place: 'M12 21c5-6 7-8 7-11a7 7 0 0 0-14 0c0 3 2 5 7 11M12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
    thing: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
    org: 'M5 21V4h9v17M14 10h5v11M8 8h3M8 12h3M8 16h3',
    situation: 'M5 21V4h13l-3 4 3 4H5',
    activity: 'M5 12a7 7 0 0 1 12-5l2 2M19 5v4h-4M19 12a7 7 0 0 1-12 5l-2-2M5 19v-4h4',
    note: 'M6 3h9l4 4v14H6zM9 12h6M9 16h6',
    sphere: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M4 12c3 3 13 3 16 0',
    plus: 'M12 5v14M5 12h14',
    car: 'M4 16v-4l2-5h12l2 5v4zM7 16v2M17 16v2M4 12h16',
    cloud: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 0 4 4 0 0 1 0 8z',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v4l3 2',
    moon: 'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10',
    eye: 'M2 12c4-8 16-8 20 0-4 8-16 8-20 0M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    key: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8M11 12l8-8M16 7l3 3',
    spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
    rule: 'M5 6h14M5 12h14M5 18h8',
    box: 'M4 7h16v13H4zM4 7l2-3h12l2 3M10 11h4',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    job: 'M4 12h4l2-6 4 12 2-6h4',
    check: 'M5 12l5 5 9-10',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    apps: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01',
    x: 'M6 6l12 12M18 6L6 18',
  };
  // icon(name): inline svg in the text colour, hidden from readers
  function icon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"><path d="' + esc(ICONS[name] || ICONS.more) + '"/></svg>';
  }
  // the registries each area fills in its own block below. SCREEN: the old
  // view name a tab opens. TABS: the tab list, as [slug, label, count] rows
  // or a function of the state that returns them. NEEDS: the GET paths a
  // screen loads, by view name. DRAW (app half): draws a screen.
  // (maps without a prototype, so an address such as #constructor is unknown)
  var SCREEN = Object.create(null), TABS = Object.create(null), NEEDS = Object.create(null);
  // the first tab of an area, when the address names none
  function dict(o) { return Object.assign(Object.create(null), o); }
  var FIRST_TAB = dict({ today: '', inbox: '', world: 'everything', capture: 'dump', journal: 'day', sharing: 'spheres', settings: 'assistant' });
  // the addresses the page used before the overhaul, and where each now opens
  var OLD_ADDRESS = dict({
    explore: ['world', 'everything'], bodies: ['world', 'everything'], dump: ['capture', 'dump'],
    spheres: ['sharing', 'spheres'], sharing: ['sharing', 'spheres'], keys: ['sharing', 'keys'],
  });
  // route(hash) -> { area, tab, name, id }. name picks the screen's
  // requests and drawing; an old address keeps its own. An address nobody knows opens Today.
  function route(hash) {
    var h = String(hash || '').replace(/^#/, '');
    if (h.indexOf('body/') === 0) { var bid = h.slice(5); return { area: 'world', tab: bid.split('/')[0], name: 'body', id: bid }; }
    if (OLD_ADDRESS[h]) return { area: OLD_ADDRESS[h][0], tab: OLD_ADDRESS[h][1], name: h, id: '' };
    var p = h.split('/'), area = p[0];
    if (!AREAS.some(function (a) { return a.id === area; })) area = 'today';
    var tab = area === 'today' || area !== p[0] ? '' : (p[1] || FIRST_TAB[area]), id = '';
    // a sphere's own page: sharing/sphere/<sphere id>/<tab>
    if (area === 'sharing' && p[1] === 'sphere' && p.length >= 4) { tab = p[p.length - 1]; id = p.slice(2, -1).join('/'); }
    return { area: area, tab: tab, name: SCREEN[area](tab, id), id: id };
  }
  // needs(area, tab, id, name) -> the GET paths that screen loads. fetchView
  // loads these and nothing else, so this is also the cost of a screen.
  function needs(area, tab, id, name) {
    var f = NEEDS[name || SCREEN[area](tab, id)];
    return f ? f(id, tab) : ['/state'];
  }
  // the tabs of an area, as rows; counts may come from the state
  function tabList(area, state) {
    var t = TABS[area] || [];
    return typeof t === 'function' ? t(state) : t;
  }
  // tabs(area, list, current): the tab bar, one link a row of [slug, label, count, icon]
  function tabs(area, list, current) {
    return (list || []).map(function (t) {
      return '<a href="#' + esc(area) + '/' + esc(t[0]) + '"' + (t[0] === current ? ' aria-current="page"' : '') + '>' + (t[3] ? icon(t[3]) : '') + esc(t[1]) +
        (t[2] ? ' <span class="count">' + esc(String(t[2])) + '</span>' : '') + '</a>';
    }).join('');
  }
  // card(title, body, opts): a titled box. opts: icon, right (html at the
  // head's end), cls, id. title is escaped, body and right are html.
  function card(title, body, opts) {
    opts = opts || {};
    return '<section class="card' + (opts.cls ? ' ' + esc(opts.cls) : '') + '"' + (opts.id ? ' id="' + esc(opts.id) + '"' : '') + '><header>' +
      (opts.icon ? icon(opts.icon) : '') + '<h2>' + esc(title) + '</h2>' + (opts.right ? '<span class="r">' + opts.right + '</span>' : '') + '</header>' + body + '</section>';
  }
  // dialog(title, body, buttons): what goes inside the one native dialog.
  // buttons are { label, attr, danger }: attr is a data attribute the click
  // handler reads, such as 'data-confirm'. A button with data-close closes.
  function dialog(title, body, buttons) {
    return '<h2 id="dlg-title">' + esc(title) + '</h2><div class="dlg-body">' + body + '</div><div class="dlg-btns">' +
      (buttons || []).map(function (b) {
        return '<button type="button" class="' + (b.danger ? 'danger' : '') + '" ' + esc(b.attr || 'data-close') + '="1">' + esc(b.label) + '</button>';
      }).join('') + '</div>';
  }
  // waitLine(stage, seconds): what a press shows at once. A stage is named
  // only when the page knows it, else it says Working.
  function waitLine(stage, seconds) {
    return '<p class="wait" role="status"><span class="wait-dot" aria-hidden="true"></span>' + esc(stage || 'Working') + '. ' + esc(String(Math.max(0, Math.floor(seconds || 0)))) + ' s</p>';
  }
  // keepForm(dirty, editing, sameAddress): the one question a refresh asks
  // before it draws. Unsaved text on the screen being drawn is kept.
  function keepForm(dirty, editing, sameAddress) { return !!((dirty || editing) && sameAddress); }
  // isCurrent(token, now): an answer whose token is no longer the address
  // on screen is late and is dropped
  function isCurrent(token, now) { return token === now; }
  // tabCache: the last answer of a tab, good while the state's rev stays
  var tabCache = (function () {
    var held = Object.create(null);
    return {
      get: function (key, rev) { var h = held[key]; return h && h.rev === rev ? h.value : undefined; },
      put: function (key, rev, value) { held[key] = { rev: rev, value: value }; },
      drop: function (key) { delete held[key]; },
      clear: function () { held = Object.create(null); },
    };
  })();
  // mayWrite(owners): false on a co-owner ship whose main ship is silent
  function mayWrite(ow) { return !(ow && ow.mode === 'delegate' && (ow.error || ow.permission_wait)); }

  // one block of the raw beacon stream: only its "event:" and "data:"
  // lines carry anything
  function sseEvent(block) {
    var name = '', data = [];
    String(block).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').forEach(function (ln) {
      if (ln.indexOf('event:') === 0) name = ln.slice(6).trim();
      else if (ln.indexOf('data:') === 0) {
        var v = ln.slice(5);
        if (v.charAt(0) === ' ') v = v.slice(1);
        data.push(v);
      }
    });
    return { name: name, data: data.join('\n').trim() };
  }

  // ---- the explorer (version 132): what the ship knows, where each
  // value came from and what each part did, read from the state, every
  // action, the settings page's records and the readers' verdicts. What
  // needs a look comes first, then a table a kind at a time, then the
  // parts. The page alone, over routes the ship already has (phase 1 of
  // specs/2026-10-30-orrery-explorer); nothing here writes
  var READERS = ['telegram', 'chat', 'mail', 'web', 'browsing'];
  var PAST = { over: true, closed: true, cancelled: true };
  function allRows(b) {
    var out = [];
    Object.keys(b.attrs || {}).forEach(function (a) { rowsAt(b, a).forEach(function (r) { if (r) out.push({ attr: a, r: r }); }); });
    return out;
  }
  function srcOf(r) { return r && r.source && typeof r.source === 'object' ? String(r.source.kind || '') : String((r && r.source) || ''); }
  // where a value came from, in a line: the source, who said it, how
  // sure and when
  function whence(r) {
    var s = r && r.source && typeof r.source === 'object' ? r.source : {};
    return [srcOf(r) + (s.id ? ' ' + s.id : ''), r.by ? 'by ' + r.by : '', typeof r.conf === 'number' ? 'conf ' + r.conf : '', r.at ? fmtTime(r.at) : ''].filter(Boolean).join(' · ');
  }
  function plain(v, byId) {
    if (v && typeof v === 'object' && typeof v.ref === 'string') { var b = byId[v.ref]; return b && b.name ? b.name : v.ref; }
    if (v === null || v === undefined) return '';
    return typeof v === 'string' ? v : JSON.stringify(v);
  }
  function clip(t, n) { t = Array.from(String(t)); return t.length > n ? t.slice(0, n - 1).join('') + '…' : t.join(''); }
  function lines(xs) { return [].concat(xs || []).map(String).filter(Boolean); }

  // what needs a look: each check a line that opens to its items, and a
  // check with nothing to say says nothing. The page alone shows it: it
  // never pushes (the owner's choice, 2026-10-30)
  function needsLook(state, acts, rec, verdicts, now) { return needsLookLines(state, acts, rec, verdicts, now).join('') || '<p class="muted">Nothing needs a look.</p>'; }
  // how many lines that tab would show from what Today holds: the state, the open actions and the settings' records
  function needsLookCount(state, acts, rec, now) { return needsLookLines(state, acts, rec, {}, now).length; }
  function needsLookLines(state, acts, rec, verdicts, now) {
    state = state || {}; rec = rec || {}; verdicts = verdicts || {};
    now = now || new Date().toISOString();
    var all = state.bodies || [], byId = index(state), out = [];
    function line(title, items) { out.push('<details class="look"><summary>' + title + '</summary>' + items + '</details>'); }
    function list(xs) { return '<ul>' + xs.join('') + '</ul>'; }
    // a reader whose day went all one way, and not to facts: each day
    // counted by outcome, the last two with their items (GET /explore)
    READERS.forEach(function (r) {
      Object.keys(verdicts[r] || {}).sort().reverse().forEach(function (day) {
        var d = verdicts[r][day] || {}, outs = Object.keys(d.outcomes || {}), o = outs[0];
        if ((d.n || 0) < 10 || outs.length !== 1 || o === 'facts') return;
        line(esc(r) + ' on ' + esc(day) + ': ' + d.n + ' items, every one <strong>' + esc(o) + '</strong>',
          d.items ? list(d.items.slice(0, 10).map(function (e) { return '<li>' + fmtTime(e.at) + ' <span class="muted">' + esc(clip([e.chat || ''].concat(lines(e.notes)).filter(Boolean).join(' \u00b7 '), 160)) + '</span></li>'; })) : '');
      });
    });
    // what the writer refused in the last day, from its trail
    var refused = ((rec.trail || {}).refused) || [];
    if (refused.length) line(refused.length + ' write' + (refused.length === 1 ? '' : 's') + ' the ship refused in the last day',
      list(refused.slice(0, 20).map(function (e) { return '<li>' + fmtTime(e.at) + ' ' + esc(e.op || '') + ' <span class="muted">' + esc(clip([e.by ? 'by ' + e.by : '', e.why || ''].filter(Boolean).join(' \u00b7 '), 200)) + '</span></li>'; })));
    // what the owner turns down more than they take, by who filed it, in
    // the last thirty days: a cause since fixed leaves the list (version
    // 134; the running-late messages, gone in 124, stood there for good)
    var tally = Object.create(null), since30 = new Date(Date.parse(now) - 30 * 86400000).toISOString();
    (acts || []).filter(function (a) { return !a.proposed || a.proposed >= since30; }).forEach(function (a) {
      var k = a.kind + '|' + (a.by || '');
      var t = tally[k] = tally[k] || { kind: a.kind, by: a.by || '', done: 0, dismissed: 0, failed: 0, gone: [] };
      if (a.status === 'done') t.done += 1;
      if (a.status === 'dismissed' || a.status === 'failed') { t[a.status] += 1; t.gone.push(a); }
    });
    Object.keys(tally).sort().forEach(function (k) {
      var t = tally[k], no = t.dismissed + t.failed;
      if (no < 5 || no <= t.done) return;
      t.gone.sort(function (x, y) { return String(y.proposed || '') < String(x.proposed || '') ? -1 : 1; });
      line(esc(t.kind) + ' actions from ' + esc(t.by || 'nobody') + ': ' + t.dismissed + ' dismissed' + (t.failed ? ', ' + t.failed + ' failed' : '') + ', ' + t.done + ' done',
        list(t.gone.slice(0, 10).map(function (a) { return '<li>' + badge(a.status) + ' ' + namedText(a.title || '', byId) + (a.note ? ' <span class="muted">' + esc(clip(a.note, 160)) + '</span>' : '') + '</li>'; })));
    });
    // situations: one that waited on something (needs, waiting on) and
    // ended in the last month with no outcome, and one still open past
    // its end. An event that only happened needs no outcome: on ricsul
    // all 48 such were concerts and lessons (version 134)
    var sits = all.filter(function (b) { return b.kind === 'situation'; });
    var month = new Date(Date.parse(now) - 30 * 86400000).toISOString();
    var endOf = function (b) { return timeOf(b, 'ended') || timeOf(b, 'ends'); };
    var waited = function (b) { return rowsAt(b, 'needs').length || rowsAt(b, 'waiting-on').length; };
    var bare = sits.filter(function (b) { var p = phase(b, now); return (p === 'over' || p === 'closed') && waited(b) && !rowsAt(b, 'outcome').length && endOf(b) >= month; });
    if (bare.length) line(bare.length + ' situation' + (bare.length === 1 ? '' : 's') + ' that waited on something ended in the last thirty days with no outcome', situationCards(bare.map(function (b) { return b.id; }), state, 20));
    var lingering = sits.filter(function (b) { return phase(b, now) === 'over' && !/^(resolved|done|over)$/.test(timeOf(b, 'status')); });
    if (lingering.length) line(lingering.length + ' situation' + (lingering.length === 1 ? '' : 's') + ' still open past the end', situationCards(lingering.map(function (b) { return b.id; }), state, 20));
    // values the asserter was not sure of
    var low = [];
    all.forEach(function (b) { allRows(b).forEach(function (x) { if (typeof x.r.conf === 'number' && x.r.conf < 80) low.push({ b: b, x: x }); }); });
    if (low.length) line(low.length + ' value' + (low.length === 1 ? '' : 's') + ' under 80 confidence',
      list(low.slice(0, 30).map(function (y) { return '<li><a href="#body/' + esc(y.b.id) + '">' + esc(y.b.name || y.b.id) + '</a> ' + esc(y.x.attr) + ': ' + esc(clip(plain(y.x.r.value, byId), 80)) + ' <span class="muted">' + esc(whence(y.x.r)) + '</span></li>'; })));
    // duplicates and the unconnected, as the Bodies page's tidy card has them
    var g = graphOf(state, true, true), linked = Object.create(null);
    g.nodes.forEach(function (n) { linked[n.id] = true; });
    var dupes = dupesOf(state).length, loose = g.all.filter(function (n) { return !linked[n.id] && n.id !== (state.me || 'person/me'); }).length;
    if (dupes || loose) out.push('<p class="look"><a href="#world/tidy">' + dupes + ' possible duplicate' + (dupes === 1 ? '' : 's') + ' and ' + loose + ' with no connection</a> <span class="muted">on the Tidy tab</span></p>');
    // the parts' own word on what went wrong
    var gen = rec.generator_last || {};
    if (gen.error) line('the generator\'s last pass: <strong>' + esc(clip(gen.error, 120)) + '</strong>', '<p class="muted">' + fmtTime(gen.at) + '</p>');
    var failed = (rec.exec_last || {}).failed || [];
    if (failed.length) line(failed.length + ' action' + (failed.length === 1 ? '' : 's') + ' the executor could not carry out',
      list(failed.map(function (f) { return '<li>' + namedText(f.title || f.id || '', byId) + ' <span class="muted">' + esc(clip(f.note || '', 160)) + '</span></li>'; })));
    return out;
  }

  // the table, a kind at a time: one row per body, the columns the
  // attributes most of its kind carry, each value's source on hover;
  // filters and sorting redraw it from the state held
  var exploreFilter = { kind: '', find: '', phase: 'open', sphere: '', source: '', by: '', conf: '', since: '', attr: '', has: 'has', sort: '', desc: false };
  function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
  // kind '' is everyone and everything; a kind the ship does not have is the same
  function exploreKind(state, f) {
    var kinds = Object.create(null);
    (state.bodies || []).forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
    var kind = f.kind && kinds[f.kind] ? f.kind : '';
    return { kinds: kinds, kind: kind, mine: (state.bodies || []).filter(function (b) { return !kind || b.kind === kind; }) };
  }
  function exploreCols(k) {
    var counts = Object.create(null);
    k.mine.forEach(function (b) { Object.keys(b.attrs || {}).forEach(function (a) { counts[a] = (counts[a] || 0) + 1; }); });
    var attrs = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || (a < b ? -1 : 1); });
    return { attrs: attrs, cols: !k.kind ? [] : (k.kind === 'situation' ? ['phase'] : []).concat(attrs.slice(0, k.kind === 'situation' ? 8 : 7)) };
  }
  // what a body is known for, in a few words: the first of the attributes
  // that say it, else its first fact
  var KNOWN_FOR = [['summary', ''], ['relationship', ''], ['description', ''], ['waiting-on', 'Waiting on '], ['needs', 'Needs '], ['starts', 'Starts '], ['renews-on', 'Renews '], ['address', ''], ['phone', ''], ['email', '']];
  function knownFor(b, byId, me) {
    for (var i = 0; i < KNOWN_FOR.length; i++) {
      if (KNOWN_FOR[i][0] === 'waiting-on' && waitsOnMe(b, me)) continue;
      var t = rowsAt(b, KNOWN_FOR[i][0]).map(function (r) { return plain(r.value, byId); }).filter(Boolean).join(', ');
      if (t) return KNOWN_FOR[i][0] === 'needs' ? needsLine(t) : KNOWN_FOR[i][1] + ownClock(t);
    }
    var x = allRows(b).filter(function (y) { return y.attr !== 'twin' && y.attr !== 'geo' && y.attr !== 'sphere'; })[0];
    return x ? capital(x.attr.replace(/-/g, ' ')) + ': ' + ownClock(plain(x.r.value, byId)) : '';
  }
  function lastHeard(b) { return allRows(b).reduce(function (m, x) { return x.r.at && x.r.at > m ? x.r.at : m; }, ''); }
  function exploreRows(state, f, now) {
    state = state || {}; f = f || exploreFilter; now = now || new Date().toISOString();
    var byId = index(state), k = exploreKind(state, f), c = exploreCols(k);
    var since = f.since ? new Date(Date.parse(now) - Number(f.since) * 86400000).toISOString() : '';
    var rows = k.mine.filter(function (b) {
      if (f.find) {
        var w = String(f.find).toLowerCase();
        var hay = [b.name || b.id].concat(b.aliases || [], allRows(b).map(function (x) { return plain(x.r.value, byId); })).join('\n').toLowerCase();
        if (hay.indexOf(w) < 0) return false;
      }
      if (k.kind === 'situation' && f.phase !== 'all' && !!PAST[phase(b, now)] !== (f.phase === 'past')) return false;
      var xs = allRows(b);
      if (f.source && !xs.some(function (x) { return srcOf(x.r) === f.source; })) return false;
      if (f.by && !xs.some(function (x) { return x.r.by === f.by; })) return false;
      if (f.conf && !xs.some(function (x) { return typeof x.r.conf === 'number' && x.r.conf < Number(f.conf); })) return false;
      if (since && !xs.some(function (x) { return x.r.at && x.r.at >= since; })) return false;
      if (f.attr && (rowsAt(b, f.attr).length > 0) !== (f.has !== 'lacks')) return false;
      return inSphere(b, f.sphere, byId);
    });
    var spheresOf = function (b) { return b.kind === 'sphere' ? [] : b.kind === 'situation' ? situationSpheres(b, byId) : sphereRefs(b).length ? sphereRefs(b) : ['sphere/home']; };
    var sphereNames = function (b) { return spheresOf(b).map(function (id) { return byId[id] && byId[id].name ? byId[id].name : id.replace(/^sphere\//, '').replace(/^./, function (ch) { return ch.toUpperCase(); }); }); };
    var text = function (b, col) {
      return col === '@name' ? String(b.name || b.id) : col === '@kind' ? b.kind : col === '@known' ? knownFor(b, byId, state.me) : col === '@sphere' ? sphereNames(b).join(', ') : col === '@last' ? lastHeard(b) :
        col === 'phase' ? phase(b, now) : rowsAt(b, col).map(function (r) { return plain(r.value, byId); }).join(', ');
    };
    var key = f.sort || (k.kind === 'situation' ? 'starts' : '@last'), dir = f.sort ? (f.desc ? -1 : 1) : key === '@last' ? -1 : 1;
    rows.sort(function (a, b) {
      var x = text(a, key), y = text(b, key);
      if (x !== y) { if (!x) return 1; if (!y) return -1; return (x < y ? -1 : 1) * dir; }
      return String(a.name || a.id).localeCompare(String(b.name || b.id));
    });
    var head = function (col, label) { return '<th scope="col"><button class="link" data-explore-sort="' + esc(col) + '">' + esc(label) + (key === col && f.sort ? (f.desc ? ' ↓' : ' ↑') : '') + '</button></th>'; };
    var out = '<div id="explore-rows"><p class="muted">' + rows.length + ' of ' + k.mine.length + ' ' + esc(k.kind ? plural(k.kind, k.mine.length) : 'people and things') + (rows.length > 200 ? ', the first 200 shown' : '') + '</p>';
    if (!rows.length) return out + '</div>';
    out += '<table class="explore"><thead><tr>' + head('@name', 'Name') + head('@kind', 'Kind') + head('@known', 'Known for') + head('@sphere', 'Sphere') + head('@last', 'Last heard') +
      c.cols.map(function (col) { return head(col, col); }).join('') + '</tr></thead><tbody>';
    rows.slice(0, 200).forEach(function (b) {
      var heard = lastHeard(b);
      out += '<tr>' + cell('Name', '<a class="who" href="#body/' + esc(b.id) + '">' + icon(b.kind) + ' ' + esc(b.name || b.id) + '</a>') + cell('Kind', esc(cap(b.kind))) +
        cell('Known for', esc(clip(knownFor(b, byId, state.me), 90))) + cell('Sphere', sphereNames(b).map(function (n) { return '<span class="pill">' + esc(n) + '</span>'; }).join(' ')) +
        cell('Last heard', heard ? '<span class="mut">' + when(heard) + '</span>' : '') + c.cols.map(function (col) {
          if (col === 'phase') return cell(col, esc(phase(b, now)));
          return cell(col, rowsAt(b, col).map(function (r) {
            var t = esc(clip(ownClock(plain(r.value, byId)), 80)), low = typeof r.conf === 'number' && r.conf < 80;
            var inner = r.value && typeof r.value === 'object' && typeof r.value.ref === 'string' ? '<a href="#body/' + esc(r.value.ref) + '">' + t + '</a>' : t;
            return '<span class="v' + (low ? ' low' : '') + '" title="' + esc(whence(r)) + '">' + inner + '</span>';
          }).join(', '));
        }).join('') + '</tr>';
    });
    return out + '</tbody></table></div>';
  }
  function exploreTable(state, f, now) {
    state = state || {}; f = f || exploreFilter;
    var k = exploreKind(state, f), c = exploreCols(k);
    var seenSrc = Object.create(null), seenBy = Object.create(null);
    k.mine.forEach(function (b) { allRows(b).forEach(function (x) { var s = srcOf(x.r); if (s) seenSrc[s] = true; if (x.r.by) seenBy[x.r.by] = true; }); });
    var pick = function (name, label, values, cur, none) {
      return '<label class="field">' + label + ' <select data-explore="' + name + '">' + (none === false ? '' : '<option value="">' + (none || 'any') + '</option>') +
        values.map(function (v) { var val = Array.isArray(v) ? v[0] : v, txt = Array.isArray(v) ? v[1] : v; return '<option value="' + esc(val) + '"' + (String(val) === String(cur) ? ' selected' : '') + '>' + esc(txt) + '</option>'; }).join('') + '</select></label> ';
    };
    var chips = '<button type="button" class="chip" data-explore-kind="" aria-pressed="' + !k.kind + '">Everyone and everything ' + (state.bodies || []).length + '</button>' +
      Object.keys(k.kinds).sort(function (a, b) { return k.kinds[b] - k.kinds[a] || (a < b ? -1 : 1); }).map(function (kd) {
        return '<button type="button" class="chip" data-explore-kind="' + esc(kd) + '" aria-pressed="' + (kd === k.kind) + '">' + esc(cap(plural(kd, k.kinds[kd]))) + ' ' + k.kinds[kd] + '</button>';
      }).join('');
    return '<div id="explore-table"><div class="chips kinds" role="group" aria-label="Kind">' + chips + '</div>' + searchCard(null, f.find) +
      '<details class="more"><summary>More filters</summary><p>' +
      (k.kind === 'situation' ? pick('phase', 'phase', [['open', 'open'], ['past', 'past'], ['all', 'all']], f.phase || 'open', false) : '') +
      pick('source', 'a value from', Object.keys(seenSrc).sort(), f.source) +
      pick('by', 'said by', Object.keys(seenBy).sort(), f.by) +
      pick('conf', 'a value under', [['95', '95 confidence'], ['80', '80 confidence']], f.conf) +
      pick('since', 'a value since', [['1', 'a day ago'], ['7', 'a week ago'], ['30', 'a month ago']], f.since) +
      pick('has', '', [['has', 'has'], ['lacks', 'lacks']], f.has || 'has', false) + pick('attr', '', c.attrs, f.attr, 'any attribute') +
      '</p></details>' + card('Recently changed', exploreRows(state, f, now), { icon: 'clock' }) + '</div>';
  }

  // the parts: what each last did, by its own record, and for each reader
  // its verdicts by day for a week, the last two days item by item
  function partsCard(rec, verdicts) {
    rec = rec || {}; verdicts = verdicts || {};
    var parts = [['generator', rec.generator_last], ['reconcile', rec.reconcile_last], ['executor', rec.exec_last], ['calendar events', rec.calendar_last],
      ['telegram', rec.telegram_last, 'telegram'], ['chat', rec.chat_last, 'chat'], ['mail', rec.mail_last, 'mail'], ['read channel', rec.read_last, 'web'], ['browsing', rec.browsing_last, 'browsing']];
    var out = '<ul class="parts">';
    parts.forEach(function (p) {
      var r = p[1] && typeof p[1] === 'object' ? p[1] : {}, at = r.at || r.pass_at || '';
      var nums = Object.keys(r).filter(function (x) { return typeof r[x] === 'number' && !/^(rev|day|month)$/.test(x); }).slice(0, 10).map(function (x) { return esc(x.replace(/_/g, ' ')) + ' ' + r[x]; });
      var notes = lines(r.notes);
      out += '<li><strong>' + esc(p[0]) + '</strong> <span class="muted">' + (at ? 'last ' + fmtTime(at) : 'no record') + '</span>' +
        (nums.length ? '<br><span class="muted">' + nums.join(' · ') + '</span>' : '') +
        (notes.length ? '<details><summary class="muted">' + notes.length + ' note' + (notes.length === 1 ? '' : 's') + '</summary><ul>' + notes.slice(0, 20).map(function (n) { return '<li>' + esc(clip(n, 200)) + '</li>'; }).join('') + '</ul></details>' : '');
      var v = p[2] ? verdicts[p[2]] || {} : {};
      Object.keys(v).sort().reverse().forEach(function (day) {
        var d = v[day] || {}, outs = d.outcomes || {}, n = d.n || 0;
        var head = esc(day) + ': ' + n + ' item' + (n === 1 ? '' : 's') + (n ? ' (' + Object.keys(outs).map(function (o) { return outs[o] + ' ' + esc(o); }).join(', ') + ')' : '');
        if (!d.items || !d.items.length) { out += '<div class="muted">' + head + '</div>'; return; }
        out += '<details><summary class="muted">' + head + '</summary><ul>' + d.items.slice(0, 50).map(function (e) { return '<li>' + fmtTime(e.at) + ' ' + badge(e.outcome || '') + ' <span class="muted">' + esc(clip([e.chat || '', typeof e.facts === 'number' ? e.facts + ' facts' : ''].concat(lines(e.notes)).filter(Boolean).join(' \u00b7 '), 200)) + '</span></li>'; }).join('') + '</ul></details>';
      });
      out += '</li>';
    });
    return out + '</ul>';
  }
  // facts across every body, the history with the live (version 133):
  // asked of the ship on a press, never on a refresh, since it folds
  // every body. Counts by source and status say how often each source
  // is taken back; a source's id lists everything that one message gave
  var factsFilter = { about: '', source: '', source_id: '', by: '', attr: '', kind: '', status: '', from: '', to: '', since: '', offset: 0 };
  // struck: a retraction the owner made, apart from the ship's own
  // housekeeping, which on ricsul was most of what was taken back
  // (version 134)
  var STATUSES = ['live', 'superseded', 'expired', 'retracted', 'struck', 'future'];
  var STATUS_WORDS = { live: 'Live only', superseded: 'Replaced', expired: 'Expired', retracted: 'Retired by the ship', struck: 'Struck by you', future: 'Not yet true' };
  // About is a name or an id: the page names the subject the ship wants
  function subjectOf(about, state) {
    var t = String(about).trim(), low = t.toLowerCase(), bodies = (state && state.bodies) || [];
    var byId = bodies.filter(function (b) { return b.id === t; })[0];
    if (byId) return byId.id;
    var named = bodies.filter(function (b) { return String(b.name || '').toLowerCase() === low || (b.aliases || []).some(function (a) { return String(a).toLowerCase() === low; }); });
    return named.length ? named[0].id : t;
  }
  function factsQuery(f, now, state) {
    now = now || new Date().toISOString();
    var day = /^\d{4}-\d\d-\d\d$/, pairs = [];
    Object.keys(f).forEach(function (k) {
      if (k === 'offset' || k === 'about' || k === 'from' || k === 'to' || !f[k]) return;
      if (k === 'since' && day.test(f.from || '')) return;
      pairs.push([k, k === 'since' ? new Date(Date.parse(now) - Number(f[k]) * 86400000).toISOString() : f[k]]);
    });
    if (day.test(f.from || '')) pairs.push(['since', f.from + 'T00:00:00Z']);
    if (day.test(f.to || '')) pairs.push(['until', f.to + 'T23:59:59Z']);
    if (String(f.about || '').trim()) pairs.push(['subject', subjectOf(f.about, state)]);
    return pairs.map(function (x) { return encodeURIComponent(x[0]) + '=' + encodeURIComponent(x[1]); }).concat(['offset=' + (f.offset || 0), 'limit=100']).join('&');
  }
  function factsRows(ans, state, sphere) {
    if (!ans) return card('Facts', '<p class="muted">Pick what to see and press Search.</p>', { icon: 'note' });
    if (ans.error) return card('Facts', '<p class="bad">' + esc(ans.error) + '</p>', { icon: 'note' });
    var byId = index(state), out = '';
    var src = ans.by_source || {}, total = function (k) { return Object.keys(src[k]).reduce(function (n, x) { return n + src[k][x]; }, 0); };
    var kinds = Object.keys(src).sort(function (a, b) { return total(b) - total(a); });
    var counts = '';
    if (kinds.length) {
      counts += thead(['source'].concat(STATUSES.map(function (x) { return x === 'retracted' ? 'retired by the ship' : x === 'struck' ? 'struck by you' : x; }), ['you struck'])) + kinds.map(function (k) {
        var c = src[k], all = total(k);
        return '<tr>' + cell('source', esc(k || '(none)')) + STATUSES.map(function (x) { return cell(x, String(c[x] || 0)); }).join('') +
          cell('you struck', all ? Math.round(100 * (c.struck || 0) / all) + '%' : '') + '</tr>';
      }).join('') + '</tbody></table>';
    }
    var who = ans.by || {}, ws = Object.keys(who).sort(function (a, b) { return who[b] - who[a]; });
    if (ws.length) counts += '<p class="muted">by ' + ws.map(function (w) { return esc(w) + ' ' + who[w]; }).join(' \u00b7 ') + '</p>';
    if (counts) out += '<details class="more"><summary>Counts by source and writer</summary><div class="scroll">' + counts + '</div></details>';
    var all = ans.rows || [], from = ans.offset || 0, rows = all;
    if (sphere) rows = all.filter(function (r) { return byId[r.subject] && inSphere(byId[r.subject], sphere, byId); });
    out += '<p class="muted">' + (all.length ? (from + 1) + ' to ' + (from + all.length) + ' of ' : '') + (ans.total || 0) + ' facts, newest recorded first</p>';
    if (sphere && rows.length < all.length) out += '<p class="hint">Narrowed to ' + esc(wcName(state, sphere)) + ': the page hid ' + (all.length - rows.length) + ' of the ' + all.length + ' rows read, which belong to other spheres.</p>';
    if (rows.length) {
      out += '<div class="scroll">' + thead(['Fact', 'From', 'Sure', 'When', '']) + rows.map(function (r) {
        var s = r.source || {}, live = r.status === 'live', val = r.value;
        return '<tr>' + cell('Fact', '<a href="#body/' + esc(r.subject) + '">' + esc(r.name || r.subject) + '</a> <b>' + esc(r.attr) + '</b> ' + esc(clip(ownClock(plain(val, byId)), 80)) + (live ? '' : ' ' + badge(r.class || r.status))) +
          cell('From', '<button class="link" data-facts-source="' + esc((s.kind || '') + '|' + (s.id || '')) + '" title="everything from this source">' + esc(clip((s.kind || '') + (s.id ? ' ' + s.id : ''), 60)) + '</button>' + (r.by && r.by !== s.kind ? '<span class="sec">, ' + esc(r.by) + '</span>' : '')) +
          cell('Sure', '<span class="sec">' + esc(String(r.conf)) + '%</span>') + cell('When', '<span class="sec">' + when(r.seen) + '</span>') +
          cell('', live ? (notTrue(r.subject, r.attr, val, true) + ' <button type="button" class="btn s q" data-private="' + esc(r.id) + '" data-keep="1">Keep private</button>') : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
    }
    if (all.length) out += '<p>' + (from > 0 ? '<button data-facts-page="-1">newer</button>' : '') + (from + all.length < (ans.total || 0) ? '<button data-facts-page="1">older</button>' : '') + '</p>';
    return card((ans.total || 0) + ' fact' + (ans.total === 1 ? '' : 's'), out, { icon: 'note' });
  }
  function factsCard(state, ans, f, sphere) {
    state = state || {}; f = f || factsFilter;
    var kinds = Object.keys((state.bodies || []).reduce(function (m, b) { m[b.kind] = true; return m; }, {})).sort();
    var seenSrc = Object.create(null), seenBy = Object.create(null);
    (state.bodies || []).forEach(function (b) { allRows(b).forEach(function (x) { var k = srcOf(x.r); if (k) seenSrc[k] = true; if (x.r.by) seenBy[x.r.by] = true; }); });
    // a value picked earlier stays offered, whatever the state now holds
    var opts = function (list, cur) { return (cur && list.indexOf(cur) < 0 ? list.concat([cur]) : list).sort(); };
    var any = function (label, list) { return [['', label]].concat(list.map(function (v) { return Array.isArray(v) ? v : [v, v]; })); };
    var sel = function (name, label, values, cur, anyWord) { return wcField(label, wcSelect(name, any(anyWord || 'Any', values), cur, 'data-facts="' + name + '"')); };
    var grid = '<div class="g4 form">' +
      wcField('About', wcInput('about', 'text', f.about || '', 'Anyone', 'data-facts="about" list="facts-bodies" autocomplete="off"')) +
      sel('attr', 'Attribute', opts(knownAttrs(state), f.attr), f.attr) + sel('by', 'Filed by', opts(Object.keys(seenBy), f.by), f.by, 'Anyone') + sel('source', 'Source', opts(Object.keys(seenSrc), f.source), f.source) +
      wcField('From', wcInput('from', 'date', f.from || '', '', 'data-facts="from"')) + wcField('To', wcInput('to', 'date', f.to || '', '', 'data-facts="to"')) +
      wcField('Show', wcSelect('status', [['', 'Live and history']].concat(STATUSES.map(function (x) { return [x, STATUS_WORDS[x]]; })), f.status || '', 'data-facts="status"')) +
      '<div class="fbtn">' + wcBtn('Search', 'data-facts-show="1"', 'p') + '</div></div>';
    var more = '<details class="more"><summary>More filters</summary><div class="g4 form">' +
      wcField('Source id', wcInput('source_id', 'text', f.source_id || '', 'any', 'data-facts="source_id"')) +
      wcField('Of a', wcSelect('kind', [['', 'Any']].concat(kinds), f.kind || '', 'data-facts="kind"')) +
      wcField('Recorded since', wcSelect('since', [['', 'Any'], ['1', 'A day ago'], ['7', 'A week ago'], ['30', 'A month ago']], f.since || '', 'data-facts="since"')) + '</div></details>';
    return '<div id="facts-card"><section class="card">' + grid + more + wcDatalist('facts-bodies', state) + '</section><div id="facts-rows">' + factsRows(ans, state, sphere) + '</div></div>';
  }
  function searchResults(ans) {
    if (!ans) return '';
    if (ans.error) return '<p class="bad">' + esc(ans.error) + '</p>';
    var bs = ans.bodies || [], as = ans.actions || [];
    if (!bs.length && !as.length) return '<p class="muted">Nothing matched "' + esc(ans.query || '') + '".</p>';
    var out = '';
    if (bs.length) {
      out += '<p class="muted">' + bs.length + ' of ' + (ans.total_bodies || bs.length) + ' bodies</p><ul>' + bs.map(function (b) {
        var where = (b.match_in || []).length ? ' <span class="muted">(' + esc(b.match_in.join(', ')) + ')</span>' : '';
        return '<li><a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a> <span class="muted">' + esc(b.kind || '') + '</span>' + where + '</li>';
      }).join('') + '</ul>';
    }
    if (as.length) {
      out += '<p class="muted">' + as.length + ' of ' + (ans.total_actions || as.length) + ' actions</p><ul>' + as.map(function (a) {
        return '<li>' + badge(a.status || '') + ' <strong>' + esc(a.title || '') + '</strong> <span class="muted">' + esc(a.kind || '') + '</span></li>';
      }).join('') + '</ul>';
    }
    return out;
  }
  // the one search field: it narrows the table as you type, and Enter
  // (or the button) asks the ship's own search too, for facts and actions
  function searchCard(ans, q) {
    return '<div id="explore-search"><div class="cmd">' + icon('search') + '<input type="text" data-explore="find" data-search="q" value="' + esc(q || '') + '" placeholder="Name, alias, email, phone or any fact" aria-label="Search" autocomplete="off">' +
      '<button type="button" class="btn s" data-search-go="1">Search facts too</button></div><div id="search-results">' + searchResults(ans) + '</div></div>';
  }
  // the prep card: who is in it, what is owed and what is waited on, each
  // a lead-in and a line. It is always a card, so a press of Prep me
  // shows an answer even when the ship has nothing to say
  function prepCard(p, id, st) {
    p = p || {};
    var named = index(st), mine = (st && st.me) || 'person/me';
    var parts = p.participants || [], wait = (p.waiting_on_them || []).filter(function (x) { return refIn(x) !== mine; }), owe = p.owe_them || [];
    var open = '<section class="card" id="body-prep"' + (id ? ' data-id="' + esc(id) + '"' : '') + '><header>' + icon('spark') + '<h2>Prep</h2></header>';
    if (!parts.length && !wait.length && !owe.length) return open + '<p class="muted">Nothing to prepare yet: no people, nothing owed and nothing waited on.</p></section>';
    var out = open;
    if (parts.length) {
      out += '<p><b>People.</b> ' + parts.map(function (x) {
        var meta = [x.relationship, x.employer, x.status].filter(Boolean).join(' \u00b7 ');
        return '<a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>' + (meta ? ' <span class="muted">' + esc(meta) + '</span>' : '');
      }).join(', ') + '.</p>';
    }
    if (owe.length) out += '<p class="sec"><b>You owe.</b> ' + owe.map(function (x) { return esc(x.title || ''); }).join('; ') + '.</p>';
    if (wait.length) out += '<p class="sec"><b>Waiting on them.</b> ' + wait.map(function (x) { return namedValue(x.value, named) + ' <span class="muted">since ' + fmtTime(x.since) + '</span>'; }).join('; ') + '.</p>';
    return out + '<p class="hint">Made from ' + parts.length + ' ' + (parts.length === 1 ? 'person' : 'people') + ' and ' + (owe.length + wait.length) + ' open ' + (owe.length + wait.length === 1 ? 'item' : 'items') + '.</p></section>';
  }
  // what the ship's radar says is waiting too long, quiet, forgotten or
  // about to renew, as four cards in two columns. A card with nothing says
  // so in a line; before the answer each says it is reading. The row
  // helpers are the World area's, drawn below.
  function radarCard(r, st, now) {
    var wait = !r, nowT = Date.parse(wcIso(now));
    r = r || {};
    var sw = r.stale_waiting || [], ss = r.stale_situations || [], tasks = r.stale_tasks || [], rn = r.upcoming_renewals || [];
    var ago = function (iso) { var t = Date.parse(iso); return isNaN(t) ? 0 : Math.max(1, Math.round((nowT - t) / 86400000)); };
    var days = function (n) { return n ? n + (n === 1 ? ' day' : ' days') : ''; };
    var link = function (x) { return '<a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>'; };
    var none = function (t) { return wait ? 'Reading what the ship knows\u2026' : t; };
    return '<div class="g2">' +
      card('Waiting too long', wcRows(sw.map(function (x) {
        var who = wcName(st, x.waiting_on || '');
        return wcRow('w', link(x), 'Waiting on ' + esc(who) + (x.since ? ' for ' + days(ago(x.since)) : ''), wcBtn('Draft a chaser', 'data-chase="' + esc(x.id) + '" data-who="' + esc(who) + '" data-name="' + esc(x.name || x.id) + '"', 's'));
      }), none('Nothing has waited too long.'))) +
      card('Gone quiet', wcRows(ss.map(function (x) {
        return wcRow('', link(x), 'Nothing heard for ' + days(ago(x.last_activity)), wcBtn('Say how it ended', 'data-outcome="' + esc(x.id) + '" data-name="' + esc(x.name || x.id) + '"', 's'));
      }), none('Nothing has gone quiet.'))) +
      card('Approved and forgotten', wcRows(tasks.map(function (x) {
        return wcRow('w', esc(x.title || x.id), 'Approved, untouched for ' + days(ago(x.last_change)), wcBtn('Done', 'data-move="' + esc(x.id) + ':done"', 's') + wcBtn('Drop', 'data-move="' + esc(x.id) + ':dismissed"', 's d'));
      }), none('Nothing approved is forgotten.'))) +
      card('Renewing soon', wcRows(rn.map(function (x) {
        return wcRow('a', link(x), esc([x.renews_on, x.amount, x.cadence].filter(Boolean).join(' \u00b7 ')), '<a class="btn s" href="#world/watches">Watch</a>');
      }), none('Nothing renews soon.'))) + '</div>';
  }

  var render = { fmtTime: fmtTime, needsLine: needsLine, when: when,
    phase: phase,
    // the frame
    AREAS: AREAS, icon: icon, tabs: tabs, tabList: tabList, card: card, dialog: dialog, waitLine: waitLine, keepForm: keepForm, isCurrent: isCurrent, tokenOf: tokenOf, tabCache: tabCache, mayWrite: mayWrite, needs: needs,
    yesCount: yesCount, searchCard: searchCard, searchResults: searchResults, prepCard: prepCard, thingStanding: thingStanding, thingTimeline: thingTimeline, knownFor: knownFor, briefLines: briefLines, radarCard: radarCard, needsLook: needsLook, needsLookCount: needsLookCount, exploreTable: exploreTable, exploreRows: exploreRows, partsCard: partsCard, exploreFilter: exploreFilter,
    factsCard: factsCard, factsRows: factsRows, factsQuery: factsQuery,
    inbox: inbox, keys: keys, locationCard: locationCard, pairingCard: pairingCard, ownersCard: ownersCard, ownerBanner: ownerBanner, importPreview: importPreview, byWho: byWho, bodySharingCard: bodySharingCard, forWhom: forWhom, assignBox: assignBox,
    personPicker: personPicker, matchScore: matchScore, pickMatches: pickMatches, pickList: pickList, payloadLine: payloadLine, namedText: namedText, esc: esc, fmtValue: fmtValue,
    seg: seg, route: route, sseEvent: sseEvent, graphOf: graphOf, nodePane: nodePane, edgePane: edgePane, dupesOf: dupesOf, skyNow: skyNow, addedSays: addedSays, stillWaits: stillWaits, tidyCard: tidyCard, dumpLists: dumpLists, dumpOpen: dumpOpen, instructBox: instructBox, notTrue: notTrue,
  };
  // ==== areas, drawing half ====
  // One block for each area. A block holds
  // the area's drawing functions (pure, they take data and return html),
  // its SCREEN, TABS and NEEDS entries, and its exports.

  // ---- area: today and inbox ----
  SCREEN.today = function () { return 'today'; };
  // each filter is a screen of its own, so a move between filters draws; History also reads every action
  SCREEN.inbox = function (tab) { return tab ? 'inbox:' + (INBOX_CLOSED[tab] ? 'history' : tab) : 'inbox'; };
  TABS.today = [];
  TABS.inbox = [];
  // Today reads the state and the settings page's records (travel, weather, nudges, the brief)
  NEEDS.today = function () { return ['/state', '/settings']; };
  NEEDS.inbox = function () { return ['/state']; };
  NEEDS['inbox:history'] = function () { return ['/state', '/actions?status=all&limit=200']; };

  // ---- the Inbox: filters, the sentence for a yes, the list ----
  var OPEN_STATUS = { proposed: true, approved: true, claimed: true, waiting: true };
  var INBOX_FILTERS = [['waiting', 'Waiting'], ['approved', 'Approved'], ['late', 'Late'], ['snoozed', 'Snoozed'], ['assigned', 'With others'], ['quiet', 'Quiet drafts'], ['done', 'Done'], ['dismissed', 'Dismissed'], ['failed', 'Failed']];
  // the tabs that read every action, not only the open ones; history is the old address for all of them
  var INBOX_CLOSED = { history: 1, done: 1, dismissed: 1, failed: 1 };
  var NOTHING = { waiting: 'Nothing waiting.', approved: 'Nothing approved and still open.', late: 'Nothing late.', snoozed: 'Nothing snoozed.', quiet: 'Nothing held for quiet hours.', assigned: 'Nothing with other people.',
    done: 'Nothing done yet.', dismissed: 'Nothing dismissed.', failed: 'Nothing failed.', history: 'Nothing in the history yet.' };
  function snoozedUntil(a, now) {
    var t = Date.parse((a.payload || {}).snooze_until || '');
    return !isNaN(t) && t > now ? t : 0;
  }
  function assignedAway(a) {
    var who = a.payload && a.payload.assignee && a.payload.assignee.ref;
    return !!(who && who !== 'person/me');
  }
  // inFilter(action, filter, now): does this action belong under that filter
  function inFilter(a, filter, now) {
    now = now || Date.now();
    if (filter === 'history') return !OPEN_STATUS[a.status];
    if (filter === 'done' || filter === 'dismissed' || filter === 'failed') return a.status === filter;
    if (!OPEN_STATUS[a.status]) return false;
    var snoozed = snoozedUntil(a, now) > 0, quiet = a.status === 'proposed' && !!(a.payload && a.payload.quiet === true);
    if (filter === 'late') return lateBy(a, now) > 0;
    if (filter === 'snoozed') return snoozed;
    if (filter === 'quiet') return quiet && !snoozed;
    if (filter === 'assigned') return assignedAway(a) && !snoozed;
    if (filter === 'approved') return a.status !== 'proposed' && !snoozed && !assignedAway(a);
    return a.status === 'proposed' && !snoozed && !quiet && !assignedAway(a);
  }
  // proposed, and not snoozed, quiet or with someone else: what Today and the menu count
  function needsYes(a, now) { return a.status === 'proposed' && inFilter(a, 'waiting', now); }
  function yesCount(state) { return ((state && state.actions) || []).filter(function (a) { return needsYes(a); }).length; }
  // the weather record's note. The ship's own line for having no place to ask about is told in plain words.
  function weatherSays(note) { return /^no point\b/.test(note || '') ? 'No weather yet. It needs a home with a point on the map, or your phone\'s place.' : capital(note).replace(/([^.!?])$/, '$1.'); }
  // the weather in a few words: now, and when rain is likely today
  function skyNow(periods, now) {
    var ps = (Array.isArray(periods) ? periods : []).filter(function (p) { return p && Date.parse(p.start) < now + 12 * 3600000 && !(Date.parse(p.end) <= now); });
    if (!ps.length || ps[0].temp == null) return '';
    var wet = ps.filter(function (p) { return p.rain >= 50; })[0];
    return ps[0].temp + '\u00b0' + (!wet ? '' : Date.parse(wet.start) <= now ? ', rain now' : ', rain after ' + clock(wet.start));
  }
  // yesDoes(action, byId): the plain sentence for what approving it will do
  function yesDoes(a, byId) {
    var p = a.payload || {};
    var nameOf = function (id) { var k = byId && byId[id]; return k && k.name ? k.name : id; };
    if (a.status === 'approved') return 'Approved. It waits for the ship to carry it out.';
    if (a.status === 'claimed') return 'Being carried out.';
    if (a.status === 'waiting') return 'Waits for ' + (p.depends_on || 'what comes before it') + ' to finish.';
    var who = p.assignee && p.assignee.ref && p.assignee.ref !== 'person/me' ? nameOf(p.assignee.ref) : '';
    switch (a.kind) {
      case 'task': return who ? 'Hands this task to ' + who + '. It stays open here until they finish it.' : 'Adds it to your todo list. Nothing is sent to anyone.';
      case 'note': return 'Keeps this note. Nothing is sent to anyone.';
      case 'message': return 'Sends this message' + (p.to ? ' to ' + nameOf(p.to) : '') + (p.channel || p.via ? ' by ' + (p.channel || p.via) : '') + '.' + (p.quiet === true ? ' It is a quiet draft, held until your quiet hours end.' : '');
      case 'calendar': return p.mode === 'cancel' ? 'Takes this event off your calendar.' : 'Puts this event on your calendar.';
      case 'resolve': return 'Closes the situation' + (p.outcome ? ' with the outcome "' + p.outcome + '"' : '') + '.';
      case 'merge': return 'Merges the two into one. The facts move to the one kept and the other becomes a name for it.';
      case 'delete': return 'Deletes it and everything the ship knows of it.';
      case 'fact': return 'Files this as a fact.';
      case 'correct': return 'Strikes the value as not true. It goes from every source and is not written again.';
      case 'preference': return 'Becomes one of your standing preferences. Every reader and the generator follow it.';
      default: return 'Does what a "' + a.kind + '" action does when you approve it.';
    }
  }
  // the filters as chips, each a link to its address, with a count. The
  // closed ones count only when the whole list is held (counts.closed)
  function inboxChips(actions, filter, now, closed) {
    return '<div class="chips" role="group" aria-label="Filter">' + INBOX_FILTERS.map(function (f) {
      var shut = INBOX_CLOSED[f[0]], src = shut ? closed : actions;
      var n = src ? src.filter(function (a) { return inFilter(a, f[0], now); }).length : 0;
      return '<a class="chip" href="#inbox' + (f[0] === 'waiting' ? '' : '/' + f[0]) + '"' + (f[0] === filter ? ' aria-current="page"' : '') + '>' + esc(f[1]) + (n ? ' <span class="count">' + n + '</span>' : '') + '</a>';
    }).join('') + '</div>';
  }
  // the words on the main button, by what approving does
  var YES_LABEL = { task: 'Approve', note: 'Keep it', message: 'Send it', calendar: 'Put it on the calendar', resolve: 'Close it', merge: 'Merge them', 'delete': 'Delete it', fact: 'It is true', correct: 'Strike it', preference: 'Keep it' };
  function yesLabel(a) { return a.kind === 'calendar' && a.payload && a.payload.mode === 'cancel' ? 'Take it off the calendar' : YES_LABEL[a.kind] || 'Approve'; }
  var STATUS_WORD = { proposed: 'waiting', approved: 'approved', claimed: 'being carried out', waiting: 'waits for a step', done: 'done', dismissed: 'dismissed', failed: 'failed' };
  // what to do with an open action besides yes and no
  var SNOOZES = [[60, '1 hour'], [240, '4 hours'], [1440, 'A day'], [10080, 'A week']];
  // the fields of a proposed or approved action: due, who does it, priority and snooze
  function actionFields(a, state, now) {
    var high = !!(a.payload && a.payload.priority === 'high'), id = esc(a.id), cells = [];
    cells.push('<div class="f"><span>Due</span><span class="bar"><span>' + (a.due ? fmtTime(a.due) : 'No due date') + '</span> ' +
      '<button type="button" class="btn s" data-due-open="' + id + '" data-due-now="' + esc(a.due || '') + '">Move due</button></span></div>');
    if (a.status === 'proposed' && ASSIGNABLE.indexOf(a.kind) >= 0 && !(a.payload && a.payload.twin)) cells.push(assignBox(a, state));
    // high (version 110): nagged about once late; only a due makes it late
    cells.push('<div class="f"><span>Priority</span><span class="bar"><span>' + (high ? 'High, nag when late' : 'Normal') + '</span>' +
      (a.due ? ' <button type="button" class="btn s" data-priority="' + id + '" data-level="' + (high ? '' : 'high') + '">' + (high ? 'Not high' : 'Make high') + '</button>' : '<span class="hint">Set a due time first.</span>') + '</span></div>');
    cells.push('<div class="f"><span>Snooze</span><span class="bar"><select class="i" data-snooze-for="' + id + '" aria-label="Snooze for">' + SNOOZES.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn s" data-snooze-set="' + id + '">Snooze</button>' + (snoozedUntil(a, now) ? '<button type="button" class="btn s q" data-snooze-clear="' + id + '">Wake it now</button>' : '') + '</span></div>');
    return '<div class="f2">' + cells.join('') + '</div>';
  }
  // the lines of the history, newest first, as the ship recorded them
  function actionHistory(a) {
    var h = (a.history || []).slice().reverse();
    if (!h.length) return '';
    return card('History', '<div class="tl">' + h.map(function (x, i) {
      return '<div' + (i === h.length - 1 ? ' class="old"' : '') + '><b>' + esc(String(x.status || '').replace(/^./, function (c) { return c.toUpperCase(); })) + '</b> <span class="mut xs">' + fmtTime(x.at) + (x.by ? ', ' + esc(x.by) : '') + '</span>' + (x.note ? '<div class="sm sec">' + esc(x.note) + '</div>' : '') + '</div>';
    }).join('') + '</div>');
  }
  // what the executor did last, from the settings when Today has read them; the button wakes it
  function carryingCard(ex) {
    ex = ex || {};
    var bits = [[ex.sent, 'sent'], [ex.placed, 'placed'], [ex.ticked, 'ticked'], [ex.deleted, 'deleted'], [ex.moved, 'moved'], [(ex.failed || []).length, 'failed']].filter(function (x) { return x[0]; }).map(function (x) { return x[1] + ' ' + x[0]; });
    return card('Carrying things out', (ex.at ? '<p class="sm sec">Last pass ' + fmtTime(ex.at) + '. ' + (bits.length ? esc(bits.join(', ').replace(/^./, function (c) { return c.toUpperCase(); })) : 'Nothing to carry out') + '.</p>' : '') +
      '<div class="bar" style="margin-top:8px"><button type="button" class="btn s" data-exec-wake="1">Run now</button></div>', { icon: 'job' });
  }
  // one action as a card: what it is, the way to say yes, no or something else, its fields, why it is here, and how to change it
  function actionItem(a, state, byId, now, openSet, off, extra) {
    extra = extra || {};
    var open = !!OPEN_STATUS[a.status], editable = a.status === 'proposed' || a.status === 'approved', late = lateBy(a, now), snz = snoozedUntil(a, now), id = esc(a.id), high = !!(a.payload && a.payload.priority === 'high');
    var pills = (high ? '<span class="pill r">high</span>' : '') + (a.status === 'claimed' ? '<span class="pill a">claimed by ' + esc(claimant(a)) + '</span>' : '') +
      (a.status === 'waiting' ? '<span class="pill w">waiting' + (a.payload && a.payload.depends_on ? ' on ' + esc(a.payload.depends_on) : '') + '</span>' : '') +
      (snz ? '<span class="pill w">snoozed until ' + fmtTime(new Date(snz).toISOString()) + '</span>' : '') + (a.payload && a.payload.quiet === true && a.status === 'proposed' ? '<span class="pill">quiet draft</span>' : '');
    var mv = MOVES[a.status] || [], main = mv.filter(function (m) { return m !== 'dismissed'; });
    var bar = main.map(function (m, i) {
      return '<button type="button" class="btn' + (i === 0 ? ' p' : m === 'failed' ? ' d' : '') + '" data-move="' + id + ':' + m + '">' + esc(i === 0 && m === 'approved' ? yesLabel(a) : MOVE_LABEL[m]) + '</button>';
    });
    if (a.status === 'proposed') bar.splice(1, 0, '<button type="button" class="btn" data-answer-open="' + id + '">Answer in words</button>');
    if (mv.indexOf('dismissed') >= 0) bar.push('<button type="button" class="btn d" data-move="' + id + ':dismissed">Dismiss</button>');
    var thens = (extra.after && extra.after[a.id]) || [];
    var kv = [['About', a.about && a.about.length ? links(a.about, byId) : ''],
      ['Why', a.payload && typeof a.payload.why === 'string' && a.payload.why ? namedText(a.payload.why, byId) : ''],
      ['Comes after', a.payload && a.payload.depends_on ? namedValue(a.payload.depends_on, byId) : ''],
      ['Then', thens.map(function (t) { return namedText(t.title, byId); }).join(', ')],
      ['Asked by', byWho(a.by, state) + ', ' + fmtTime(a.proposed) + forWhom(a, state) + (late ? ' <span class="bad">late by ' + span(late) + '</span>' : '')]]
      .filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
    var rSpec = { effect: 'approve', kind: a.kind };
    if (a.by) rSpec.by = a.by;
    if (a.payload && a.payload.to) rSpec.to = a.payload.to;
    else if (a.about && a.about.length) rSpec.about = a.about[0];
    if (a.kind === 'message' && a.payload && (a.payload.channel || a.payload.via)) rSpec.channel = a.payload.channel || a.payload.via;
    var always = a.status === 'proposed' && a.kind !== 'merge' && a.kind !== 'delete' ? '<button type="button" class="btn q" data-approve-rule="' + id + '" data-rule="' + esc(JSON.stringify(rSpec)) + '">Always allow ones like this</button>' : '';
    // a note under a proposed action refines it before approval (version 36). The ship refines
    // the reader's three kinds and no other; a merge or a home action has no payload shape a note could be held to.
    var change = a.status === 'proposed' && REFINABLE.indexOf(a.kind) >= 0
      ? '<label class="f">Change it in your words<input class="i" data-refine-text="' + id + '" placeholder="Say what should be different"></label>' +
        '<div class="bar"><button type="button" class="btn" data-refine="' + id + '">Rewrite</button>' + always + '<span class="hint" data-refine-note="' + id + '"></span></div>'
      : always ? '<div class="bar">' + always + '</div>' : '';
    var body = '<h3 class="t">' + namedText(a.title, byId) + '</h3>' + (open ? '<p class="sec">' + esc(yesDoes(a, byId)) + '</p>' : '') + payloadLine(a.payload, byId) +
      (bar.length ? '<div class="bar">' + bar.join('') + '</div>' : '') +
      (a.status === 'proposed' ? '<div class="answer" data-answer-box="' + id + '" hidden>' + instructBox('', a.id, 'Answer it: "remove her", "she was never there"') + '</div>' : '') +
      (editable ? '<hr>' + actionFields(a, state, now) : '') + (kv ? '<hr><dl class="kv">' + kv + '</dl>' : '') + (change ? '<hr>' + change : '');
    return '<li class="act' + (late ? ' late' : '') + (off ? ' off' : '') + '" data-id="' + id + '">' +
      card(a.kind + ', ' + (STATUS_WORD[a.status] || a.status), body, { right: pills }) + actionHistory(a) + '</li>';
  }
  // inboxList(actions, state, filter, now, opts): the actions under one filter, newest first.
  // opts.all: every action held, for what comes after what; opts.pick: the picked id
  // the second line of a row: what a dated action is about, else why it was proposed, else when
  function rowWhy(a, byId, dated) {
    var about = (a.about || []).map(function (id) { return byId[id] && byId[id].name; }).filter(Boolean).slice(0, 2).join(', ');
    var why = a.payload && typeof a.payload.why === 'string' ? a.payload.why : '';
    return dated ? (about ? ' ' + esc(about) + '.' : '') : why ? namedText(clip(why, 90), byId) : about ? 'About ' + esc(about) + '.' : 'Proposed ' + fmtTime(a.proposed);
  }
  function inboxList(actions, state, filter, now, opts) {
    now = now || Date.now(); opts = opts || {};
    var byId = index(state), mine = (actions || []).filter(function (a) { return inFilter(a, filter, now); });
    if (!mine.length) return '<div class="empty"><b>' + esc(NOTHING[filter] || NOTHING.waiting) + '</b></div>';
    var pick = mine.some(function (a) { return a.id === opts.pick; }) ? opts.pick : mine[0].id;
    var after = Object.create(null);
    (opts.all || actions || []).forEach(function (a) { var d = a.payload && a.payload.depends_on; if (d && OPEN_STATUS[a.status]) (after[d] = after[d] || []).push(a); });
    // two panes at desktop: the list, and the picked action. Every action is
    // in the page and the rest are only hidden, so words typed under one are
    // still there after looking at another. Narrow screens show them all.
    return (filter === 'waiting' || filter === 'approved' ? lateCard(mine, byId, now) : '') + inboxSelects(mine, byId) + '<div class="cols inbox"><section class="card picks"><div class="rows">' + mine.map(function (a) {
      var on = a.id === pick, late = lateBy(a, now);
      return '<button type="button" class="row' + (on ? ' on' : '') + '" data-inbox-pick="' + esc(a.id) + '" aria-pressed="' + on + '" data-of-kind="' + esc(a.kind) + '" data-of-by="' + esc(a.by || '') + '" data-of-about="' + esc((a.about || []).join(' ')) + '">' +
        '<span class="dot ' + (late ? 'r' : a.status === 'proposed' ? 'a' : a.status === 'waiting' ? 'w' : 'g') + '"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div>' +
        (late ? 'Late by ' + span(late) + '.' : a.due ? 'Due ' + fmtTime(a.due) + '.' : '') + rowWhy(a, byId, late || a.due) + '</div></span><span class="e"><span class="pill' + (lateBy(a, now) ? ' r' : '') + '">' + esc(a.kind) + '</span></span></button>';
    }).join('') + '</div></section><ul class="acts">' + mine.map(function (a) { return actionItem(a, state, byId, now, null, a.id !== pick, { after: after }); }).join('') +
      (filter === 'waiting' || filter === 'approved' ? '<li class="carry">' + carryingCard(opts.exec) + '</li>' : '') + '</ul></div>' +
      '<div class="empty" data-none-left hidden><b>Nothing matches these choices.</b></div>';
  }
  // the selects that narrow the list: kind, what it is about, who proposed it
  function inboxSelects(mine, byId) {
    var opts = function (key, all, values, label) {
      var seenV = Object.create(null);
      return '<select class="i" data-inbox-sel="' + key + '" aria-label="' + all + '"><option value="">' + all + '</option>' + values.filter(function (v) { if (!v || seenV[v]) return false; seenV[v] = true; return true; })
        .sort().map(function (v) { return '<option value="' + esc(v) + '">' + esc(label ? label(v) : v) + '</option>'; }).join('') + '</select>';
    };
    return '<div class="bar inbox-sel">' + opts('kind', 'Any kind', mine.map(function (a) { return a.kind; })) +
      opts('about', 'About anything', [].concat.apply([], mine.map(function (a) { return a.about || []; })), function (id) { return byId[id] && byId[id].name || id; }) +
      opts('by', 'From anyone', mine.map(function (a) { return a.by; })) + '</div>';
  }

  // ---- the Find, Tell, Do bar ----
  var BAR_MODES = [['find', 'Find', 'Find a person, place, plan or fact'], ['tell', 'Tell', 'Tell orrery something: Lena moved practice to 5'], ['do', 'Do', 'Ask it to do something: remind me to call the vet Monday']];
  // barRequest(mode, text): the request the bar sends, or the reason it sends none.
  // The ship reads q on /query and text in the body of /dump and /instruct. Do only
  // proposes: what it makes waits in the Inbox.
  function barRequest(mode, text, canWrite) {
    var t = String(text || '').trim();
    if (canWrite === false && mode !== 'find') return { error: 'Writing is turned off until the main ship gives this one access. Find still works.' };
    if (!t) return { error: 'Type something first.' };
    if (mode === 'find') return { method: 'GET', path: '/query?q=' + encodeURIComponent(t) };
    if (mode === 'tell') return { method: 'POST', path: '/dump', body: { text: t } };
    if (mode === 'do') {
      if (new TextEncoder().encode(t).length > 2000) return { error: 'Do takes at most 2000 bytes. Cut it down, or use Tell for more.' };
      return { method: 'POST', path: '/instruct', body: { text: t, apply: false } };
    }
    return { error: 'Pick Find, Tell or Do.' };
  }
  function findRows(r) {
    var bodies = r.bodies || [], acts = r.actions || [], total = (r.total_bodies || 0) + (r.total_actions || 0);
    if (!bodies.length && !acts.length) return '<p class="hint">Nothing matches ' + esc(r.query || '') + '.</p>';
    var out = '<div class="rows">' + bodies.slice(0, 8).map(function (b) {
      return '<a class="row" href="#body/' + esc(b.id) + '"><span class="mut">' + icon(ICONS[b.kind] ? b.kind : 'thing') + '</span><span class="m"><b>' + esc(b.name || b.id) + '</b><div>' + esc(b.kind) +
        ((b.match_in || []).length ? ', matched in ' + esc(b.match_in.join(', ')) : '') + '</div></span></a>';
    }).join('') + acts.slice(0, 5).map(function (a) {
      return '<a class="row" href="#inbox' + (OPEN_STATUS[a.status] ? '' : '/history') + '"><span class="mut">' + icon('inbox') + '</span><span class="m"><b>' + esc(a.title) + '</b><div>' + esc(a.kind) + ', ' + esc(a.status) + '</div></span></a>';
    }).join('') + '</div>';
    var shown = Math.min(bodies.length, 8) + Math.min(acts.length, 5);
    return out + (total > shown ? '<p class="hint">Showing ' + shown + ' of ' + total + '. Narrow the words to see the rest.</p>' : '');
  }
  // barOut(mode, busy, result): what sits under the bar. busy is { stage, seconds };
  // result is the ship's answer, with its status, or { error }
  function barOut(mode, busy, r) {
    if (busy) return waitLine(busy.stage, busy.seconds);
    if (!r) return '';
    if (r.status === 503) return '<p class="bad" role="alert">No model is set up, so the ship cannot read or think for you. <a href="#settings/assistant">Set one up in Settings</a>. Find still works.</p>';
    if (r.status === 429) return '<p class="bad" role="alert">The day\'s model calls are spent. Find still works. <a href="#settings/assistant">Raise the limit in Settings</a>, or try again tomorrow.</p>';
    if (r.error || r.status >= 400) return '<p class="bad" role="alert">' + esc(r.error || 'The ship answered ' + r.status + '.') + '</p>';
    if (mode === 'find') return findRows(r);
    if (mode === 'tell') return '<p>Sent. The ship is reading it now. <a href="#capture">Watch it in Capture</a>.</p>';
    var n = (r.actions || []).length;
    return (r.reply ? '<p>' + esc(r.reply) + '</p>' : '') + (n ? '<p><a href="#inbox">' + n + (n === 1 ? ' proposal waits' : ' proposals wait') + ' in the Inbox</a> for your yes.</p>' : '<p class="hint">Nothing was proposed.</p>') +
      (r.note ? '<p class="hint">' + esc(r.note) + '</p>' : '');
  }
  // askBar(mode, busy, result): the bar, its hint, and what it last said
  function askBar(mode, busy, result) {
    var cur = BAR_MODES.filter(function (m) { return m[0] === mode; })[0] || BAR_MODES[0];
    return '<div class="cmd"><div class="seg" role="group" aria-label="What to do">' + BAR_MODES.map(function (m) {
      return '<button type="button" data-bar-mode="' + m[0] + '" data-ph="' + esc(m[2]) + '" aria-pressed="' + (m[0] === cur[0]) + '">' + m[1] + '</button>';
    }).join('') + '</div><input type="text" id="bar-text" data-bar-text="1" aria-label="Command" placeholder="' + esc(cur[2]) + '" autocomplete="off">' +
      '<kbd>Ctrl K</kbd><button type="button" class="btn p" data-bar-go="1"' + (busy ? ' disabled' : '') + '>Go</button></div>' +
      '<p class="hint">Find searches. Tell files facts. Do proposes an action, which waits in the Inbox for your yes.</p>' +
      '<div id="bar-out" aria-live="polite">' + barOut(cur[0], busy, result) + '</div>';
  }

  // ---- Today ----
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) { var d = new Date(t); return isBare(t) || isNaN(d.getTime()) ? '' : pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  // when a body starts, for a list of one day: a bare date, or midnight to midnight here, lasts all day
  function dayClock(b) {
    var at = timeOf(b, 'starts') || timeOf(b, 'started'), end = timeOf(b, 'ends') || timeOf(b, 'ended');
    return !clock(at) || (clock(at) === '00:00' && Date.parse(end) > Date.parse(at) && (clock(end) || '00:00') === '00:00') ? 'All day' : clock(at);
  }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function textOfAttr(b, name, byId) {
    var v = b && b.attrs && b.attrs[name];
    if (Array.isArray(v)) v = v[0];
    v = v && v.value;
    if (v && typeof v === 'object' && typeof v.ref === 'string') { var k = byId[v.ref]; return k && k.name ? k.name : v.ref; }
    return typeof v === 'string' ? v : '';
  }
  // an open situation as a row: what it needs, who it waits on, when it starts
  function capital(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  // needs(text): "A rental car" is "Needs a rental car"; a name keeps its capital
  function needsLine(t) { return 'Needs ' + t.replace(/^(An?|The|Some|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|More|Another|Everyone|My|Your|Our|Someone|Something)\b/, function (w) { return w.toLowerCase(); }); }
  // it waits on nobody but the owner
  function waitsOnMe(b, me) { var w = rowsAt(b, 'waiting-on'); return w.length > 0 && w.every(function (r) { return refIn(r) === (me || 'person/me'); }); }
  function todaySituation(b, byId, me) {
    var ph = phase(b), yours = waitsOnMe(b, me), wait = yours ? '' : textOfAttr(b, 'waiting-on', byId), needs = textOfAttr(b, 'needs', byId), at = timeOf(b, 'started') || timeOf(b, 'starts');
    var sub = (wait ? 'Waiting on ' + wait + '. ' : '') + (needs ? needsLine(needs) + '. ' : '') + (at ? (ph === 'upcoming' ? 'Starts ' : 'Started ') + fmtTime(at) + '.' : '');
    return '<a class="row" href="#body/' + esc(b.id) + '"><span class="dot ' + (wait ? 'w' : 'a') + '"></span><span class="m"><b>' + esc(b.name || b.id) + '</b><div>' + (sub ? esc(sub) : 'Nothing missing.') + '</div></span>' +
      '<span class="e"><span class="pill' + (wait || yours ? ' w' : ph === 'upcoming' ? '' : ' a') + '">' + esc(yours ? 'Your move' : wait ? 'Waiting' : capital(ph)) + '</span></span></a>';
  }
  function sameDay(t, now) {
    if (isBare(t)) return t === localDay(now);
    var d = new Date(t), n = new Date(now);
    return !isNaN(d.getTime()) && d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  }
  // the newest time any attribute of a body was set
  function changedAt(b) {
    var best = '';
    Object.keys(b.attrs || {}).forEach(function (k) {
      [].concat(b.attrs[k] || []).forEach(function (r) { if (r && typeof r.at === 'string' && r.at > best) best = r.at; });
    });
    return best;
  }
  // how long, in words: a minute, 12 minutes, 3 hours
  function ago(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    return m < 1 ? 'under a minute' : m === 1 ? 'a minute' : m < 90 ? m + ' minutes' : Math.round(m / 60) + ' hours';
  }
  // when a location share ends, in words
  function locWhen(g, now) {
    var live = g.until && Date.parse(g.until) > now;
    return g.always ? 'Until stopped' : live ? 'Until ' + clock(g.until) + (g.home ? ' or until you are home' : '') : g.home ? 'Until you are home' : '';
  }
  // Near you: who shares where they are with you, and who you share with, from GET /location
  function nearYou(loc, now) {
    loc = loc || {};
    var mine = loc.out || [], theirs = loc.in || [], peers = loc.peers || [];
    var nameOf = function (ship, name) { var p = peers.filter(function (x) { return x.ship === ship; })[0]; return p && p.name ? p.name : name || ship; };
    var rows = theirs.map(function (e) {
      return '<div class="row"><span class="dot g"></span><span class="m"><b>' + esc(nameOf(e.ship, e.name)) + ' is sharing where they are</b><div>' +
        esc((e.km_from_home != null ? 'About ' + e.km_from_home + ' km from home' : 'Where they are') + (e.until && Date.parse(e.until) > now ? ', until ' + clock(e.until) : '')) + '</div></span></div>';
    }).concat(mine.map(function (g) {
      return '<div class="row"><span class="dot a"></span><span class="m"><b>You share with ' + esc(nameOf(g.ship)) + '</b><div>' + esc(locWhen(g, now) || 'For a while') + (g.exact ? '' : ', to about a kilometre') + '</div></span>' +
        '<span class="e"><button type="button" class="btn s d" data-loc-stop="' + esc(g.ship) + '">Stop</button></span></div>';
    }));
    return rows.length ? card('Near you', '<div class="rows">' + rows.join('') + '</div>', { icon: 'place' }) : '';
  }
  // the first lines of a brief, never cut inside a word
  function briefStart(t) {
    t = String(t).trim(); if (t.length <= 600) return t;
    var c = t.slice(0, 600), at = Math.max(c.lastIndexOf('\n'), c.lastIndexOf('. ') + 1);
    return c.slice(0, at > 200 ? at : c.lastIndexOf(' ') > 0 ? c.lastIndexOf(' ') : 600).trim() + '\u2026';
  }
  // today(state, actions, settings, now, bar): the first screen. A part with
  // nothing in it is left out, unless every part is empty
  function today(state, actions, settings, now, bar) {
    now = now || Date.now(); settings = settings || {}; actions = actions || []; bar = bar || {};
    var byId = index(state), d = new Date(now), hour = d.getHours(), nowIso = d.toISOString();
    var meBody = byId[(state && state.me) || 'person/me'] || byId['person/me'], me = meBody && meBody.name && meBody.name !== 'me' ? meBody.name : '';
    var waitingYes = actions.filter(function (a) { return needsYes(a, now); });
    var lateN = actions.filter(function (a) { return lateBy(a, now) > 0; }).length;
    var snoozedN = actions.filter(function (a) { return inFilter(a, 'snoozed', now); }).length;
    var sits = ((state && state.situations) || []).map(function (id) { return byId[id]; }).filter(Boolean);
    var lookN = needsLookCount(state, actions, settings, nowIso);
    var tile = function (n, label, href) { return '<a class="tile" href="' + href + '"><span class="n">' + n + '</span><span class="lbl">' + label + '</span></a>'; };
    var weather = settings.weather_last || {}, gen = settings.generator_last || {}, sky = skyNow((settings.weather_doc || {}).periods, now);
    var out = '<div class="bar"><div><div class="kick">' + DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + clock(now) + '</div><h1 class="hello">' +
      (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + (me ? ', ' + esc(String(me).split(' ')[0]) : '') + '</h1></div><span class="grow"></span><div class="chips">' +
      (sky ? '<span class="pill">' + icon('cloud') + esc(sky) + '</span>' : '') +
      (gen.at && !isNaN(Date.parse(gen.at)) ? '<span class="pill">' + icon('spark') + 'Thought ' + esc(ago(now - Date.parse(gen.at))) + ' ago</span>' : '') + '</div></div>' +
      askBar(bar.mode || 'find', bar.busy, bar.result) +
      '<div class="g4">' + tile(waitingYes.length, 'Waiting for your yes', '#inbox') + tile(lateN, 'Late', '#inbox/late') + tile(sits.length, 'Open situations', '#world') + tile(lookN, 'Need a look', '#world/look') + '</div>';
    var left = '', right = '';
    left += lateCard(actions, byId, now);
    if (sits.length) {
      sits.sort(function (a, b) { var sa = timeOf(a, 'started') || timeOf(a, 'starts') || '9', sb = timeOf(b, 'started') || timeOf(b, 'starts') || '9'; return sa < sb ? -1 : sa > sb ? 1 : 0; });
      left += card('Situations', '<div class="rows">' + sits.slice(0, 6).map(function (b) { return todaySituation(b, byId, state.me); }).join('') + '</div>' +
        (sits.length > 6 ? '<p class="hint">and ' + (sits.length - 6) + ' more in World</p>' : ''), { icon: 'situation', right: '<a class="btn s q" href="#world">All situations</a>' });
    }
    if (waitingYes.length) {
      left += card('Waiting for your yes', '<div class="rows">' + waitingYes.slice(0, 3).map(function (a) {
        return '<div class="row"><span class="dot a"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div>' + esc(yesDoes(a, byId)) + '</div></span><span class="e"><span class="pill">' + esc(a.kind) + '</span>' + moveButtons(a) + '</span></div>';
      }).join('') + '</div>', { icon: 'inbox', right: '<a class="btn s q" href="#inbox">See all' + (waitingYes.length > 3 ? ' ' + waitingYes.length : '') + '</a>' });
    }
    var brief = settings.brief_last || {};
    if (brief.text) {
      left += card(brief.day === d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) && hour < 12 ? 'This morning\'s brief' : 'The latest brief', '<p class="brief-text">' + esc(briefStart(brief.text)) + '</p><hr><div class="bar"><a class="btn s" href="#journal">Read it all</a>' +
        '<button type="button" class="btn s" data-make-brief="1">Make a new one</button><span class="hint">For ' + esc(brief.day || '') + (brief.at ? ', made ' + clock(brief.at) : '') + '</span></div>', { icon: 'journal' });
    }
    var nx = settings.travel_last && settings.travel_last.next;
    if (nx && nx.name && !(Date.parse(nx.starts) <= now)) {
      var usual = nx.typical_minutes != null && nx.minutes >= nx.typical_minutes + 3 ? ' (' + nx.typical_minutes + ' usual)' : '';
      right += card('Time to leave', '<div class="big">' + esc(clock(nx.leave_by)) + '</div><p>for <b>' + esc(nx.name) + '</b> at ' + esc(clock(nx.starts)) + '.</p><p class="hint">' + esc(String(nx.minutes)) + ' min with traffic' + esc(usual) +
        (nx.via ? ' via ' + esc(nx.via) : '') + '.' + (nx.incident ? ' ' + esc(nx.incident) + '.' : '') + '</p><div class="bar"><button type="button" class="btn s" data-look-leave="1">Look now</button></div>', { cls: 'acc', icon: 'car' });
    }
    var stops = ((state && state.bodies) || []).filter(function (b) {
      var at = timeOf(b, 'starts') || timeOf(b, 'started'), ph = phase(b, nowIso);
      return (b.kind === 'situation' || b.kind === 'activity') && at && sameDay(at, now) && ph !== 'closed' && ph !== 'cancelled';
    }).sort(function (a, b) { var x = timeOf(a, 'starts') || timeOf(a, 'started'), y = timeOf(b, 'starts') || timeOf(b, 'started'); return x < y ? -1 : x > y ? 1 : 0; });
    if (stops.length) {
      right += card('Today', '<div class="rows">' + stops.slice(0, 8).map(function (b) {
        var at = timeOf(b, 'starts') || timeOf(b, 'started'), sub = [textOfAttr(b, 'location', byId), textOfAttr(b, 'summary', byId)].filter(Boolean).join('. ');
        return '<a class="row" href="#body/' + esc(b.id) + '"><span class="dot ' + (past(at, nowIso) ? 'g' : 'a') + '"></span><span class="m"><b>' + esc(dayClock(b) + ' ' + (b.name || b.id)) + '</b>' + (sub ? '<div>' + esc(clip(sub, 90)) + '</div>' : '') + '</span></a>';
      }).join('') + '</div>', { icon: 'clock' });
    }
    var wdoc = settings.weather_doc || {};
    if ((wdoc.periods || []).length || (wdoc.alerts || []).length) right += weatherCard(wdoc);
    else if (weather.note || weather.alerts) {
      right += card('Weather', (weather.note ? '<p>' + esc(weatherSays(weather.note)) + '</p>' : '') + (weather.alerts ? '<p><span class="pill w">Alert</span> ' + esc(String(weather.alerts)) + (weather.alerts === 1 ? ' weather alert is' : ' weather alerts are') + ' in force.</p>' : '') +
        (weather.forecast_at ? '<p class="hint">Forecast from ' + esc(clock(weather.forecast_at)) + '</p>' : ''), { icon: 'cloud' });
    }
    var sent = (settings.nudge_last && settings.nudge_last.sent) || [];
    if (sent.length) {
      // the ship's record is of the last day it nudged, which may not be today
      var nday = settings.nudge_last.day || '', isToday = nday === d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
      right += card(isToday ? 'Nudges, ' + sent.length + ' of 3 today' : 'Nudges, last sent ' + esc(nday), '<div class="rows">' + sent.map(function (s) {
        return '<div class="row"><span class="dot g"></span><span class="m"><b>' + esc(clock(s.at) + ' ' + (s.title || '')) + '</b><div>' + (s.pushed === false ? 'Not pushed, the push failed' : 'Pushed') + '</div></span></div>';
      }).join('') + '</div><div class="bar"><button type="button" class="btn s" data-look-nudge="1">Look now</button></div>', { icon: 'spark' });
    }
    var near = nearYou(settings.location_doc, now);
    if (near) right += near;
    var recent = ((state && state.bodies) || []).filter(function (b) { return b.id !== 'person/me' && changedAt(b); })
      .sort(function (a, b) { var x = changedAt(a), y = changedAt(b); return x < y ? 1 : x > y ? -1 : 0; }).slice(0, 5);
    if (recent.length) {
      right += card('Recently changed', '<div class="rows">' + recent.map(function (b) {
        return '<a class="row" href="#body/' + esc(b.id) + '"><span class="mut">' + icon(ICONS[b.kind] ? b.kind : 'thing') + '</span><span class="m"><b>' + esc(b.name || b.id) + '</b><div>' + when(changedAt(b)) + '</div></span></a>';
      }).join('') + '</div>', { icon: 'activity' });
    }
    if (!left && !right) return out + card('Nothing needs you', '<p>Nothing is late, waiting for your yes, or open. Use the bar above to find something, tell the ship something, or ask it to do something.</p>', { icon: 'check' });
    return out + '<div class="cols"><div class="stack">' + left + '</div><div class="stack">' + right + '</div></div>';
  }
  Object.assign(render, { today: today, askBar: askBar, barOut: barOut, barRequest: barRequest, inboxList: inboxList, inboxChips: inboxChips, inFilter: inFilter, yesDoes: yesDoes, actionItem: actionItem, lateCard: lateCard, moveButtons: moveButtons, situationCards: situationCards });

  // ---- area: sharing ----
  // Every sharing screen is the view named sharing, except the keys page.
  // The address says which: #sharing/<tab>, or #sharing/sphere/<id>/<tab>.
  SCREEN.sharing = function (tab) { return tab === 'keys' ? 'keys' : 'sharing'; };
  // two icons the frame does not have
  ICONS.lock = 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3';
  ICONS.swap = 'M4 8h14l-3-3M20 16H6l3 3';
  var SH_TABS = [['spheres', 'Spheres'], ['single', 'Single shares'], ['matches', 'Matches'], ['location', 'Location'], ['ships', 'Co-owner ships'], ['keys', 'Keys'], ['pushes', 'Pushes'], ['private', 'Private facts']];
  // counts the screens last drew, for the tab bar
  var shCount = {};
  TABS.sharing = function () { return SH_TABS.map(function (t) { return [t[0], t[1], shCount[t[0]] || 0]; }); };
  NEEDS.spheres = function () { return ['/state']; };
  NEEDS.keys = function () { return ['/clients', '/schema']; };
  // the state first, then what the tab shows. A sphere's own tabs ask for
  // more when they are opened: the preview, the private rows and the facts
  NEEDS.sharing = function (id, tab) {
    if (tab === 'location') return ['/state', '/location'];
    if (tab === 'ships') return ['/state', '/owners'];
    if (tab === 'pushes') return ['/state', '/policy'];
    if (tab === 'private') return ['/state', '/private?rows=1'];
    if (id && tab === 'contents') return ['/state', '/shares', '/private'];
    if (id && tab === 'manage') return ['/state', '/shares', '/policy'];
    return ['/state', '/shares'];
  };

  // ---- sharing: small pieces ----
  function shPill(t, c) { return '<span class="pill' + (c ? ' ' + c : '') + '">' + esc(t) + '</span>'; }
  function shBtn(label, cls, attrs) { return '<button type="button" class="btn ' + cls + '" ' + attrs + '>' + esc(label) + '</button>'; }
  function shLink(label, cls, href) { return '<a class="btn ' + cls + '" href="' + esc(href) + '">' + esc(label) + '</a>'; }
  // a row: a dot (a g w r n) or the name of an icon, a title and a line under it (html, escaped by the caller), and what sits at the end
  function shRow(dot, title, sub, end) {
    return '<div class="row">' + (dot.length > 1 ? '<span class="muted">' + icon(dot) + '</span>' : '<span class="dot ' + dot + '"></span>') +
      '<span class="m"><b>' + title + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + '</span><span class="e">' + (end || '') + '</span></div>';
  }
  function shRows(list) { return '<div class="rows">' + list.join('') + '</div>'; }
  function shDate(t) { return fmtTime(t); }
  function shPlural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
  function shTable(cols, rows) { return '<div class="scroll">' + thead(cols) + rows.join('') + '</tbody></table></div>'; }
  function accessWords(mode) { return mode === 'edit' ? 'Reads and adds' : 'Reads only'; }
  function shDot(tone) { return tone || 'n'; }

  // What the host can say about one offer, and no more than it knows. share
  // is { mode }, answer the row in offer_answers or null, followed whether
  // the other ship's own feed of the sphere is read here. A ship that
  // already followed the sphere answers Accepted to a second offer at once,
  // so for a change of access the answer proves nothing: only the feed read
  // here does, and the host says the change waits for their answer.
  function offerWords(share, answer, followed) {
    var edit = !!share && share.mode === 'edit', a = answer && typeof answer === 'object' ? answer : null;
    var held = 'Their ship follows this sphere already. A change of access waits for their answer.', less = 'What they add is no longer read here. Their ship shows the old access until they answer.';
    if (a && a.taken === false) return { state: 'Refused', tone: 'r', again: true, note: 'Their ship refused the offer: ' + esc(a.why || 'no reason given') + '.' };
    var said = !!(a && a.taken && a.accepted);
    if (edit) {
      if (followed) return { state: 'Accepted', tone: 'g', again: false, note: a && a.accepted_at ? 'Accepted ' + shDate(a.accepted_at) + '.' : '' };
      if (said) return { state: 'Waiting on their ship', tone: 'w', again: false, note: held };
      if (a) return { state: 'Waiting on their ship', tone: 'w', again: false, note: 'The offer reached their ship. It waits there for their answer.' };
    } else {
      if (said && followed) return { state: 'Waiting on their ship', tone: 'w', again: false, note: less };
      if (said) return { state: 'Accepted', tone: 'g', again: false, note: a.accepted_at ? 'Accepted ' + shDate(a.accepted_at) + '.' : '' };
      if (a) return { state: 'Offered. Their ship has it.', tone: 'w', again: false, note: 'An older orrery does not say when it is accepted, so this stays offered.' };
      if (followed) return { state: 'Waiting on their ship', tone: 'w', again: false, note: less };
    }
    return { state: 'No answer yet', tone: 'w', again: true, note: 'Their ship has not answered. An older orrery never does, so it may still be waiting for them.' };
  }

  // the model of what is shared, from the state and GET /api/shares
  function shModel(state, shares) {
    shares = obj(shares);
    var follows = Object.keys(obj(shares.sphere_follows)).map(function (k) { return Object.assign({ key: k }, obj(shares.sphere_follows[k])); });
    var peers = follows.filter(function (f) { return f.role === 'peer'; });
    var hosts = follows.filter(function (f) { return f.role === 'host'; });
    var local = {}, back = {};
    peers.forEach(function (f) { local[f.local] = f; back[f.local + '|' + f.host] = true; });
    var own = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'sphere' && !local[b.id]; });
    if (!own.some(function (b) { return b.id === 'sphere/home'; })) own.unshift({ id: 'sphere/home', kind: 'sphere', name: 'Home', attrs: {} });
    own.sort(function (a, b) { return a.id === 'sphere/home' ? -1 : b.id === 'sphere/home' ? 1 : String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    return { shares: shares, state: state || {}, peers: peers, hosts: hosts, local: local, back: back, own: own,
      given: obj(shares.sphere_shares), answers: obj(shares.offer_answers), offers: Object.keys(obj(shares.sphere_offers)).map(function (k) { return obj(shares.sphere_offers[k]); }),
      ok: !!shares && Object.prototype.hasOwnProperty.call(shares, 'sphere_shares') };
  }
  function shNameOf(m, id) { return nameOfBody(id, m.state); }
  // each ship a sphere of yours is shared with, and how far its offer got
  function shPeople(m, id) {
    var given = obj(m.given[id]);
    return Object.keys(given).filter(function (ship) { return !m.back[id + '|' + ship]; }).sort().map(function (ship) {
      var mode = given[ship] === 'edit' ? 'edit' : 'read';
      var theirs = m.hosts.filter(function (h) { return h.local === id && h.host === ship; })[0] || null;
      var ans = m.answers[id + '|' + ship] || null;
      return { ship: ship, name: nameOfShip(ship, m.state), mode: mode, theirs: theirs, answer: ans, words: offerWords({ mode: mode }, ans, !!theirs) };
    });
  }
  function shMembers(state, id) {
    return ((state && state.bodies) || []).filter(function (b) {
      if (b.kind === 'sphere') return false;
      var named = sphereRefs(b);
      return named.indexOf(id) >= 0 || (!named.length && id === 'sphere/home');
    });
  }
  // filed by that ship, not by the owner, a reader or a third ship. Its twin row and a looked-up point are this ship's own bookkeeping
  function shTheirs(attr, r, host) { return attr === 'twin' ? obj(r.value).ship === host : r.by === host || (attr === 'geo' && r.by === 'ship'); }
  function shHost(state, id) { return obj(obj(rowsAt(index(state)[id], 'twin')[0]).value).ship || ''; }
  // what came from the host alone: filed in this sphere and no other, with every fact filed by the host,
  // no open action about it, and nothing that stays naming it
  function shCame(state, id) {
    var host = shHost(state, id), open = pendingOf(state), came = !host ? [] : shMembers(state, id).filter(function (b) {
      return b.id !== 'person/me' && b.id !== (state.me || '') && !open[b.id] && sphereRefs(b).every(function (x) { return x === id; }) &&
        Object.keys(b.attrs || {}).every(function (a) { return rowsAt(b, a).every(function (r) { return shTheirs(a, r, host); }); });
    });
    for (;;) {
      var named = Object.create(null);
      state.bodies.forEach(function (b) {
        if (b.id !== id && came.indexOf(b) < 0) Object.keys(b.attrs || {}).forEach(function (a) { rowsAt(b, a).forEach(function (r) { named[refIn(r)] = 1; }); });
      });
      var next = came.filter(function (b) { return !named[b.id]; });
      if (next.length === came.length) return came;
      came = next;
    }
  }
  function shOpenSituations(state, id) {
    var byId = index(state);
    return ((state && state.bodies) || []).filter(function (b) {
      var p = b.kind === 'situation' && phase(b);
      return p && p !== 'over' && p !== 'closed' && p !== 'cancelled' && situationSpheres(b, byId).indexOf(id) >= 0;
    });
  }
  function shFilings(state, id) {
    return ((state && state.actions) || []).filter(function (a) {
      return a.kind === 'fact' && a.status === 'proposed' && a.payload && a.payload.attr === 'sphere' && (!id || (a.payload.value && a.payload.value.ref === id));
    });
  }
  function shFilingRow(a, state) {
    var byId = index(state), by = String(a.by || '');
    return shRow('w', namedText(a.title, byId), by.charAt(0) === '~' ? 'Filed by ' + esc(nameOfShip(by, state)) + '. It asks first.' : 'Proposed by ' + esc(by || 'a model') + '.',
      shBtn('File it', 's p', 'data-move="' + esc(a.id) + ':approved"') + shBtn('No', 's', 'data-move="' + esc(a.id) + ':dismissed"'));
  }
  function shHref(id, tab) { return '#sharing/sphere/' + id + '/' + tab; }

  // why a thing is in a sphere: who filed it there, else that it is filed nowhere
  function whyThere(b, sphere, state) {
    var named = rowsAt(b, 'sphere').filter(function (r) { return refIn(r) === sphere; });
    if (!named.length) return sphere === 'sphere/home' ? 'Filed nowhere else' : 'Through the people it names';
    var mine = named.filter(function (r) { return String(r.by || '').charAt(0) !== '~'; })[0];
    if (mine) return 'You filed it';
    return esc(nameOfShip(String(named[0].by || ''), state)) + ' filed it';
  }
  // what other ships see of a thing in a sphere: all of it, all but the facts kept private, or only its name
  function shSees(b, id, priv) {
    var named = rowsAt(b, 'sphere').filter(function (r) { return refIn(r) === id; });
    if ((b.id === 'person/me' || b.ship) && named.length && named.every(function (r) { return String(r.by || '').charAt(0) === '~'; })) return 'Its name only';
    var ids = obj(priv).ids || [], kept = 0;
    Object.keys(b.attrs || {}).forEach(function (a) { rowsAt(b, a).forEach(function (r) { if (r && r.obs && ids.indexOf(r.obs) >= 0) kept += 1; }); });
    return kept ? 'All but ' + shPlural(kept, 'fact') : 'Yes';
  }

  // ---- sharing: the list of spheres ----
  function shShareErr(m) {
    return m.ok ? '' : '<p class="bad">The ship did not answer about sharing, so who each sphere is shared with is not shown. Reload to try again.</p>';
  }
  // exactly what Delete takes: the sphere and each thing that came from the host alone, by kind, and how many stay
  function shGoneWords(name, kids, stay) {
    var kinds = {};
    kids.forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
    var list = Object.keys(kinds).sort().map(function (k) { return kinds[k] + ' ' + k + (kinds[k] === 1 ? '' : 's'); });
    return '<p>This deletes the sphere ' + esc(name) + (kids.length ? ' and the ' + shPlural(kids.length, 'thing') + ' that came from the other ship alone (' + esc(list.join(', ')) + '), with their facts' : '') + ' from your ship. There is no undo.</p>' +
      (kids.length ? '<p>' + esc(kids.slice(0, 20).map(function (b) { return b.name || b.id; }).join(', ') + (kids.length > 20 ? ' and ' + (kids.length - 20) + ' more' : '')) + '</p>' : '') +
      (stay ? '<p>' + shPlural(stay, 'thing') + ' in it ' + (stay === 1 ? 'stays and only leaves' : 'stay and only leave') + ' this sphere.</p>' : '') +
      '<p class="hint">Anything you or someone else ever wrote on stays, and so does anything your own things name. Keep it instead, and it all stays, as a sphere of your own.</p>';
  }
  // a sphere that came from another ship and has no follow now: its host stopped sharing it.
  // The ship deletes the follow and keeps what was read, so the twin row it laid on accepting is what is left
  // Your own shared sphere has twin rows too, of the peers' copies, so what tells them apart is the id:
  // accepting always makes the host's name, cut short if long, and four hex digits
  function shDead(m) {
    if (!m.ok) return [];
    return ((m.state && m.state.bodies) || []).filter(function (b) { return b.kind === 'sphere' && !m.local[b.id]; }).map(function (b) {
      var stem = (/^(sphere\/.+)-[0-9a-f]{4}$/.exec(b.id) || [])[1];
      var t = stem && rowsAt(b, 'twin').filter(function (x) { var id = String(obj(x.value).id || ''); return id.indexOf(stem) === 0 && id.indexOf(b.id) !== 0; })[0];
      return t && { b: b, host: obj(t.value).ship || '', obs: t.obs || '' };
    }).filter(Boolean);
  }
  function shNeeds(m) {
    var state = m.state, rows = [];
    shDead(m).forEach(function (x) {
      rows.push(shRow('w', esc(x.host ? nameOfShip(x.host, state) : 'The host') + ' stopped sharing ' + esc(x.b.name || x.b.id),
        'What you already hold stays. Nothing new will come. ' + esc(shPlural(shCame(state, x.b.id).length, 'thing')) + ' came from it.',
        shBtn('Keep it as mine', 's', 'data-sh-gone-keep="' + esc(x.b.id) + '" data-obs="' + esc(x.obs) + '"') + shBtn('Delete it', 's d', 'data-sh-gone-del="' + esc(x.b.id) + '"')));
    });
    m.offers.forEach(function (o) {
      var fol = m.peers.filter(function (f) { return f.host === o.host && f.sphere === o.sphere; })[0];
      var who = esc(nameOfShip(o.host, state)), at = 'data-host="' + esc(o.host) + '" data-sphere="' + esc(o.sphere) + '"';
      rows.push(shRow('a', fol ? who + ' offers you a different access to ' + esc(o.name || o.sphere) : who + ' offers you ' + esc(o.name || o.sphere),
        fol ? 'You have it as ' + accessWords(fol.mode) + '. They offer ' + accessWords(o.mode) + '. A change of access waits for your answer.'
          : (o.mode === 'edit' ? 'You could read it and add to it.' : 'You could read it.') + ' It lands on a new sphere of yours.',
        shBtn('Look and decide', 's p', 'data-sh-look="1" ' + at) + shBtn('Decline', 's', 'data-decline-sphere="1" ' + at)));
    });
    Object.keys(obj(m.shares.offers)).map(function (k) { return obj(m.shares.offers[k]); }).forEach(function (o) {
      var at = 'data-host="' + esc(o.host) + '" data-id="' + esc(o.id) + '"';
      rows.push(shRow('a', esc(o.name || o.id), 'From ' + esc(nameOfShip(o.host, state)) + ', ' + accessWords(o.mode) + '. One thing, not a sphere.',
        shBtn('Accept', 's p', 'data-accept-body="1" ' + at) + shBtn('Decline', 's', 'data-decline-body="1" ' + at)));
    });
    m.peers.forEach(function (f) {
      var n = (f.pending || []).length;
      if (!n) return;
      rows.push(shRow('w', esc(shNameOf(m, f.local)) + ' is on hold until you answer ' + shPlural(n, 'match', 'matches'), 'Nothing new is read from ' + esc(nameOfShip(f.host, state)) + ' before that.',
        shLink('Answer', 's', shHref(f.local, 'matches'))));
    });
    shFilings(state).forEach(function (a) { rows.push(shFilingRow(a, state)); });
    return rows;
  }
  function shOwnCard(m, s, now) {
    var people = shPeople(m, s.id), mem = shMembers(m.state, s.id), sits = shOpenSituations(m.state, s.id);
    var summary = s.attrs && s.attrs.summary && s.attrs.summary.value;
    var body = '<p class="sec">' + esc(shPlural(mem.length, 'thing') + ', ' + shPlural(sits.length, 'open situation') + '.') + (summary ? ' ' + esc(String(summary)) : '') + '</p>';
    if (m.ok && !people.length) body += '<p class="hint">No one you share with is told that this sphere exists.</p>';
    else if (m.ok) body += shRows(people.map(function (p) {
      return shRow(shDot(p.words.tone), esc(p.name), esc(accessWords(p.mode)) + '. ' + p.words.note, shPill(p.words.state, p.words.tone));
    }));
    body += '<div class="bar">' + shLink('Open', 's', shHref(s.id, 'people')) + shBtn('Add a person', 's q', 'data-sh-share-for="' + esc(s.id) + '"') + '</div>';
    return card(s.name || s.id, body, { icon: m.ok && !people.length ? 'lock' : 'sphere', right: shPill(m.ok && !people.length ? 'Only you' : 'Yours') });
  }
  function shFollowCard(m, f) {
    var mem = shMembers(m.state, f.local), n = (f.pending || []).length;
    var last = n ? 'On hold. ' + shPlural(n, 'match', 'matches') + ' to answer.' : f.error ? '<span class="bad">' + esc(f.error) + '</span>' : f.last ? 'Last read ' + shDate(f.last) + '.' : 'The first read has not finished.';
    var body = '<p class="sec">' + esc(shPlural(mem.length, 'thing') + '. From ' + nameOfShip(f.host, m.state) + '.') + '</p>' +
      shRows([shRow(n || f.error ? 'w' : 'g', esc(nameOfShip(f.host, m.state)), (f.mode === 'edit' ? 'You read and add. ' : 'You read. ') + last, n ? shPill(shPlural(n, 'match', 'matches') + ' to answer', 'w') : '')]) +
      '<div class="bar">' + shLink('Open', 's', shHref(f.local, 'now')) + '</div>';
    return card(shNameOf(m, f.local), body, { icon: 'sphere', right: shPill('Shared with you', 'a') });
  }
  function sphereList(state, shares, now) {
    var m = shModel(state, shares), need = shNeeds(m);
    var out = '<div class="sh"><div class="bar"><h1>Spheres</h1><span class="grow"></span>' + shBtn('New sphere', '', 'data-sh-new="1"') + shBtn('Share a sphere', 'p', 'data-sh-share-for=""') + '</div>' + shShareErr(m);
    out += card('Needs you', need.length ? shRows(need) : '<p class="sec">Nothing waits for you.</p>', { cls: need.length ? 'acc' : '', id: 'sh-needs' });
    out += '<div class="kick sh-kick">Your spheres</div><div class="g2">' + m.own.map(function (s) { return shOwnCard(m, s, now); }).join('') + '</div>';
    if (m.peers.length) out += '<div class="kick sh-kick">Shared with you</div><div class="g2">' + m.peers.map(function (f) { return shFollowCard(m, f); }).join('') + '</div>';
    return out + card('By person', peopleTable(state, shares), { icon: 'person' }) + '</div>';
  }

  // one row for each person, across spheres and single shares
  function peopleTable(state, shares) {
    var m = shModel(state, shares), who = {}, order = [];
    function at(key, name, ship) {
      if (!who[key]) { who[key] = { name: name, ship: ship, sees: [], theirs: [], alone: [] }; order.push(key); }
      return who[key];
    }
    var sh = m.shares, viaSit = function (id, ship) { return Object.keys(obj(obj(sh.situation_shares)[id])).some(function (p) { return obj(sh.situation_shares[id][p]).ship === ship; }); };
    m.own.forEach(function (s) {
      shPeople(m, s.id).forEach(function (p) {
        at(p.ship, p.name, p.ship).sees.push('<b>' + esc(s.name || s.id) + '</b> <span class="muted">' + esc(accessWords(p.mode)) + ', ' + esc(p.words.state.split('.')[0]) + '</span>');
      });
    });
    m.peers.forEach(function (f) {
      at(f.host, nameOfShip(f.host, state), f.host).theirs.push('<b>' + esc(shNameOf(m, f.local)) + '</b> <span class="muted">' + (f.mode === 'edit' ? 'you read and add' : 'you read') + '</span>');
    });
    Object.keys(obj(sh.shares)).forEach(function (id) {
      Object.keys(obj(sh.shares[id])).forEach(function (ship) {
        if (viaSit(id, ship)) return;
        at(ship, nameOfShip(ship, state), ship).alone.push(bodyLink(id, state) + ' <span class="muted">' + esc(accessWords(sh.shares[id][ship])) + '</span>');
      });
    });
    Object.keys(obj(sh.accepted)).map(function (k) { return obj(sh.accepted[k]); }).forEach(function (r) {
      at(r.host, nameOfShip(r.host, state), r.host).theirs.push(bodyLink(r.target || r.id, state) + ' <span class="muted">one thing</span>');
    });
    Object.keys(obj(sh.situation_shares)).forEach(function (sid) {
      Object.keys(obj(sh.situation_shares[sid])).forEach(function (pid) {
        var e = obj(sh.situation_shares[sid][pid]);
        at(e.ship || pid, nameOfBody(pid, state), e.ship || '').alone.push(bodyLink(sid, state) + ' <span class="muted">' + (e.ship ? 'on their orrery' : e.via === 'mail' ? 'by mail' : e.via === 'telegram' ? 'by Telegram' : e.via ? 'by ' + esc(e.via) : esc(e.note || 'not reached')) + '</span>');
      });
    });
    if (!order.length) return '<p class="empty">Nothing is shared with anyone yet.</p>';
    order.sort(function (a, b) { return String(who[a].name).localeCompare(String(who[b].name)); });
    return shTable(['Person', 'Can see', 'Shares with you', 'Alone'], order.map(function (k) {
      var w = who[k], ln = function (l) { return l.map(function (x) { return '<div>' + x + '</div>'; }).join(''); };
      return '<tr>' + cell('Person', '<b>' + esc(w.name) + '</b>' + (w.ship ? '' : ' <span class="muted">no ship</span>')) + cell('Can see', ln(w.sees)) + cell('Shares with you', ln(w.theirs)) + cell('Alone', ln(w.alone)) + '</tr>';
    }));
  }

  // ---- sharing: one sphere ----
  var OWN_TABS = [['people', 'People'], ['contents', 'What is in it'], ['stays', 'What stays here'], ['changes', 'Changes'], ['tasks', 'Tasks'], ['manage', 'Manage']];
  var THEIR_TABS = [['now', 'Now'], ['matches', 'Matches'], ['back', 'What goes back'], ['leave', 'Leave']];
  function shHead(kick, title, right) {
    return '<div class="bar sh-head"><a class="btn q" href="#sharing/spheres" aria-label="Back to all spheres">' + icon('back') + '</a><div><div class="kick">' + esc(kick) + '</div><h1>' + esc(title) + '</h1></div><span class="grow"></span>' + (right || '') + '</div>';
  }
  function shSphereTabs(id, list, cur) { return '<nav class="tabs sh-tabs" aria-label="This sphere">' + tabs('sharing/sphere/' + id, list, cur) + '</nav>'; }
  function spherePage(id, tab, state, shares, extra) {
    extra = extra || {};
    var m = shModel(state, shares), fol = m.local[id];
    var body = ((state && state.bodies) || []).filter(function (b) { return b.id === id && b.kind === 'sphere'; })[0] || (id === 'sphere/home' ? { id: id, kind: 'sphere', name: 'Home', attrs: {} } : null);
    if (!body) return '<div class="sh">' + shHead('Sphere', 'No such sphere') + '<p class="muted">This ship holds no sphere by that name. <a href="#sharing/spheres">All spheres</a>.</p></div>';
    if (fol) return theirPage(m, body, fol, tab, extra);
    var list = OWN_TABS.map(function (t) {
      return [t[0], t[1], t[0] === 'people' ? shPeople(m, id).length : t[0] === 'tasks' ? shTasks(m, id).length : 0];
    });
    var cur = OWN_TABS.some(function (t) { return t[0] === tab; }) ? tab : 'people';
    var right = (shPeople(m, id).some(function (p) { return p.theirs; }) ? shBtn('Read now', '', 'data-sync="1"') : '') + shBtn('Add a person', 'p', 'data-sh-share-for="' + esc(id) + '"');
    return '<div class="sh">' + shHead('Your sphere', body.name || id, right) + shSphereTabs(id, list, cur) + shShareErr(m) + '<div id="sh-body">' + ownBody(m, body, cur, extra) + '</div></div>';
  }
  function ownBody(m, s, tab, extra) {
    return (tab === 'contents' ? ownContents : tab === 'stays' ? ownStays : tab === 'changes' ? ownChanges : tab === 'tasks' ? ownTasks : tab === 'manage' ? ownManage : ownPeople)(m, s, extra);
  }
  function shTheirsLine(p) {
    var t = p.theirs;
    if (p.mode !== 'edit' || !t) return '';
    var got = t.brought && (t.brought.facts || t.brought.corrections || t.brought.tasks) ? ' Last brought ' + shPlural(t.brought.facts || 0, 'fact') + ', ' + shPlural(t.brought.corrections || 0, 'correction') + ', ' + shPlural(t.brought.tasks || 0, 'task') + '.' : '';
    // a ship that has added nothing has no feed to read, which is not a fault
    if (t.error && t.last && !t.seq) return ' Nothing has come from them yet.';
    return ' ' + (t.last ? 'Their changes read ' + shDate(t.last) + '.' : 'Their changes are not read yet.') + (t.error ? ' <span class="bad">' + esc(t.error) + '</span>' : '') + got;
  }
  function shOthersLine(others) {
    return others.length ? esc(others.map(function (x) { return x.name || x.id; }).join(', ')) + (others.length === 1 ? ' is' : ' are') + ' not named to anyone here.' : 'None.';
  }
  // one person a sphere is shared with: access, how far the offer got, and what can be done
  function shPersonRow(id, p) {
    var at = 'data-sphere="' + esc(id) + '" data-ship="' + esc(p.ship) + '"';
    var btns = (p.words.again ? shBtn('Offer again', 's', 'data-sh-again="1" ' + at + ' data-mode="' + p.mode + '"') : '') +
      shBtn('Change access', 's', 'data-sh-access="1" ' + at + ' data-mode="' + p.mode + '"') +
      shBtn(p.words.state === 'Accepted' ? 'Stop' : 'Take it back', 's d', 'data-unshare-sphere="' + esc(id) + '" data-ship="' + esc(p.ship) + '"');
    return shRow(shDot(p.words.tone), esc(p.name), esc(accessWords(p.mode)) + '. ' + p.words.note + shTheirsLine(p), shPill(p.words.state, p.words.tone) + btns);
  }
  function ownPeople(m, s) {
    var id = s.id, ppl = shPeople(m, id);
    var rows = [shRow('person', 'You', 'Owner. Only you decide who else is in.', shPill('Owner', 'a'))].concat(ppl.map(function (p) { return shPersonRow(id, p); }));
    var out = card('Who is in it', shRows(rows), { icon: 'person', right: shBtn('Add a person', 's', 'data-sh-share-for="' + esc(id) + '"') });
    out += '<div class="g2">' + card('What each access means', shRows([
      shRow('person', 'Reads only', 'Sees everything in ' + esc(s.name || id) + ' that is not kept back. Nothing of theirs comes here.'),
      shRow('swap', 'Reads and adds', 'Their facts, corrections and tasks come here too, each under their name.')])) +
      card('Changing access', '<p>Less access applies at once. More access is a new offer: they can read as before, and what they add comes here only after they accept it.</p>') + '</div>';
    return out;
  }
  // where a thing can be filed: your spheres, and one shared with you that you may add to
  function shTargets(state, shares, except) {
    var m = shModel(state, shares);
    return m.own.map(function (b) { return [b.id, b.name || b.id]; }).concat(m.peers.filter(function (f) { return f.mode === 'edit'; }).map(function (f) {
      return [f.local, shNameOf(m, f.local) + ' (shared by ' + nameOfShip(f.host, state) + ')'];
    })).filter(function (x) { return x[0] !== except; });
  }
  // what a move writes: the sphere to add, or none if it is there already, and the rows to take out
  function shMovePlan(b, to, from) {
    return { add: sphereRefs(b).indexOf(to) >= 0 ? '' : to,
      drop: from ? rowsAt(b, 'sphere').filter(function (r) { return refIn(r) === from && r.obs; }).map(function (r) { return r.obs; }) : [] };
  }
  function shFactCount(b) { return Object.keys(b.attrs || {}).reduce(function (n, a) { return n + (a === 'sphere' ? 0 : rowsAt(b, a).length); }, 0); }
  // the things that can be added to a sphere, for the words typed; put holds the ones added while the dialog is open
  function shAddRows(state, id, q, put) {
    if (!String(q || '').trim()) return '';
    var hits = ((state && state.bodies) || []).filter(function (b) { return b.kind !== 'sphere' && b.id !== 'person/me' && (put[b.id] || sphereRefs(b).indexOf(id) < 0) && !(id === 'sphere/home' && !sphereRefs(b).length); })
      .map(function (b) { return { b: b, s: Math.max(matchScore(q, b.name), matchScore(q, b.id) - 10) }; }).filter(function (x) { return x.s > 30; })
      .sort(function (a, b) { return b.s - a.s || String(a.b.name || a.b.id).localeCompare(String(b.b.name || b.b.id)); }).slice(0, 8);
    if (!hits.length) return '<p class="sec">Nothing else by that name.</p>';
    return shRows(hits.map(function (x) {
      var b = x.b, at = sphereRefs(b);
      return shRow('n', esc(b.name || b.id), esc(b.kind) + (put[b.id] ? ', in this sphere now.' : at.length ? ', in ' + esc(at.map(function (i) { return nameOfBody(i, state); }).join(', ')) + '. It stays there too.' : ', filed nowhere. It leaves Home when you add it here.'),
        put[b.id] ? shPill('Added', 'g') : shBtn('Add', 's', 'data-sh-put="' + esc(b.id) + '"'));
    }));
  }
  function shLoose(state) { return shMembers(state, 'sphere/home').filter(function (b) { return !sphereRefs(b).length && b.id !== 'person/me'; }); }
  // one thing filed nowhere, and where it could go
  function shSortStep(state, shares, id) {
    var b = ((state && state.bodies) || []).filter(function (x) { return x.id === id; })[0] || { id: id };
    return '<h3>' + esc(b.name || b.id) + '</h3><p class="sec">' + esc(b.kind || '') + ', ' + shPlural(shFactCount(b), 'fact') + '</p><div class="chips">' +
      shTargets(state, shares).map(function (t) { return '<button type="button" class="chip" data-sh-sort-to="' + esc(t[0]) + '">' + esc(t[0] === 'sphere/home' ? 'Keep in Home' : t[1]) + '</button>'; }).join('') +
      '</div><p class="hint">The people in the sphere you choose will see it.</p><div class="bar">' + shBtn('Skip it', 's', 'data-sh-sort-to=""') + '</div>';
  }
  // the facts of a sphere that match the words and are not kept private yet
  function shFindRows(state, id, q, priv) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), kept = obj(priv).ids || [], out = [];
    if (!words.length) return '';
    shMembers(state, id).forEach(function (b) {
      Object.keys(b.attrs || {}).forEach(function (a) {
        if (a === 'sphere' || a === 'twin') return;
        rowsAt(b, a).forEach(function (r) {
          if (!r || !r.obs || kept.indexOf(r.obs) >= 0 || String(r.by || '').charAt(0) === '~') return;
          var ref = refIn(r), text = ((b.name || b.id) + ' ' + a + ' ' + (ref ? nameOfBody(ref, state) : typeof r.value === 'object' ? JSON.stringify(r.value) : r.value)).toLowerCase();
          if (words.every(function (w) { return text.indexOf(w) >= 0; })) out.push(shRow('n', esc(b.name || b.id) + ': ' + (ref ? esc(nameOfBody(ref, state)) : fmtValue(r.value)), esc(a) + (r.at ? ', ' + shDate(r.at) : ''), shBtn('Keep private', 's', 'data-private="' + esc(r.obs) + '" data-keep="1"')));
        });
      });
    });
    return out.length ? shRows(out.slice(0, 12)) + (out.length > 12 ? '<p class="hint">And ' + (out.length - 12) + ' more. Type another word.</p>' : '') : '<p class="sec">No fact here matches that.</p>';
  }
  function ownContents(m, s, extra) {
    var id = s.id, mem = shMembers(m.state, id), byId = index(m.state), filings = shFilings(m.state, id), out = '';
    if (filings.length) out += card('Needs a decision', shRows(filings.map(function (a) { return shFilingRow(a, m.state); })) + '<p class="hint">What a model files under a sphere waits here until you have confirmed three.</p>', { cls: 'amb' });
    out += '<div class="bar"><p class="sec">' + (mem.length ? esc(kindCounts(mem) + '.') : 'Nothing is filed here yet.') + '</p><span class="grow"></span>' + shBtn('Add things', 's', 'data-sh-add="' + esc(id) + '"') + '</div>';
    if (mem.length) {
      var shown = mem.slice(0, 100), priv = extra && extra.priv;
      out += card('In ' + (s.name || id), shTable(['Thing', 'Kind', 'Here because', 'Others see', 'Move'], shown.map(function (b) {
        return '<tr>' + cell('Thing', '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>') + cell('Kind', esc(b.kind)) + cell('Here because', whyThere(b, id, m.state)) + cell('Others see', esc(shSees(b, id, priv))) + cell('Move', b.id === 'person/me' ? '' : shBtn('Move', 's', 'data-sh-file="' + esc(b.id) + '" data-sphere="' + esc(id) + '"')) + '</tr>';
      })) + (mem.length > shown.length ? '<p class="hint">And ' + (mem.length - shown.length) + ' more.</p>' : '') +
        '<p class="hint">Private facts, sensitive facts and facts from other ships never cross. See What stays here.</p>');
    }
    var about = shOpenSituations(m.state, id).filter(function (b) { return mem.indexOf(b) < 0; });
    if (about.length) out += card('Open situations about what is here', shRows(about.map(function (b) {
      return shRow('situation', '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>', 'Filed nowhere, so it is shared with Home, not with this sphere.', shBtn('Move', 's', 'data-sh-file="' + esc(b.id) + '" data-sphere="sphere/home"'));
    })));
    if (id === 'sphere/home') {
      var loose = shLoose(m.state);
      if (loose.length) out += card('Filed nowhere: ' + shPlural(loose.length, 'thing'), '<p>They are in Home only because they are filed nowhere, and everyone Home is shared with can see them. File the ones that are not for Home somewhere else.</p>' +
        '<p>' + loose.slice(0, 12).map(function (b) { return '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>'; }).join(', ') + (loose.length > 12 ? ' and ' + (loose.length - 12) + ' more' : '') + '</p>' +
        '<div class="bar uncover">' + shBtn('Go through them', 's p', 'data-sh-sort="1"') + '</div>', { cls: 'amb' });
    }
    return out;
  }
  function ownStays(m, s, extra) {
    var id = s.id, pv = extra.preview, held = pv && pv.held || {}, out = '', mem = shMembers(m.state, id);
    var ids = {}; mem.forEach(function (b) { ids[b.id] = true; });
    var mine = ((extra.priv && extra.priv.rows) || []).filter(function (r) { return ids[r.subject]; });
    var others = m.own.filter(function (x) { return x.id !== id; });
    if (pv) {
      out += card('What crosses now', '<div class="g3">' + [[pv.members, 'Things'], [pv.facts, 'Facts'], [pv.tasks, 'Open tasks']].map(function (x) {
        return '<div class="tile"><span class="n">' + esc(String(x[0] || 0)) + '</span><span class="sec">' + esc(x[1]) + '</span></div>';
      }).join('') + '</div>' + (pv.names_only ? '<p class="hint">' + shPlural(pv.names_only, 'more thing') + (pv.names_only === 1 ? ' crosses' : ' cross') + ' as a name only.</p>' : '') +
        (!pv.facts && !pv.tasks ? '<p class="hint">Nothing crosses yet.</p>' : ''), { icon: 'share' });
    } else if (extra.previewError) {
      out += card('What crosses now', '<p class="bad">The ship could not count it: ' + esc(extra.previewError) + '</p>', { icon: 'share' });
    } else {
      out += card('What crosses now', '<div data-poll="0">' + waitLine('Counting what would cross', extra.seconds || 0) + '</div>', { icon: 'share' });
    }
    out += card('Never leaves your ship', shRows([
      shRow('lock', pv ? (held.private || 0) + ' private' : 'Private', 'Facts you kept private. They are held back from everyone this sphere is shared with.'),
      shRow('lock', pv ? (held.sensitive || 0) + ' sensitive' : 'Sensitive', 'Health, income and the like, set in <a href="#settings">Settings</a>.'),
      shRow('person', pv ? (held.ship || 0) + ' from other ships' : 'From other ships', 'A fact a ship told you is not passed on.'),
      shRow('sphere', 'Your other spheres', shOthersLine(others))]), { icon: 'lock' });
    if (extra.priv) out += card('Keep something back', '<label class="f">Find a fact in ' + esc(s.name || id) + '<input class="i" data-sh-find="' + esc(id) + '" autocomplete="off" value="' + esc(extra.find || '') + '" placeholder="a word from it"></label><div id="sh-found" aria-live="polite">' + shFindRows(m.state, id, extra.find, extra.priv) + '</div>', { icon: 'lock' });
    out += card('Kept private in ' + (s.name || id), (mine.length ? privateList(mine, m.state) : '<p class="sec">' + (extra.priv ? 'None of the facts in this sphere is kept private.' : extra.privError ? 'The ship did not answer: ' + esc(extra.privError) : 'Reading the private list.') + '</p>') +
      '<p class="hint">Keeping a fact private stops it from now on. A ship that already holds a copy keeps it, and this page cannot take it back.</p>', { icon: 'lock' });
    return out;
  }
  function attrWord(a) { return esc(capital(String(a || '').replace(/-/g, ' '))); }
  function ownChanges(m, s, extra) {
    var id = s.id, mem = {}; shMembers(m.state, id).forEach(function (b) { mem[b.id] = true; });
    if (!extra.found) return extra.foundError ? '<p class="bad">The ship could not search the changes: ' + esc(extra.foundError) + '</p>' : '<div data-poll="0">' + waitLine('Reading the changes', extra.seconds || 0) + '</div>';
    var byId = index(m.state), rows = (extra.found.rows || []).filter(function (r) { return mem[r.subject] && r.attr !== 'geo' && r.attr !== 'twin'; });
    var ships = {}; rows.forEach(function (r) { if (String(r.by || '').charAt(0) === '~') ships[r.by] = true; });
    var who = extra.who || '';
    var chip = function (v, label) { return '<button type="button" class="chip" data-sh-who="' + esc(v) + '" aria-pressed="' + (who === v) + '">' + esc(label) + '</button>'; };
    var shown = rows.filter(function (r) { return !who ? true : who === 'you' ? String(r.by || '').charAt(0) !== '~' : r.by === who; });
    var out = '<div class="chips">' + chip('', 'Everyone') + Object.keys(ships).sort().map(function (s2) { return chip(s2, nameOfShip(s2, m.state)); }).join('') + chip('you', 'You') + '</div>';
    out += card('The last two weeks', shown.length ? shRows(shown.slice(0, 100).map(function (r) {
      var theirs = String(r.by || '').charAt(0) === '~', plainV = typeof r.value === 'string' || typeof r.value === 'number';
      return shRow(theirs ? 'swap' : 'person', r.attr === 'sphere' ? bodyLink(r.subject, m.state) + ' <span class="muted">put in</span> ' + namedValue(r.value, byId) : attrWord(r.attr) + ': ' + namedValue(r.value, byId) + ' <span class="muted">on ' + esc(r.name || r.subject) + '</span>',
        shDate(r.seen) + ' by ' + (theirs ? esc(nameOfShip(r.by, m.state)) : 'you'),
        theirs && plainV ? '<button type="button" class="btn s" data-correct="' + esc(r.subject) + '" data-attr="' + esc(r.attr) + '" data-value="' + esc(String(r.value)) + '">Not true</button>' : '');
    })) : '<p class="sec">Nothing changed in this sphere in the last two weeks.</p>');
    return out;
  }
  function shTasks(m, id) {
    var ids = {}; shMembers(m.state, id).forEach(function (b) { ids[b.id] = true; });
    return ((m.state && m.state.actions) || []).filter(function (a) {
      return ['proposed', 'approved', 'claimed', 'waiting'].indexOf(a.status) >= 0 && (a.kind === 'task' || a.kind === 'note' || a.kind === 'message' || a.kind === 'calendar') && (a.about || []).some(function (x) { return ids[x]; });
    });
  }
  function shGive(m, s) {
    var mem = shMembers(m.state, s.id), ppl = shPeople(m, s.id);
    if (!mem.length) return card('Give a task to someone', '<p class="sec">A task goes with the thing it is about, and this sphere is empty. Add something to it first.</p>');
    var people = ((m.state && m.state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.id !== 'person/me'; });
    var first = people.filter(function (b) { return ppl.some(function (p) { return p.ship === b.ship; }); })[0];
    var shown = people.map(function (p) { return Object.assign({}, p, { name: (p.name || p.id) + (ppl.some(function (x) { return x.ship === p.ship; }) ? '' : ' (not in this sphere)') }); });
    return card('Give a task to someone', '<div class="form" id="sh-give"><label class="f">Task<input class="i" name="sh-task" maxlength="200" placeholder="Return the library books"></label>' +
      '<label class="f">Who' + personPicker('sh-who', shown, { current: first && first.id }) + '</label>' +
      '<label class="f">What it is about<select class="i" name="sh-about">' + mem.slice().sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); }).map(function (b) { return '<option value="' + esc(b.id) + '"' + (first && b.id === first.id ? ' selected' : '') + '>' + esc(b.name || b.id) + '</option>'; }).join('') + '</select></label>' +
      '<div class="bar">' + shBtn('Send it', 'p', 'data-sh-give="' + esc(s.id) + '"') + '</div></div><p class="hint">It is saved here as approved. Someone in this sphere gets it when their ship next reads. For anyone else it stays here under their name.</p>');
  }
  function ownTasks(m, s) {
    var list = shTasks(m, s.id), line = function (a) { return shRow(a.status === 'proposed' ? 'w' : 'n', namedText(a.title, index(m.state)), esc(capital(a.status)) + forWhom(a, m.state)); };
    var mine = list.filter(function (a) { return a.payload && a.payload.twin; });
    var theirs = list.filter(function (a) { var w = a.payload && a.payload.assignee && a.payload.assignee.ref; return w && w !== 'person/me' && !(a.payload && a.payload.twin); });
    var rest = list.filter(function (a) { return mine.indexOf(a) < 0 && theirs.indexOf(a) < 0; });
    if (!list.length) return card('Tasks', '<p class="sec">No open task is about anything in ' + esc(s.name || s.id) + '.</p>') + shGive(m, s);
    return '<div class="g2">' + card('For you, from other ships', mine.length ? shRows(mine.map(line)) : '<p class="sec">None.</p>') +
      card('For others, from you', theirs.length ? shRows(theirs.map(line)) : '<p class="sec">None.</p>') + '</div>' + (rest.length ? card('Open here', shRows(rest.map(line))) : '') + shGive(m, s);
  }
  function ownManage(m, s, extra) {
    var id = s.id, ppl = shPeople(m, id), sum = rowsAt(s, 'summary')[0], pol = extra && extra.policy, home = id === 'sphere/home';
    var out = '<div class="g2">' + card('About it', '<div class="form" id="sh-about"><label class="f">Name<input class="i" name="sh-name" maxlength="60" value="' + esc(s.name || id) + '"' + (home ? ' readonly' : '') + '></label>' +
      '<label class="f">What it is for<input class="i" name="sh-summary" maxlength="200" value="' + esc(sum && typeof sum.value === 'string' ? sum.value : '') + '"></label>' +
      '<div class="bar">' + shBtn('Save', 'p', 'data-sh-about="' + esc(id) + '"') + '</div></div>') +
      card('What reaches your phone', shRows([shRow('g', 'A task given to me', 'Always, as a proposal'), shRow('g', 'A drive that is now mine', 'Always')]) +
        (pol ? '<label class="tog"><input type="checkbox" role="switch" data-sh-push="1"' + (obj(pol).peer_push === 'all' ? ' checked' : '') + '><span>Every change someone makes<small>One notification for each batch. Applies to every ship you share with, not only this sphere.</small></span></label>'
          : '<p class="hint">Whether every other change is pushed is one setting for every ship. <a href="#sharing/pushes">Change it</a></p>')) + '</div>';
    out += card('End it', shRows([
      shRow('x', 'Stop sharing with everyone', 'They stop reading at once and keep what they already have. What each of you holds stays.',
        ppl.length ? shBtn('Stop all sharing', 's d', 'data-sh-stop-all="' + esc(id) + '"') : shBtn('Stop all sharing', 's d', 'disabled')),
      home ? '' : shRow('x', 'Delete the sphere', 'Ends every share of it and tells their ships. They keep what they already have. There is no undo.', shBtn('Delete', 's d', 'data-sh-del="' + esc(id) + '"'))].filter(Boolean)));
    return out;
  }

  // a sphere shared with you
  function theirPage(m, s, f, tab, extra) {
    var host = nameOfShip(f.host, m.state), n = (f.pending || []).length;
    var list = THEIR_TABS.filter(function (t) { return t[0] !== 'back' || f.mode === 'edit'; }).map(function (t) { return [t[0], t[1], t[0] === 'matches' ? n : 0]; });
    var cur = list.some(function (t) { return t[0] === tab; }) ? tab : 'now';
    var body = cur === 'matches' ? theirMatches(m, s, f, extra) : cur === 'back' ? theirBack(m, s, f) : cur === 'leave' ? theirLeave(m, s, f) : theirNow(m, s, f, extra);
    return '<div class="sh">' + shHead('Shared with you by ' + host, s.name || s.id, shBtn('Read now', '', 'data-sync="1"')) + shSphereTabs(s.id, list, cur) + '<div id="sh-body">' + body + '</div></div>';
  }
  function shBrought(f) {
    var b = f.brought;
    if (!b || !(b.facts || b.corrections || b.tasks)) return 'Nothing has come in yet.';
    return 'The last read that brought anything, ' + shDate(b.at) + ': ' + shPlural(b.facts || 0, 'fact') + ', ' + shPlural(b.corrections || 0, 'correction') + ', ' + shPlural(b.tasks || 0, 'task') + '.';
  }
  function shFirstRead(f) { return !f.last && !f.error && !(f.pending || []).length; }
  function theirNow(m, s, f, extra) {
    var host = nameOfShip(f.host, m.state), n = (f.pending || []).length, out = '';
    if (shFirstRead(f)) out += card('Accepting, step 2 of 3', acceptStep(2, { host: f.host, sphere: f.sphere, name: s.name, mode: f.mode }, { matched: false, local: f.local }, extra.seconds || 0), { cls: 'acc' });
    if (n) out += card('On hold', '<p>' + esc(n + ' of ' + host + '\'s things') + ' look like yours. Say which are the same, then reading starts again.</p>' +
      '<div class="bar">' + shLink('Answer ' + shPlural(n, 'match', 'matches'), 'p', shHref(f.local, 'matches')) + '</div>', { cls: 'amb' });
    if (f.error) out += card('The last read failed', '<p class="bad">' + esc(f.error) + '</p><p>' + (f.mode === 'edit' ? 'Your changes wait here and cross when it works.' : 'Nothing new comes until it works.') + ' What you already hold stays.</p>' +
      '<div class="bar">' + shBtn('Try now', 's', 'data-sync="1"') + '</div>', { cls: 'amb' });
    var mem = shMembers(m.state, s.id).slice(0, 8);
    out += '<div class="g2">' + card('What is in it', mem.length ? shRows(mem.map(function (b) { return shRow(KIND_ICON[b.kind] || 'thing', '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>', esc(b.kind)); })) : '<p class="sec">Nothing yet.</p>') +
      card('How it stands', shRows([
        shRow('person', esc(host) + ' decides who is in', esc(accessWords(f.mode)) + '.'),
        shRow(f.error ? 'r' : 'g', f.last ? 'Last read ' + shDate(f.last) : 'Not read yet', f.error ? esc(f.error) : 'No errors.'),
        shRow('swap', 'What came in', esc(shBrought(f))),
        shRow('sphere', 'Kept in its own sphere here', esc(host) + ' cannot file into your other spheres.')])) + '</div>';
    return out;
  }
  var KIND_ICON = { person: 'person', place: 'place', situation: 'situation', activity: 'activity', thing: 'thing', org: 'org', note: 'note' };
  function theirMatches(m, s, f, extra) {
    var n = (f.pending || []).length;
    return card('Are these the same?', acceptStep(2, { host: f.host, sphere: f.sphere, name: s.name, mode: f.mode }, { matched: !shFirstRead(f), pending: f.pending || [], key: f.key, local: f.local }, extra.seconds || 0), { icon: 'swap' }) +
      (n ? '<p class="hint">Same: ' + esc(nameOfShip(f.host, m.state)) + '\'s facts land on yours. Different: theirs comes in as a separate thing.</p>' : '');
  }
  function theirBack(m, s, f) {
    var host = nameOfShip(f.host, m.state);
    return card('Goes to ' + host, shRows([shRow('swap', 'What you add to ' + (s.name || s.id) + ' things', 'Facts, corrections and tasks, under your name.')])) +
      card('Stays here', shRows([
        shRow('lock', 'Private and sensitive facts', 'Never sent.'),
        shRow('person', 'Your own facts about you, and about people with a ship', 'Unless you file that person under ' + esc(s.name || s.id) + ' yourself.'),
        shRow('sphere', 'Your other spheres', esc(host) + ' is not told they exist.')]), { icon: 'lock' });
  }
  function theirLeave(m, s, f) {
    var host = nameOfShip(f.host, m.state);
    return card('Leave ' + (s.name || s.id), '<p>' + esc(host) + ' is told, and reading stops both ways. What you hold stays on this ship; nothing more comes or goes.</p><div class="bar">' +
      '<button type="button" class="btn d" data-sphere-leave="1" data-host="' + esc(f.host) + '" data-sphere="' + esc(f.sphere) + '" data-name="' + esc(s.name || s.id) + '">Leave</button></div>');
  }

  // the steps of taking an offer: the offer, the matches, then it has arrived
  function shSteps(n, titles) {
    return '<ol class="sh-steps">' + titles.map(function (t, i) { return '<li' + (i + 1 === n ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '</span> ' + esc(t) + '</li>'; }).join('') + '</ol>';
  }
  // the matches a followed sphere waits on, each with same and different
  function shMatchTable(hostName, f) {
    return shTable(['On ' + hostName, 'Yours', 'Why it asks', ''], (f.pending || []).map(function (p) {
      var k = 'data-pair-key="' + esc(p.key || f.key || '') + '" data-pair-there="' + esc(p.there) + '"';
      return '<tr>' + cell('There', '<b>' + esc(p.there_name || p.there) + '</b>') + cell('Yours', '<a href="#body/' + esc(p.here) + '"><b>' + esc(p.here_name || p.here) + '</b></a>') +
        cell('Why it asks', p.why === 'name' || !p.why ? 'Same kind and name' : esc(p.why)) +
        cell('', shBtn('Same', 's p', k + ' data-pair-same="1"') + ' ' + shBtn('Different', 's', k + ' data-pair-same="0"')) + '</tr>';
    })) + '<p class="hint">Reading waits for these answers.</p>';
  }
  function acceptStep(n, offer, follow, seconds) {
    offer = obj(offer); follow = obj(follow);
    var host = esc(offer.hostName || offer.host || 'the other ship'), name = esc(offer.name || offer.sphere || 'it'), at = 'data-host="' + esc(offer.host || '') + '" data-sphere="' + esc(offer.sphere || '') + '"';
    var out = shSteps(n, ['The offer', 'Matches', 'Arrived']);
    if (n === 1) {
      return out + shRows([
        shRow('person', 'From ' + host, offer.hostName === offer.host ? '' : esc(offer.host || '')),
        offer.mode === 'edit' ? shRow('swap', 'You could read it and add to it', 'What you add there goes back to ' + host + '.') : shRow('person', 'You could read it', 'Nothing of yours goes back.'),
        offer.followed ? shRow('swap', 'You follow it already', 'This is a change of access. ' + (offer.currentName ? 'The sphere ' + esc(offer.currentName) + ' stays as it is and gets nothing more. ' : '') + 'The new access starts when you accept.') : '',
        shRow('sphere', 'It lands on a new sphere of yours', 'None of your own spheres is touched.'),
        shRow('lock', 'Your private and sensitive facts stay here', 'Always, whatever the access.')].filter(Boolean)) +
        '<div class="bar">' + shBtn('Accept', 'p', 'data-accept-sphere="1" ' + at) + shBtn('Decline', '', 'data-decline-sphere="1" ' + at) + '</div>' +
        '<p class="hint">You see what is inside only after you accept. You can leave at any time.</p>';
    }
    if (n === 2) {
      if (follow.matched === false) return out + waitLine('Reading the first page of ' + (offer.name || 'the sphere'), seconds) +
        '<p class="hint">The first read can take a while. You can leave this page and come back; reading goes on without it.</p>';
      var pend = follow.pending || [];
      if (!pend.length) return out + '<p>No matches to answer. Reading goes on.</p>';
      return out + shMatchTable(offer.hostName || offer.host || 'their ship', Object.assign({ key: follow.key }, follow, { pending: pend }));
    }
    var b = follow.brought;
    return out + shRows([shRow('sphere', b && (b.facts || b.corrections || b.tasks) ? shPlural(b.facts || 0, 'fact') + ', ' + shPlural(b.corrections || 0, 'correction') + ', ' + shPlural(b.tasks || 0, 'task') : 'Nothing has come in yet', 'Now yours to use. More comes as ' + host + ' files it.')]) +
      (follow.local ? '<div class="bar">' + shLink('Open it', 'p', shHref(follow.local, 'now')) + '</div>' : '');
  }

  // a list of kept-private rows, each with a way to share it again
  function privateList(rows, state) {
    rows = Array.isArray(rows) ? rows : [];
    if (!rows.length) return '<p class="sec">No fact is kept to yourself.</p>';
    return shRows(rows.map(function (r) {
      return shRow('lock', attrWord(r.attr) + ': ' + namedValue(r.value, index(state)), 'On ' + bodyLink(r.subject, state),
        shBtn('Share it', 's q', 'data-private="' + esc(r.id) + '" data-keep="0"'));
    }));
  }
  // an observe is answered 200 with an error on each row it refused: throw the first, so what follows does not run
  function allTaken(res) {
    var bad = ((res && res.bodies) || []).concat((res && res.observations) || []).filter(function (r) { return r && (r.error || r.ok === false); })[0];
    if (bad) throw new Error('the ship refused it: ' + (bad.error || 'no reason given'));
    return res;
  }
  Object.assign(render, { allTaken: allTaken });
  // ---- sharing: giving a sphere, in three steps ----
  function canGiveSphere(person) { return !!(person && person.ship); }
  var SHARE_TITLES = ['Who and how', 'Check what they will see', 'Sent'];
  function shareStep(n, form, preview, result, state) {
    form = form || {};
    var sn = form.sphereName || form.sphere || 'the sphere', who = form.who || form.ship || 'them';
    var out = '<div class="sh">' + shHead('Step ' + n + ' of 3', SHARE_TITLES[n - 1]) + shSteps(n, SHARE_TITLES);
    if (n === 1) {
      var m = shModel(state, null), people = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.id !== 'person/me'; });
      people.sort(function (a, b) { return (b.ship ? 1 : 0) - (a.ship ? 1 : 0) || String(a.name || a.id).localeCompare(String(b.name || b.id)); });
      var shown = people.map(function (p) { return Object.assign({}, p, { name: (p.name || p.id) + (p.ship ? '' : ' (no ship)') }); });
      var choice = function (v, title, sub) {
        return '<label class="choice"><input type="radio" name="mode" value="' + v + '"' + ((form.mode === 'edit') === (v === 'edit') ? ' checked' : '') + '><span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span></label>';
      };
      out += card('Who and how', '<div class="form" id="share-sphere-form"><div class="f2">' +
        '<label class="f">Sphere<select class="i" name="sphere"><option value="">Choose a sphere</option>' + m.own.map(function (s) {
          return '<option value="' + esc(s.id) + '"' + (s.id === form.sphere ? ' selected' : '') + '>' + esc(s.name || s.id) + (s.id === 'sphere/home' ? ' (everything filed nowhere else)' : '') + '</option>';
        }).join('') + '</select></label>' +
        '<label class="f">With ' + personPicker('ship', shown, { current: form.personId, placeholder: 'Type a name, nickname or ship' }) + '<small>Only people with a ship can be given a sphere.</small></label></div>' +
        '<div>' + choice('read', 'Reads only', 'They see it. Nothing of theirs comes here.') + choice('edit', 'Reads and adds', 'Their facts, corrections and tasks come here too, each under their name.') + '</div>' +
        (form.person && !canGiveSphere(form.person) ? '<p class="bad">' + esc(form.person.name || 'That person') + ' has no ship, so a sphere cannot be given. You can still send one situation by mail or Telegram from its page. <a href="#world">Open World</a>.</p>'
          : '<p class="hint">Someone without a ship cannot be given a sphere. You can still send one situation by mail or Telegram from its page.</p>') +
        '<div class="bar">' + shBtn('Check what they will see', 'p', 'data-sh-check="1"') + '</div></div>');
    } else if (n === 2) {
      out += '<p class="sec">' + (form.who ? esc(form.who) + ' on ' : '') + '<code>' + esc(form.ship || '') + '</code> may read it' + (form.mode === 'edit' ? ' and add to it' : '') + '.</p>';
      var pv = preview, held = pv && pv.held || {};
      if (!pv) out += card('What ' + who + ' will see', '<div data-poll="0">' + waitLine('Counting what would cross', form.seconds || 0) + '</div><p class="hint">You can offer it without waiting for the count.</p>');
      else if (pv.error) out += card('What ' + who + ' will see', '<p class="bad">The ship could not count it: ' + esc(pv.error) + '. You can still offer it.</p>');
      else {
        var nothing = !pv.facts && !pv.tasks;
        out += '<div class="g2">' + card('What ' + who + ' will see', '<div class="g3">' + [[pv.members, 'Things'], [pv.facts, 'Facts'], [pv.tasks, 'Open tasks']].map(function (x) {
          return '<div class="tile"><span class="n">' + esc(String(x[0] || 0)) + '</span><span class="sec">' + esc(x[1]) + '</span></div>';
        }).join('') + '</div>' + (nothing ? '<p><b>Nothing will cross yet.</b> You can still share it, and what is filed here later crosses then.</p>' : '') +
          (pv.names_only ? '<p class="hint">' + shPlural(pv.names_only, 'more thing') + (pv.names_only === 1 ? ' crosses' : ' cross') + ' as a name only.</p>' : '') +
          '<p class="hint">Older values that are not retracted cross too.</p>', { icon: 'share' }) +
          card('Stays here', shRows([
            shRow('lock', (held.private || 0) + ' private', 'Facts you kept private.'),
            shRow('lock', (held.sensitive || 0) + ' sensitive', 'Set in Settings.'),
            shRow('person', (held.ship || 0) + ' from other ships', 'Facts a ship told you.'),
            shRow('sphere', 'Your other spheres', esc(who) + ' is not told they exist.')]), { icon: 'lock' }) + '</div>';
      }
      out += '<div class="bar">' + shBtn('Offer ' + sn + ' to ' + who, 'p', 'data-sh-send="1"') + shBtn('Back', '', 'data-sh-back="1"') + '</div>';
    } else if (!result) {
      out += card('Offering ' + sn + ' to ' + who, '<div data-poll="0">' + waitLine('Sending the offer', form.seconds || 0) + '</div>');
    } else if (result.error) {
      out += card('The offer was not sent', '<p class="bad">' + esc(result.error) + '</p><div class="bar">' + shBtn('Try again', 'p', 'data-sh-send="1"') + shBtn('Back', '', 'data-sh-back="1"') + '</div>');
    } else {
      out += card('Offered to ' + who, shRows([
        shRow('g', 'Sent', 'The share is saved here.'),
        result.notified ? shRow('g', 'Arrived on their ship', result.refused ? '' : 'It waits there for ' + esc(who) + '.') : shRow('w', 'Their ship did not answer', 'It is offered again when their ship is back. An older orrery never answers.'),
        result.refused ? shRow('r', 'Their ship refused the offer', esc(result.refused) + '. Offer it again from the sphere\'s page once that is settled.') : shRow('n', 'Waiting for them to accept', 'You see what they did on the sphere\'s page. A read-only ship may not say.')]) +
        '<div class="bar">' + shLink('Open ' + sn, 'p', shHref(form.sphere || '', 'people')) + shBtn('Take the offer back', 'd', 'data-unshare-sphere="' + esc(form.sphere || '') + '" data-ship="' + esc(form.ship || '') + '"') + shLink('All spheres', '', '#sharing/spheres') + '</div>');
    }
    return out + '</div>';
  }
  Object.assign(render, { shareStep: shareStep, canGiveSphere: canGiveSphere, sharingTab: sharingTab });

  // ---- sharing: the other tabs ----
  function shTop(title, right) { return '<div class="bar"><h1>' + esc(title) + '</h1><span class="grow"></span>' + (right || '') + '</div>'; }
  function singleTab(state, shares) {
    var m = shModel(state, shares), sh = m.shares, out = '<div class="sh">' + shTop('Single shares') + shShareErr(m);
    out += '<p class="sec">A single thing or situation shared on its own, apart from a sphere. Share one from its page.</p>';
    var bodyOffers = Object.keys(obj(sh.offers)).map(function (k) { return obj(sh.offers[k]); });
    if (bodyOffers.length) out += card('Offered to you', shRows(bodyOffers.map(function (o) {
      var at = 'data-host="' + esc(o.host) + '" data-id="' + esc(o.id) + '"';
      return shRow('a', esc(o.name || o.id), 'From ' + esc(nameOfShip(o.host, state)) + ', ' + accessWords(o.mode) + '.', shBtn('Accept', 's p', 'data-accept-body="1" ' + at) + shBtn('Decline', 's', 'data-decline-body="1" ' + at));
    })), { cls: 'acc' });
    var viaSit = function (id, ship) { return Object.keys(obj(obj(sh.situation_shares)[id])).some(function (p) { return obj(sh.situation_shares[id][p]).ship === ship; }); };
    var mine = [];
    Object.keys(obj(sh.shares)).forEach(function (id) {
      Object.keys(obj(sh.shares[id])).forEach(function (ship) {
        var a = obj(m.answers[id + '|' + ship]);
        mine.push(shRow(a.taken === false ? 'r' : 'g', bodyLink(id, state), esc(nameOfShip(ship, state)) + ': ' + esc(accessWords(sh.shares[id][ship])) + '.' + (a.taken === false ? ' Their ship refused the offer: ' + esc(a.why || 'no reason given') + '.' : ''),
          viaSit(id, ship) ? '<span class="muted">Through the situation. Remove them on its page.</span>' : shBtn('Stop', 's d', 'data-unshare-body="' + esc(id) + '" data-ship="' + esc(ship) + '"')));
      });
    });
    out += card('You share', mine.length ? shRows(mine) : '<p class="sec">Nothing is shared alone.</p>', { icon: 'share' });
    var acc = Object.keys(obj(sh.accepted)).map(function (k) { return obj(sh.accepted[k]); });
    out += card('Shared with you', acc.length ? shRows(acc.map(function (r) {
      return shRow(r.error ? 'r' : 'g', bodyLink(r.target || r.id, state), 'From ' + esc(nameOfShip(r.host, state)) + ', ' + accessWords(r.mode) + '. ' + (r.last ? 'Last read ' + shDate(r.last) + '.' : 'Not read yet.') + (r.error ? ' <span class="bad">' + esc(r.error) + '</span>' : ''),
        shBtn('Leave', 's d', 'data-leave-body="1" data-host="' + esc(r.host) + '" data-id="' + esc(r.id) + '"'));
    })) : '<p class="sec">Nothing.</p>');
    var sits = Object.keys(obj(sh.situation_shares));
    out += card('Situations shared alone', sits.length ? shRows(sits.map(function (sid) {
      var who = obj(sh.situation_shares[sid]);
      return shRow('situation', bodyLink(sid, state), Object.keys(who).map(function (p) {
        var e = obj(who[p]);
        return bodyLink(p, state) + ' <span class="muted">' + (e.ship ? 'on their orrery' : e.via === 'mail' ? 'by mail' : e.via === 'telegram' ? 'by Telegram' : e.via ? 'by ' + esc(e.via) : esc(e.note || 'not reached')) + '</span>';
      }).join('; ') + '. It ends a day after the situation does.');
    })) : '<p class="sec">None. Share a situation from its page.</p>');
    return out + '</div>';
  }
  function matchesTab(state, shares) {
    var m = shModel(state, shares), out = '<div class="sh">' + shTop('Matches') + shShareErr(m);
    var held = m.peers.filter(function (f) { return (f.pending || []).length; });
    out += '<p class="sec">A sphere shared with you waits for these before it comes in: the same name, here and there. Say whether each is the same.</p>';
    if (!held.length) return out + card('Nothing to match', '<p>No matches to answer. Everything shared with you is reading.</p>') + '</div>';
    return out + held.map(function (f) {
      return card(shNameOf(m, f.local) + ' from ' + nameOfShip(f.host, state), shMatchTable(nameOfShip(f.host, state), f), { icon: 'swap', cls: 'amb', right: shLink('Open', 's', shHref(f.local, 'matches')) });
    }).join('') + '</div>';
  }
  function pushesTab(policy) {
    var all = obj(policy).peer_push === 'all';
    return '<div class="sh">' + shTop('Pushes') + card('What reaches your phone', '<p class="sec">Everything shared replicates. This is only what is pushed.</p>' +
      '<label class="choice"><input type="radio" name="peer_push" value="asks"' + (all ? '' : ' checked') + '><span><b>Only what asks something of me</b><small>A task for me, a leg that is now mine.</small></span></label>' +
      '<label class="choice"><input type="radio" name="peer_push" value="all"' + (all ? ' checked' : '') + '><span><b>Every change</b><small>One push for each batch. It applies to every ship you share with.</small></span></label>' +
      '<div class="bar uncover">' + shBtn('Save', 'p', 'data-save-peer-push="1"') + '</div>', { icon: 'spark' }) + '</div>';
  }
  function privateTab(state, priv) {
    var rows = obj(priv).rows || [], n = (obj(priv).ids || []).length;
    return '<div class="sh">' + shTop('Private facts') + card('Kept to yourself', '<p class="sec">' + (n ? shPlural(n, 'fact is', 'facts are') + ' kept to yourself and never ' + (n === 1 ? 'enters' : 'enter') + ' a sphere\'s feed. ' : '') +
      'Keep one from its own page, or from What stays here on a sphere.</p>' + privateList(rows, state) +
      (n > rows.length ? '<p class="hint">' + shPlural(n - rows.length, 'more row', 'more rows') + ' no longer exist.</p>' : ''), { icon: 'lock' }) + '</div>';
  }
  // one tab of the Sharing area, from the answers it loaded
  function sharingTab(tab, data) {
    data = data || {};
    if (tab === 'single') return singleTab(data.state, data.shares);
    if (tab === 'matches') return matchesTab(data.state, data.shares);
    if (tab === 'location') return '<div class="sh">' + shTop('Location') + locationCard(data.loc) + '</div>';
    if (tab === 'ships') return '<div class="sh">' + shTop('Co-owner ships') + '<div class="g2">' + ownersCard(data.owners, data.state) +
      card('What a co-owner ship may do', '<p class="sec">It sees and changes everything you can here, and its work is signed with its name. It cannot add ships, mint keys, export or restore.</p>') + '</div></div>';
    if (tab === 'keys') return '<div class="sh">' + shTop('Keys') + keys(data.clients || [], data.schema || {}, data.minted || null, data.owners) + '</div>';
    if (tab === 'pushes') return pushesTab(data.policy);
    if (tab === 'private') return privateTab(data.state, data.priv);
    return sphereList(data.state, data.shares, data.now);
  }

  Object.assign(render, { dayClock: dayClock, shCame: shCame, shGoneWords: shGoneWords, sameDay: sameDay, clock: clock, accessWords: accessWords, offerWords: offerWords, whyThere: whyThere, sphereList: sphereList, peopleTable: peopleTable, spherePage: spherePage, acceptStep: acceptStep, shTheirsLine: shTheirsLine, shOthersLine: shOthersLine, privateList: privateList, shTargets: shTargets, shMovePlan: shMovePlan, shAddRows: shAddRows, shSortStep: shSortStep, shFindRows: shFindRows });

  // ---- area: world ----
  // small pieces World, Capture and Journal share. Named wc* so no other
  // area's helpers meet them.
  function wcPill(t, tone) { return '<span class="pill' + (tone ? ' ' + tone : '') + '">' + esc(t) + '</span>'; }
  function wcBtn(t, attrs, cls) { return '<button type="button" class="btn' + (cls ? ' ' + cls : '') + '"' + (attrs ? ' ' + attrs : '') + '>' + esc(t) + '</button>'; }
  // a row: a dot (a g w r) or an icon ("i:place"), a name and a line in html, the end in html
  function wcRow(dot, name, sub, end, href) {
    var lead = dot.indexOf('i:') === 0 ? '<span class="mut">' + icon(dot.slice(2)) + '</span>' : '<span class="dot ' + esc(dot) + '"></span>';
    return '<' + (href ? 'a class="row" href="' + esc(href) + '"' : 'div class="row"') + '>' + lead + '<span class="m"><b>' + name + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + '</span>' +
      (end ? '<span class="e">' + end + '</span>' : '') + '</' + (href ? 'a' : 'div') + '>';
  }
  function wcRows(list, none) { return list.length ? '<div class="rows">' + list.join('') + '</div>' : '<p class="muted">' + esc(none) + '</p>'; }
  function wcName(st, id) { var b = index(st || {})[id]; return b && b.name ? b.name : id; }
  function wcIso(now) { return typeof now === 'number' ? new Date(now).toISOString() : (now || new Date().toISOString()); }
  // a field: its words, then the control, in the page's form look
  function wcField(label, ctl, hint) { return '<label class="f">' + esc(label) + ctl + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</label>'; }
  function wcInput(name, type, val, ph, attrs) {
    return '<input class="i" name="' + esc(name) + '" type="' + (type || 'text') + '"' + (val ? ' value="' + esc(val) + '"' : '') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (attrs ? ' ' + attrs : '') + '>';
  }
  function wcSelect(name, opts, cur, attrs) {
    return '<select class="i" name="' + esc(name) + '"' + (attrs ? ' ' + attrs : '') + '>' + opts.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('') + '</select>';
  }
  // the bodies as a datalist, value the id and label the name, so a field can take either
  function wcDatalist(id, st) {
    return '<datalist id="' + esc(id) + '">' + ((st && st.bodies) || []).filter(function (b) { return b.kind !== 'sphere'; }).slice(0, 2000).map(function (b) {
      return '<option value="' + esc(b.id) + '" label="' + esc(b.name || b.id) + '"></option>';
    }).join('') + '</datalist>';
  }

  var WVIEW = dict({ situations: 'wsituations', everything: 'weverything', watches: 'wwatches', map: 'wmap', graph: 'wgraph', facts: 'wfacts', look: 'wlook', tidy: 'wtidy' });
  var WLABEL = [['situations', 'Situations'], ['everything', 'People and things'], ['watches', 'Watches'], ['map', 'Map'], ['graph', 'Graph'], ['facts', 'Facts'], ['look', 'Needs a look'], ['tidy', 'Tidy']];
  // the tabs that read the state, and so can be looked at as of an earlier time
  var WASOF = dict({ situations: 1, everything: 1, graph: 1 });
  // the tabs that can be narrowed to one sphere, in the page
  var WSPHERE = dict({ situations: 1, everything: 1, map: 1, graph: 1, facts: 1 });
  // the tab a route draws: the screen and the tab shown are one
  function worldTabFor(r) { var t = r && r.tab; return t && WVIEW[t] ? t : 'everything'; }
  FIRST_TAB.world = 'situations';
  SCREEN.world = function (tab) { return WVIEW[tab] || 'weverything'; };
  TABS.world = function (state) {
    var open = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'situation' && !PAST[phase(b)]; }).length;
    return WLABEL.map(function (t) { return [t[0], t[1], t[0] === 'situations' ? open : 0]; });
  };
  NEEDS.wsituations = function () { return ['/state']; };
  NEEDS.weverything = function () { return ['/state']; };
  NEEDS.wwatches = function () { return ['/watches', '/state']; };
  NEEDS.wgraph = function () { return ['/state']; };
  NEEDS.wmap = function () { return ['/map', '/state']; };
  NEEDS.wfacts = function () { return ['/state']; };
  NEEDS.wlook = function () { return ['/state', '/actions?status=all', '/explore']; };
  NEEDS.wtidy = function () { return ['/state']; };
  NEEDS.bodies = function () { return ['/state']; };
  NEEDS.body = function (id) { return ['/body/' + seg(id), '/state']; };

  // the state with only the bodies of one sphere in it
  function sphereOnly(st, sphere) {
    var byId = index(st || {});
    return Object.assign({}, st, { bodies: ((st && st.bodies) || []).filter(function (b) { return inSphere(b, sphere, byId); }) });
  }
  function worldHead(asOf) {
    return '<div class="bar"><h1>World</h1><span class="grow"></span>' +
      (asOf ? '' : wcBtn('Record a fact', 'data-new-fact="1"') + wcBtn('New', 'data-new-body="1"', 'p')) + '</div>';
  }
  // the ship lists every body at any time, so one with no facts by then was not known yet
  function knownThen(st) {
    return Object.assign({}, st, { bodies: ((st && st.bodies) || []).filter(function (b) { return Object.keys(b.attrs || {}).some(function (k) { return attrRows(b, k).length; }); }) });
  }
  // the spheres to choose from: Home, then each the ship has
  function sphereOptions(st, cur) {
    var list = [['sphere/home', 'Home']].concat(((st && st.bodies) || []).filter(function (b) { return b.kind === 'sphere' && b.id !== 'sphere/home'; }).map(function (b) { return [b.id, b.name || b.id]; }));
    return '<select class="i" data-world-sphere="1" aria-label="Sphere"><option value="">All spheres</option>' + list.map(function (x) {
      return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('') + '</select>';
  }
  // look back: a date and time and a button, since each position costs the ship a full read;
  // the sphere choice sits beside it and narrows what is drawn, in the page
  function asOfBar(asOf, tab, st, sphere) {
    var back = WASOF[tab] ? '<b class="sm">As of</b>' +
      '<input class="i" type="datetime-local" data-asof="1" aria-label="Show the world as of" value="' + esc(asOf || '') + '">' +
      wcBtn('Look back', 'data-asof-go="1"', 's') + (asOf ? wcBtn('Back to now', 'data-asof-now="1"', 's') : '') : '';
    return '<section class="card asof"><div class="bar">' + (back || '<b class="sm">Sphere</b>') + '<span class="grow"></span>' + (WSPHERE[tab] ? sphereOptions(st, sphere) : '') + '</div>' +
      (asOf && back ? '<p class="hint">Showing the world as of ' + esc(asOf.replace('T', ' ')) + '. Things with no facts by then are left out. Nothing can be changed while you look back.</p>' : '') + '</section>';
  }

  // open one that was closed again, or say how one ended
  function endBtns(b, out) {
    var p = phase(b);
    return (p === 'closed' || p === 'cancelled' ? wcBtn('Reopen', 'data-reopen="' + esc(b.id) + '"', 's') : '') +
      (out ? '' : wcBtn('Say how it ended', 'data-outcome="' + esc(b.id) + '" data-name="' + esc(b.name || b.id) + '"', 's'));
  }
  function worldSituations(st, iso, looking, sphere) {
    var byId = index(st), mine = [], theirs = [], coming = [], over = [], month = new Date(Date.parse(iso) - 30 * 86400000).toISOString();
    (st.bodies || []).forEach(function (b) {
      if (b.kind !== 'situation' || !inSphere(b, sphere, byId)) return;
      var ph = phase(b, iso);
      if (PAST[ph]) { var end = timeOf(b, 'ended') || timeOf(b, 'ends') || (rowsAt(b, 'status')[0] || {}).at || ''; if (!end || end >= month) over.push([b, end]); return; }
      if (rowsAt(b, 'waiting-on').length && !waitsOnMe(b, st.me)) theirs.push(b); else if (ph === 'upcoming') coming.push(b); else mine.push(b);
    });
    var startOf = function (b) { return timeOf(b, 'started') || timeOf(b, 'starts'); };
    var byTime = function (a, b) { var x = startOf(a), y = startOf(b); if (x !== y) return !x ? 1 : !y ? -1 : x < y ? -1 : 1; return String(a.name || a.id).localeCompare(String(b.name || b.id)); };
    var texts = function (b, attr) { return rowsAt(b, attr).map(function (r) { return plain(r.value, byId); }).filter(Boolean).join(', '); };
    function line(b, tone) {
      var needs = texts(b, 'needs'), wait = waitsOnMe(b, st.me) ? '' : texts(b, 'waiting-on'), start = startOf(b), ph = phase(b, iso);
      var sub = [needs ? esc(needsLine(clip(needs, 80))) : '', wait ? 'Waiting on ' + esc(clip(wait, 60)) : '', start ? fmtTime(start) : ''].filter(Boolean).join('. ');
      return wcRow(tone, esc(b.name || b.id), sub, wcPill(capital(ph)), '#body/' + b.id);
    }
    function col(title, tone, list) { return card(title, wcRows(list.sort(byTime).slice(0, 12).map(function (b) { return line(b, tone); }), 'None.') + (list.length > 12 ? '<p class="muted">and ' + (list.length - 12) + ' more</p>' : '')); }
    if (!mine.length && !theirs.length && !coming.length && !over.length) return card('Situations', '<div class="empty">' + icon('situation') + '<p>Nothing is open. A situation appears here when something names a plan with a start, a need or a wait.</p></div>');
    over.sort(function (a, b) { return a[1] < b[1] ? 1 : -1; });
    return '<div class="g3">' + col('Your move', 'w', mine) + col('Waiting on someone', 'a', theirs) + col('Coming up', 'g', coming) + '</div>' +
      (over.length ? card('Over', wcRows(over.slice(0, 10).map(function (x) {
        var out = texts(x[0], 'outcome');
        return wcRow(timeOf(x[0], 'status') === 'closed' ? 'g' : '', '<a href="#body/' + esc(x[0].id) + '">' + esc(x[0].name || x[0].id) + '</a>', (x[1] ? fmtTime(x[1]) + '. ' : '') + (out ? 'Outcome: ' + esc(clip(out, 100)) : 'No outcome known.'), looking ? '' : endBtns(x[0], out));
      }), 'None.'), { right: wcPill(over.length + ' in 30 days') }) : '');
  }

  var WATCH_KINDS = [['flight', 'Flight'], ['commitment', 'Commitment'], ['renewal', 'Renewal'], ['url', 'A number at a url'], ['page', 'A web page']];
  function watchLine(w, st) {
    var kind = w.type || w.kind || 'flight', last = w.last && typeof w.last === 'object' ? w.last : {};
    var title = w.label || w.flight || w.url || w.subject || w.id, sub = '';
    if (kind === 'flight') sub = [w.flight, w.date, w.from ? 'from ' + w.from : '', last.status, last.dep_gate ? 'gate ' + last.dep_gate : ''].filter(Boolean).join(' \u00b7 ');
    else if (kind === 'page') sub = [w.url, w.look ? 'looking for "' + w.look + '"' : '', w.found ? 'found' : ''].filter(Boolean).join(' \u00b7 ');
    else if (kind === 'url') sub = [w.url, w.json_path, w.interval_hours ? 'every ' + w.interval_hours + ' h' : '', w.last_val ? 'now ' + w.last_val : ''].filter(Boolean).join(' \u00b7 ');
    else if (kind === 'commitment') sub = [w.from ? 'from ' + w.from : '', w.by ? 'by ' + String(w.by).slice(0, 10) : '', w.subject ? wcName(st, w.subject) : '', w.triggered_at ? 'triggered' : ''].filter(Boolean).join(' \u00b7 ');
    else if (kind === 'renewal') sub = [w.renews_on ? 'renews ' + w.renews_on : '', w.lead_days ? 'tells you ' + w.lead_days + ' days before' : '', w.subject ? wcName(st, w.subject) : ''].filter(Boolean).join(' \u00b7 ');
    // the ship's own words for a watch that is doing its job; any other note is a look that failed
    var bad = w.note && !/^(changed|unchanged|not due yet|waiting|update received|already triggered|renewal window reached|overdue: follow-up proposed)$/.test(w.note);
    if (w.note && !/^(changed|unchanged)$/.test(w.note)) sub += (sub ? '. ' : '') + w.note;
    return wcRow(bad ? 'r' : w.done ? '' : 'g', esc(title), esc(clip(sub, 220)), wcPill(({ flight: 'Flight', commitment: 'Commitment', renewal: 'Renewal', url: 'A number', page: 'A page' })[kind] || capital(kind)) + (w.done ? wcPill('Done') : '') + wcBtn('Stop', 'data-watch-drop="' + esc(w.id) + '"', 's d'), '');
  }
  function worldWatches(wj, st) {
    wj = wj || {};
    var list = Array.isArray(wj.watches) ? wj.watches : [], fa = wj.flight_api || {};
    var forms = {
      flight: wcField('Flight number', wcInput('flight', 'text', '', 'UA 1482')) + '<div class="f2">' + wcField('Date', wcInput('date', 'date')) + wcField('From airport', wcInput('from', 'text', '', 'optional, such as JAX')) + '</div>',
      commitment: wcField('About', wcInput('subject', 'text', '', 'person/sam', 'list="w-subjects"')) + '<div class="f2">' + wcField('From whom', wcInput('from', 'text', '', 'a name')) + wcField('By when', wcInput('by', 'datetime-local')) + '</div>',
      renewal: wcField('About', wcInput('subject', 'text', '', 'thing/van', 'list="w-subjects"')) + '<div class="f2">' + wcField('Renews on', wcInput('renews_on', 'date')) + wcField('Say so this many days ahead', wcInput('lead_days', 'number', '14')) + '</div>',
      url: wcField('Web address', wcInput('url', 'url', '', 'https://')) + '<div class="f2">' + wcField('Path to the number', wcInput('json_path', 'text', '', '$.price')) + wcField('Look every, hours', wcInput('interval_hours', 'number', '6')) + '</div>',
      page: wcField('Web address', wcInput('url', 'url', '', 'https://')) + wcField('Tell me when this appears', wcInput('look', 'text', '', 'a phrase')),
    };
    return '<div class="cols"><div class="col">' + card('Watching for you', wcRows(list.map(function (w) { return watchLine(w, st); }), 'Nothing is being watched. Add a flight, a page or a renewal beside this.'), { icon: 'eye' }) + '</div>' +
      '<div class="col">' + card('Watch something new', '<div class="form" id="watch-new">' +
        wcField('What kind', wcSelect('kind', WATCH_KINDS, 'flight', 'data-watch-kind="1"')) + wcField('A name for it', wcInput('label', 'text', '', 'Flight to Denver')) +
        WATCH_KINDS.map(function (k, i) { return '<div class="form" data-watch-for="' + k[0] + '"' + (i ? ' hidden' : '') + '>' + forms[k[0]] + '</div>'; }).join('') + wcDatalist('w-subjects', st) +
        wcBtn('Start watching', 'data-watch-add="1"', 'p') + '<p class="hint">A flight needs the flight service below. A url watch asks for the path to a number and how often to look. A web page tells you the first time a phrase appears on it.</p></div>') +
      card('Flight service', '<div class="form" id="flight-api">' + wcField('Address', wcInput('fa-url', 'url', fa.url || '', 'https://prod.api.market/api/v1/aedbx/aerodatabox')) +
        wcField('Key', wcInput('fa-key', 'password', '', fa.key_set ? 'set; leave blank to keep it' : 'not set', 'autocomplete="off"')) +
        '<p class="hint">' + (fa.key_set ? 'A key is set. It is never shown here.' : 'No key is set.') + ' Changing the address clears the key unless you type it again.</p>' + wcBtn('Save', 'data-flight-save="1"', 'p') + '</div>') + '</div></div>';
  }

  // the map, scaled to its points with the longitude shrunk by the cosine
  // of the middle latitude. Plain svg: no tile server learns where you look.
  function mapSvg(geo) {
    var fs = geo && Array.isArray(geo.features) ? geo.features : [], items = [], pts = [];
    var ll = function (c) { return Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number' && isFinite(c[0]) && isFinite(c[1]) ? [c[0], c[1]] : null; };
    fs.forEach(function (f) {
      var g = (f && f.geometry) || {}, p = (f && f.properties) || {};
      if (g.type === 'Point') { var c = ll(g.coordinates); if (c) { items.push({ t: 'pt', c: c, p: p }); pts.push(c); } }
      else if (g.type === 'Polygon' && g.coordinates && Array.isArray(g.coordinates[0])) {
        var ring = g.coordinates[0].map(ll).filter(Boolean);
        if (ring.length > 2) { items.push({ t: 'area', ring: ring, p: p }); pts = pts.concat(ring); }
      }
    });
    if (!items.length) return '<p class="muted">No places with a known point yet.</p>';
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (c) { minX = Math.min(minX, c[0]); maxX = Math.max(maxX, c[0]); minY = Math.min(minY, c[1]); maxY = Math.max(maxY, c[1]); });
    var W = 900, H = 400, pad = 60, k = Math.cos(((minY + maxY) / 2) * Math.PI / 180), spanX = (maxX - minX) * k, spanY = maxY - minY;
    var scale = spanX > 0 || spanY > 0 ? Math.min(spanX > 0 ? (W - 2 * pad) / spanX : Infinity, spanY > 0 ? (H - 2 * pad) / spanY : Infinity) : 1;
    var ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
    var xy = function (c) { return [Math.round((ox + (c[0] - minX) * k * scale) * 10) / 10, Math.round((oy + (maxY - c[1]) * scale) * 10) / 10]; };
    var out = '<div class="canvas"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Places and open situations">';
    items.filter(function (i) { return i.t === 'area'; }).forEach(function (i) {
      out += '<path class="mk-area" d="' + i.ring.map(function (c, j) { var q = xy(c); return (j ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('') + 'Z"><title>' + esc(i.p.name || '') + '</title></path>';
    });
    // a name runs toward the middle on its marker's own line, else on the
    // nearest free line on either side. It must be clear of every marker and
    // name at both text sizes the stylesheet uses. One with no free line is
    // left off: its marker says it on hover, and the list under the map has it
    var dots = items.filter(function (i) { return i.t === 'pt'; }), taken = [];
    var marks = dots.map(function (i) { return xy(i.c); });
    var FONTS = [12, 26], hit = function (p, q) { return p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]; };
    dots.forEach(function (i, m) {
      var q = marks[m], name = clip(i.p.name || '', 28), at = null, first = q[0] > W / 2;
      [0, 1, -1, 2, -2, 3, -3].some(function (n) {
        return [first, !first].some(function (end) {
          var boxes = FONTS.map(function (f) {
            var w = name.length * f * .58, x = end ? q[0] - 16 - w : q[0] + 16, y = q[1] + 4 + n * 1.2 * f;
            return [x, y - f * .85, x + w, y + f * .25];
          });
          var free = boxes.every(function (b, f) {
            return b[0] >= 2 && b[2] <= W - 2 && b[1] >= 2 && b[3] <= H - 2 && !taken.some(function (t) { return hit(b, t[f]); }) &&
              !marks.some(function (k, o) { return o !== m && hit(b, [k[0] - 10, k[1] - 10, k[0] + 10, k[1] + 10]); });
          });
          if (free) { at = { n: n, end: end }; taken.push(boxes); }
          return free;
        });
      });
      out += '<g><title>' + esc(i.p.name || '') + '</title>' + (i.p.kind === 'situation'
        ? '<path class="mk-sit" d="M' + q[0] + ' ' + (q[1] - 9) + 'l9 9-9 9-9-9z"/>'
        : '<circle class="mk-place" cx="' + q[0] + '" cy="' + q[1] + '" r="6"/>') + (!at ? '' : '<text x="' + (q[0] + (at.end ? -16 : 16)) + '" y="' + (q[1] + 4) + '" dy="' + (at.n * 1.2).toFixed(1) + 'em"' + (at.end ? ' text-anchor="end"' : '') + '>' + esc(name) + '</text>') + '</g>';
    });
    return out + '</svg></div>';
  }
  function worldMap(geo, st, kind, sphere) {
    var byId = index(st || {}), fs = geo && Array.isArray(geo.features) ? geo.features : [];
    var mine = function (f) { var id = f && f.properties && f.properties.orrery; return !sphere || !!(id && byId[id] && inSphere(byId[id], sphere, byId)); };
    var inKind = function (f) { return !kind || kind === 'all' || (f && f.properties && f.properties.kind === kind); };
    var keep = { type: 'FeatureCollection', features: fs.filter(function (f) { return mine(f) && inKind(f); }) };
    var chips = [['all', 'Everything'], ['situation', 'Situations'], ['place', 'Places'], ['area', 'Areas']].map(function (c) {
      return '<button type="button" class="chip" data-map-kind="' + c[0] + '" aria-pressed="' + ((kind || 'all') === c[0]) + '">' + c[1] + '</button>';
    }).join('');
    var shown = keep.features, on = Object.create(null);
    fs.forEach(function (f) { if (f && f.properties && f.properties.orrery) on[f.properties.orrery] = true; });
    var list = shown.filter(function (f) { return f && f.geometry && f.geometry.type === 'Point'; }).map(function (f) {
      var p = f.properties || {};
      return wcRow(p.kind === 'situation' ? 'i:situation' : 'i:place', esc(p.name || p.orrery || ''), [esc(p.kind || ''), p.time ? fmtTime(p.time) : '', esc(p.note || '')].filter(Boolean).join(' \u00b7 '), '', p.orrery ? '#body/' + p.orrery : '');
    });
    var missing = ((st && st.bodies) || []).filter(function (b) { return (b.kind === 'place' || (b.kind === 'situation' && !PAST[phase(b)] && rowsAt(b, 'location').length)) && !on[b.id] && inSphere(b, sphere, byId); }).slice(0, 12);
    // a place is looked up for every place at once: the ship has a route to run its lookups, and none for one place
    var gap = missing.map(function (b) {
      if (b.kind !== 'place') return wcRow('i:situation', esc(b.name || b.id), 'No point known yet.', '', '#body/' + b.id);
      var addr = rowsAt(b, 'address').map(function (r) { return plain(r.value, byId); }).filter(Boolean)[0];
      return wcRow('i:place', '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>', addr ? 'Address: ' + esc(clip(addr, 80)) + '. No point known for it yet.' : 'No address yet',
        wcBtn('Look it up', 'data-map-lookup="' + esc(b.id) + '"', 's') + wcBtn(addr ? 'Fix the address' : 'Add the address', 'data-new-fact="1" data-about="' + esc(b.id) + '" data-attr="address"', 's'));
    });
    return '<div id="map-all" class="stack">' + card('Map', '<div class="map-body">' + mapSvg(keep) + '</div><p class="hint">Circles are places, diamonds are open situations, shapes are zones. Drawn here with no outside map tiles, so no map company learns where you look. A new place shows within five minutes.</p>',
      { id: 'map-card', icon: 'place', right: '<span class="chips">' + chips + '</span>' }) +
      (list.length ? card('On the map', wcRows(list, ''), { icon: 'world' }) : '') +
      (gap.length ? card('Missing from the map', wcRows(gap, '') + '<p class="hint">Look it up asks the ship to run its place lookups now, for every place that lacks a point, not just one. It needs the Mapbox token for a point or the Brave Search key for an address, both set in Settings; without them nothing is found.</p>', { id: 'map-missing', icon: 'place' }) : '') + '</div>';
  }

  // the quick kinds: all of them, or one alone; which is on follows what is hidden
  var GRAPH_CHIPS = [['all', 'All kinds'], ['person', 'People'], ['place', 'Places'], ['situation', 'Situations']];
  function graphChipOn(k, hidden) {
    var shown = Object.keys(KIND_COLORS).filter(function (x) { return !hidden[x]; });
    return k === 'all' ? shown.length === Object.keys(KIND_COLORS).length : shown.length === 1 && shown[0] === k;
  }
  function worldGraph(st, hidden) {
    var n = (st.bodies || []).length;
    hidden = hidden || DEFAULT_HIDDEN;
    var chips = '<span class="chips">' + GRAPH_CHIPS.map(function (c) {
      return '<button type="button" class="chip" data-graph-kinds="' + c[0] + '" aria-pressed="' + graphChipOn(c[0], hidden) + '">' + c[1] + '</button>';
    }).join('') + '</span>';
    return card('Graph', '<div class="graph-bar"><input id="graph-find" placeholder="find a body by name" aria-label="find a body">' +
      '<span class="muted">tap a body to centre on it; drag to move, pinch or wheel to zoom</span><span class="muted" id="graph-alone"></span></div>' +
      '<details class="more"><summary>More kinds</summary><div class="graph-bar">' + Object.keys(KIND_COLORS).map(function (k) {
        return '<label class="box"><input type="checkbox" data-kind="' + k + '"' + (DEFAULT_HIDDEN[k] ? '' : ' checked') + '> <i class="dot" style="background:' + KIND_COLORS[k] + '"></i>' + esc(k) + '</label>';
      }).join('') + '<label class="box"><input type="checkbox" id="graph-past"> past situations</label></div></details>' +
      '<div class="graph"><canvas id="graph" aria-label="the bodies and their connections"></canvas><aside id="graph-pane" class="card">' + emptyPane() + '</aside></div>' +
      (n ? '' : '<p class="muted">Nothing observed yet.</p>'), { icon: 'share', right: chips });
  }
  // what the last clean-up did, in words, from the record the page holds
  function cleanWords(rc) {
    var n = function (k, one, many) { var v = rc[k] || 0; return v ? v + ' ' + (v === 1 ? one : many) : ''; };
    var bits = [n('times', 'time row fixed', 'time rows fixed'), (rc.activities || []).length ? 'activities made: ' + (rc.activities || []).join(', ') : '', n('people_made', 'person made', 'people made'),
      n('participants', 'participant added', 'participants added'), n('proposed', 'merge proposed', 'merges proposed'), n('merged', 'merged', 'merged'), n('retired', 'retired', 'retired'), n('pruned', 'pruned', 'pruned')].filter(Boolean);
    return 'Last ran ' + fmtTime(rc.at) + '. ' + (bits.length ? bits.join(', ') : 'It had nothing to do') + '.';
  }
  function worldTidy(st, gone, clean) {
    return tidyCard(st, true, gone) +
      card('The clean-up that runs twice a day', '<p class="sm sec">' + (clean && clean.at ? esc(cleanWords(clean)) : 'The page holds no record of the last run yet. Run it now and the Settings page lists what it did.') + '</p>' +
        '<p class="hint">It turns repeated situations into activities, reads people out of titles, proposes merges, runs the merges you approved, moves future facts to the schedule and closes what is over. Settings keeps its limits.</p><div style="margin-top:8px">' + wcBtn('Run it now', 'data-reconcile="1"', 's') + '</div>', { icon: 'activity' });
  }
  function worldLook(st, acts, rec, verdicts, iso) {
    return '<div id="radar-slot">' + radarCard(null, st, iso) + '</div>' +
      '<details class="card fold"><summary>Tallies and everything else that needs a look</summary><div id="look">' + needsLook(st, acts, rec, verdicts, iso) + '</div></details>' +
      '<details class="card fold"><summary>The parts</summary><div id="parts">' + partsCard(rec, verdicts) + '</div></details>';
  }
  function worldTab(tab, data, now) {
    data = data || {};
    var st = data.state || { bodies: [], actions: [] }, iso = wcIso(now);
    tab = tab && WVIEW[tab] ? tab : 'everything';
    var sphere = data.sphere || '';
    var out = '<div class="wc">' + worldHead(data.asOf) + (WASOF[tab] || WSPHERE[tab] ? asOfBar(data.asOf, tab, st, sphere) : '');
    if (tab === 'situations') out += worldSituations(st, iso, !!data.asOf, sphere);
    else if (tab === 'everything') out += exploreTable(st, Object.assign({}, exploreFilter, { sphere: sphere }), iso);
    else if (tab === 'watches') out += worldWatches(data.watches, st);
    else if (tab === 'map') out += worldMap(data.map, st, data.mapKind, sphere);
    else if (tab === 'graph') out += worldGraph(st, data.hidden);
    else if (tab === 'facts') out += factsCard(st, data.facts, factsFilter, sphere);
    else if (tab === 'look') { var ex = data.ex || {}; out += worldLook(st, data.acts || [], Object.assign({}, ex.records || {}, { trail: ex.trail || {} }), ex.verdicts || {}, iso); }
    else out += worldTidy(st, data.gone, data.clean);
    return out + '</div>';
  }

  // ---- one thing: its standing, prep, actions, facts, timeline, who and
  // what, filed pages, notes, sharing and the rest. tab names one section
  // to draw alone; any other tab draws them all.
  var THING_SECTIONS = ['facts', 'timeline', 'prep', 'pages', 'notes', 'sharing'];
  function attrRows(v, a) { var r = v.attrs && v.attrs[a]; return (Array.isArray(r) ? r : r ? [r] : []).filter(Boolean); }
  function thingOpen(v) { return v.kind === 'situation' && phase(v) !== 'closed' && phase(v) !== 'cancelled'; }
  function thingStanding(v, st) {
    var byId = index(st), say = function (a) { return attrRows(v, a).map(function (r) { return plain(r.value, byId); }).filter(Boolean).join(', '); };
    var needs = say('needs'), wait = waitsOnMe(v, st && st.me) ? '' : say('waiting-on'), start = timeOf(v, 'started') || timeOf(v, 'starts'), end = timeOf(v, 'ended') || timeOf(v, 'ends'), note = say('summary');
    var cell3 = function (k, h) { return '<div><div class="mut xs">' + k + '</div><b>' + h + '</b></div>'; };
    return card('Where it stands', '<div class="g3">' + cell3('Needs', needs ? esc(clip(needs, 120)) : 'Nothing') + cell3('Whose move', !thingOpen(v) ? 'No one. It is over' : wait ? 'Waiting on ' + esc(clip(wait, 80)) : 'Yours') +
      cell3('When', start || end ? (start ? fmtTime(start) : '') + (end ? ' to ' + fmtTime(end) : '') : 'No time set') + '</div>' + (note ? '<p class="sec" style="margin-top:12px">' + esc(clip(note, 400)) + '</p>' : ''), { icon: 'situation' });
  }
  function thingActions(v, st) {
    if (!v.actions || !v.actions.length) return '';
    var named = index(st);
    return card('Open actions', wcRows(v.actions.map(function (a) { return wcRow(a.status === 'proposed' ? 'w' : 'a', namedText(a.title, named), esc(a.kind || ''), badge(a.status || ''), '#inbox'); }), ''), { icon: 'inbox' });
  }
  // what is known now: each current value, where it came from and how sure,
  // with Not true to strike it and Edit to file another
  function thingFacts(v, st) {
    var attrs = Object.keys(v.attrs || {}).sort(), named = index(st), out;
    if (!attrs.length) out = '<p class="muted">No current facts.</p>';
    else {
      out = '<div class="scroll">' + thead(['Attribute', 'Value', 'From', '']);
      attrs.forEach(function (a) {
        attrRows(v, a).forEach(function (r) {
          var from = srcOf(r) || r.by || '', edit = typeof r.value === 'string' || (r.value && typeof r.value === 'object' && typeof r.value.ref === 'string');
          out += '<tr>' + cell('Attribute', esc(a)) + cell('Value', namedValue(r.value, named)) +
            cell('From', '<span class="sec" title="' + esc(whence(r)) + '">' + esc(from) + (typeof r.conf === 'number' ? ', ' + r.conf + '%' : '') + '</span>') +
            cell('', '<span class="nw">' + notTrue(v.id, a, r.value, true) + (edit ? ' ' + wcBtn('Edit', 'data-new-fact="1" data-about="' + esc(v.id) + '" data-attr="' + esc(a) + '" data-value="' + esc(plain(r.value, {}) ) + '"', 's q') : '') + '</span>') + '</tr>';
        });
      });
      out += '</tbody></table></div>';
    }
    return card('What is known now', out, { id: 'thing-facts', icon: 'note', right: wcBtn('Record a fact', 'data-new-fact="1" data-about="' + esc(v.id) + '"', 's') });
  }
  // the timeline: newest first as the ship lists them, a dot each, what was
  // replaced or struck crossed out. A live one can be taken back or kept private
  function thingTimeline(v, st) {
    var named = index(st), out;
    if (!v.observations || !v.observations.length) out = '<p class="muted">Nothing recorded yet.</p>';
    else {
      var items = v.observations.map(function (o) {
        var live = o.status === 'live', struck = o.status === 'retracted' && /^struck by the owner/.test(o.note || '');
        var why = String(o.note || '').replace(/^struck by the owner:?\s*/, '');
        var said = live ? '' : struck ? ' You struck this' + (why ? ': ' + esc(why) : '') + '.' : ' ' + badge(o.status) + (o.note ? ' <span class="muted">' + esc(o.note) + '</span>' : '');
        var btns = live ? ' <button type="button" class="lnk" data-retract="' + esc(o.id) + '">Take back</button> <button type="button" class="lnk" data-private="' + esc(o.id) + '" data-keep="1">Keep private</button>' :
          struck ? ' <button type="button" class="lnk" data-undo-strike="1" data-subject="' + esc(v.id) + '" data-attr="' + esc(o.attr) + '" data-value="' + esc(typeof o.value === 'string' ? o.value : (o.value && o.value.ref) || '') + '">Undo</button>' : '';
        return '<div' + (live ? '' : ' class="old"') + '><b>' + esc(o.attr) + '</b> <span class="v">' + namedValue(o.value, named) + '</span><div class="xs mut">' + fmtTime(o.at) + ', <span title="' + esc((o.source || {}).id || '') + '">' + esc((o.source || {}).kind || '') + '</span>' + (o.by && o.by !== (o.source || {}).kind ? ', ' + esc(o.by) : '') + '.' + said + btns + '</div></div>';
      });
      var tl = function (a) { return '<div class="tl">' + a.join('') + '</div>'; };
      out = tl(items.slice(0, 20)) + (items.length > 20 ? '<details class="look"><summary>' + (items.length - 20) + ' older</summary>' + tl(items.slice(20)) + '</details>' : '');
    }
    return card('Timeline', out, { icon: 'clock' });
  }
  function thingWho(v, st) {
    var named = index(st), seen = Object.create(null), rows = [];
    soonest(v.involved, st).forEach(function (b) {
      if (seen[b.id]) return;
      seen[b.id] = 1;
      rows.push(wcRow('i:' + (b.kind || 'situation'), esc(wcName(st, b.id)), 'Involved in' + (named[b.id] ? ', ' + esc(phase(b)) + (startOf(b) ? ' ' + fmtTime(startOf(b)) : '') : ''), '', '#body/' + b.id));
    });
    Object.keys(v.attrs || {}).sort().forEach(function (a) {
      attrRows(v, a).forEach(function (r) {
        var ref = r.value && typeof r.value === 'object' && typeof r.value.ref === 'string' ? r.value.ref : '';
        if (ref && !seen[ref]) { seen[ref] = 1; rows.push(wcRow('i:' + (named[ref] ? named[ref].kind : 'thing'), esc(wcName(st, ref)), esc(a), '', '#body/' + ref)); }
      });
    });
    return rows.length ? card('Who and what', wcRows(rows, ''), { icon: 'person' }) : '';
  }
  function thingPages(v) {
    var rows = attrRows(v, 'research').map(function (r) {
      var url = plain(r.value, {}), safe = /^https?:\/\//i.test(url);
      return wcRow('i:note', safe ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(clip(url, 70)) + '</a>' : esc(clip(url, 70)), 'Filed by ' + esc(r.by || srcOf(r) || '') + ', ' + fmtTime(r.at),
        '<button type="button" class="btn s q" data-browsing-unrelate="1" data-url="' + esc(url) + '" data-body="' + esc(v.id) + '">Not about this</button>', '');
    });
    return card('Pages about it', wcRows(rows, 'No pages filed under it.'), { id: 'thing-pages', icon: 'note', right: wcBtn('File a page', 'data-file-page="1" data-body="' + esc(v.id) + '"', 's') });
  }
  function thingNotes(v) {
    var rows = attrRows(v, 'note').concat(attrRows(v, 'notes')).map(function (r) { return '<p>' + esc(clip(plain(r.value, {}), 600)) + ' <span class="muted">' + esc(r.by || '') + ' ' + fmtTime(r.at) + '</span></p>'; });
    return card('Notes', (rows.length ? rows.join('') : '<p class="muted">No notes.</p>') + instructBox(v.id, '', 'Tell the ship what is wrong or what to do about ' + (v.name || v.id)), { icon: 'note' });
  }
  // the rest, as buttons: merge and the names open their panels under the row
  function thingMore(v, st) {
    var same = ((st && st.bodies) || []).filter(function (b) { return b.kind === v.kind && b.id !== v.id; }).slice(0, 500);
    var als = (v.aliases || []).map(function (a) { return '<span class="alias">' + esc(a) + '<button type="button" class="small" data-unalias="' + esc(a) + '" data-id="' + esc(v.id) + '" aria-label="remove the alias ' + esc(a) + '">&times;</button></span>'; }).join(' ');
    return card('More', '<div class="chips">' + (same.length ? wcBtn('Merge into another', 'data-open-panel="merge"', 's') : '') + wcBtn('Names and aliases', 'data-open-panel="alias"', 's') +
      '<a class="btn s" href="' + API + '/body/' + esc(seg(v.id)) + '" download="' + esc(String(v.id).replace(/\//g, '-')) + '.json">Download</a>' +
      wcBtn('Delete', 'data-delete-body="' + esc(v.id) + '" data-name="' + esc(v.name || v.id) + '"', 's d') + '</div>' +
      (same.length ? '<div data-more-panel="merge" hidden><div class="bar" style="margin-top:8px"><select class="i" data-merge-into="1" aria-label="Fold this into"><option value="">Fold this into\u2026</option>' + same.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc((b.name || b.id) + ' (' + b.id + ')') + '</option>'; }).join('') + '</select>' +
        wcBtn('Merge', 'data-merge-this="' + esc(v.id) + '"', 's') + '</div><p class="hint">Moves its facts and links, then removes this one. There is no undo.</p></div>' : '') +
      '<div data-more-panel="alias" hidden><p class="sm" style="margin-top:8px">' + (als ? 'Also known as ' + als : 'No other names.') + '</p></div>');
  }
  // the buttons at the head of a page: prep and a word to the ship for what is open, closing or reopening
  function thingHead(v) {
    var id = esc(v.id), name = esc(v.name || v.id), ph = v.kind === 'situation' ? phase(v) : '';
    var tell = wcBtn('Tell it something', 'data-tell="' + id + '"', '');
    if (!ph) return tell;
    if (thingOpen(v)) return wcBtn('Prep me', 'data-prep-me="' + id + '"', '') + tell + wcBtn('Close it', 'data-outcome="' + id + '" data-name="' + name + '"', '');
    return tell + endBtns(v, attrRows(v, 'outcome').length);
  }
  function thingPage(tab, v, st, extra) {
    st = st || {}; extra = extra || {};
    var all = THING_SECTIONS.indexOf(tab) < 0, id = esc(v.id);
    var prep = thingOpen(v) ? '<div id="body-prep" data-id="' + id + '"></div>' : '';
    var sharing = '<div class="card" id="body-sharing" data-id="' + id + '"><h2>Sharing</h2><p class="muted">Loading who this is shared with.</p></div>';
    if (!all) return '<div class="wc">' + ({ facts: thingFacts(v, st), timeline: thingTimeline(v, st), prep: prep, pages: thingPages(v), notes: thingNotes(v), sharing: sharing }[tab]) + '</div>';
    var ph = v.kind === 'situation' ? phase(v) : '';
    var head = '<div class="bar"><a class="btn q" href="#world" aria-label="Back to World">' + icon('back') + '</a><div><div class="kick">' + esc(v.kind) + (v.ship ? ', ' + esc(v.ship) : '') + ' <span class="mono">' + id + '</span></div><h1>' + esc(v.name || v.id) + '</h1></div>' +
      (ph ? wcPill(capital(ph), ph === 'under way' ? 'a' : '') : '') + '<span class="grow"></span>' + thingHead(v) + '</div>';
    return '<div class="wc">' + head + '<div class="cols"><div class="col">' + (v.kind === 'situation' ? thingStanding(v, st) : '') + prep + thingActions(v, st) + thingFacts(v, st) + thingTimeline(v, st) + '</div>' +
      '<div class="col">' + thingWho(v, st) + thingPages(v) + sharing + thingNotes(v) + thingMore(v, st) + '</div></div></div>';
  }

  // what a page can be filed under: the plans, and the thing it was opened from
  function pagePlans(list, body) {
    var own = list.filter(function (b) { return b.id === body; }), plan = function (b) { return b.kind === 'situation' || b.kind === 'activity'; };
    var rest = list.filter(function (b) { return plan(b) && b.id !== body; });
    return { opts: own.concat(rest).map(function (b) { return [b.id, (b.name || b.id) + ' (' + b.id + ')']; }), cur: body || '' };
  }

  // filing many things at once goes to /observe fifty at a time
  function batches(list, n) { var out = []; for (var i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
  function filingWords(done, total, error) {
    if (error) {
      return '<p class="bad" role="status">Filed ' + done + ' of ' + total + ' before it stopped: ' + esc(error) + '.</p>' +
        (done < total ? '<p><button type="button" class="btn p" data-file-rest="1">File the other ' + (total - done) + '</button></p>' : '');
    }
    if (done >= total) return '<p role="status">Filed all ' + total + '.</p>';
    return '<p class="wait" role="status"><span class="wait-dot" aria-hidden="true"></span>Filing, ' + done + ' of ' + total + ' done.</p>';
  }
  Object.assign(render, { worldTab: worldTab, knownThen: knownThen, worldTabFor: worldTabFor, thingPage: thingPage, pagePlans: pagePlans, mapSvg: mapSvg, batches: batches, filingWords: filingWords });

  // ---- area: capture and journal ----
  // Capture shows what came in and what was read, Journal what was written.
  // The switches for each reader stay on Settings, so these screens link there.
  var CTAB = dict({ dump: 'dump', read: 'cread', browsing: 'cbrowsing', pages: 'cpages' });
  var CLABEL = [['dump', 'Dump text'], ['read', 'What was read'], ['browsing', 'Browsing'], ['pages', 'Followed pages']];
  var JTAB = dict({ day: 'jday', week: 'jweek', body: 'jbody', agents: 'jagents' });
  var JLABEL = [['day', 'Day'], ['week', 'Week'], ['body', 'Body and desk'], ['agents', 'What agents see']];
  function captureTabFor(r) { var t = r && r.tab; return t && CTAB[t] ? t : 'dump'; }
  function journalTabFor(r) { var t = r && r.tab; return t && JTAB[t] ? t : 'day'; }
  SCREEN.capture = function (tab) { return CTAB[tab] || 'dump'; };
  SCREEN.journal = function (tab) { return JTAB[tab] || 'jday'; };
  TABS.capture = CLABEL.map(function (t) { return [t[0], t[1], 0]; });
  TABS.journal = JLABEL.map(function (t) { return [t[0], t[1], 0]; });
  NEEDS.dump = function () { return ['/dumps', '/state']; };
  NEEDS.cread = function () { return ['/explore']; };
  NEEDS.cbrowsing = function () { return ['/browsing', '/browsing/recent']; };
  NEEDS.cpages = function () { return ['/follows', '/state']; };
  NEEDS.jday = function () { return ['/settings?lists=no', '/briefs']; };
  NEEDS.jweek = function () { return ['/settings?lists=no', '/reviews']; };
  NEEDS.jbody = function () { return ['/health', '/work']; };
  NEEDS.jagents = function () { return ['/world']; };
  // an old name for the screen still opens Journal's first tab
  NEEDS.journal = function () { return ['/settings?lists=no', '/briefs']; };

  var READERS_LINK = '<a href="#settings/readers">Settings</a>', DAY_LINK = '<a href="#settings/day">Settings</a>';
  function cjHead(title, right) { return '<div class="bar"><h1>' + esc(title) + '</h1><span class="grow"></span>' + (right || '') + '</div>'; }
  function cjDay(s) { return String(s || '').slice(0, 10); }
  // a day as the headings read it: Thursday 24 December, or 24 Dec short, or Today
  function dayDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function dayWords(s, noWeekday) { var d = dayDate(s); return d ? (noWeekday ? '' : DAYS[d.getDay()] + ' ') + d.getDate() + ' ' + MONTHS[d.getMonth()] : String(s || ''); }
  function dayShort(s) { var d = dayDate(s); return d ? d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) : String(s || ''); }
  function isToday(s) { var d = dayDate(s), n = new Date(); return !!d && d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate(); }

  function captureDumpForm(st) {
    var sits = ((st && st.bodies) || []).filter(function (b) { return b.kind === 'situation' || b.kind === 'activity'; })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    var people = ((st && st.bodies) || []).filter(function (b) { return b.kind === 'person' && b.id !== ((st && st.me) || 'person/me'); })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    return card('Hand orrery some text', '<div class="form" id="dump-form">' +
      '<textarea class="i" id="dump-text" name="text" aria-label="Text to read" rows="10" placeholder="Paste a transcript, a chat log, notes or an email, or drop a .txt, .md or .vtt file"></textarea>' +
      '<div class="f2">' + wcField('What it is', wcSelect('kind', [['transcript', 'Meeting transcript'], ['chat-log', 'Chat log'], ['notes', 'Notes'], ['email', 'Email thread']], 'transcript')) +
      wcField('Who is speaking', wcSelect('speaker', [['', 'Not said'], ['the owner', 'Me']].concat(people.map(function (b) { return [b.name || b.id, b.name || b.id]; })), '')) +
      wcField('When it was said', wcInput('said_at', 'datetime-local', '', '')) + wcField('Where it came from', wcInput('source', 'text', '', 'A link, if any')) +
      wcField('Title', wcInput('title', 'text', '', 'optional')) +
      wcField('Put it under', wcSelect('target', [['', 'Work it out for me']].concat(sits.map(function (b) { return [b.id, (b.name || b.id) + ' (' + b.id + ')']; })), '')) + '</div>' +
      '<label class="tog"><input type="checkbox" role="switch" name="facts_only"><span>Facts only, propose nothing<small>Good for old mail or an archive.</small></span></label>' +
      '<div class="bar">' + wcBtn('Read it', 'data-dump-send="1"', 'p') + '<input type="file" data-dump-file="1" accept=".txt,.md,.vtt,.srt,.log,text/plain" aria-label="load text file"><span class="hint">Raw text, up to 256 KB. Usually 20 to 60 seconds. You can leave this page.</span></div></div>', { icon: 'capture' });
  }

  // what a reader's day came to: the outcomes the ship wrote, in words
  var OUTCOME = { facts: ['Facts', 'g'], held: ['Held', 'w'], stranger: ['Held', 'w'], ignored: ['Ignored', ''], down: ['Model down', 'r'], 'not read': ['Not read', 'w'], nothing: ['Nothing', ''] };
  function outcomePill(o) { var w = OUTCOME[o]; return w ? wcPill(w[0], w[1]) : wcPill(String(o || 'nothing').replace(/^./, function (c) { return c.toUpperCase(); })); }
  var READER_NAME = { telegram: 'Telegram', chat: 'Chat', mail: 'Mail', web: 'Web', browsing: 'Browsing' };
  var READER_REC = { telegram: 'telegram_last', chat: 'chat_last', mail: 'mail_last', web: 'read_last', browsing: 'browsing_last' };
  function captureRead(d) {
    var ex = d.ex || {}, ver = ex.verdicts || {}, rec = ex.records || {};
    var readers = Object.keys(READER_NAME).filter(function (r) { return ver[r] && Object.keys(ver[r]).length; });
    var want = d.reader && READER_NAME[d.reader] ? [d.reader] : readers;
    var days = Object.keys(readers.reduce(function (m, r) { Object.keys(ver[r]).forEach(function (k) { m[k] = 1; }); return m; }, {})).sort().reverse();
    var day = d.day && days.indexOf(d.day) >= 0 ? d.day : days[0] || '';
    var n = 0, facts = 0, empty = 0, notRead = 0, items = [];
    want.forEach(function (r) {
      var e = (ver[r] || {})[day]; if (!e) return;
      var o = e.outcomes || {};
      n += e.n || 0; facts += o.facts || 0; empty += o.nothing || 0; notRead += (o.held || 0) + (o.stranger || 0) + (o.ignored || 0) + (o.down || 0) + (o['not read'] || 0);
      (e.items || []).forEach(function (it) { items.push({ r: r, it: it }); });
    });
    items.sort(function (a, b) { return String(b.it.at || '') < String(a.it.at || '') ? -1 : 1; });
    var tile = function (v, l) { return '<div class="tile"><span class="n">' + v + '</span><span class="sm sec">' + l + '</span></div>'; };
    var chips = '<div class="chips"><button type="button" class="chip" data-read-reader="" aria-pressed="' + !d.reader + '">All readers</button>' + Object.keys(READER_NAME).map(function (r) {
      return '<button type="button" class="chip" data-read-reader="' + r + '" aria-pressed="' + (d.reader === r) + '">' + READER_NAME[r] + '</button>';
    }).join('') + '</div>';
    var dayPick = '<select class="i" data-read-day="1" aria-label="Day">' + days.map(function (k) { return '<option value="' + esc(k) + '"' + (k === day ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>';
    var body = !days.length ? '<div class="empty">' + icon('capture') + '<p>Nothing was read in the days the ship keeps. When a reader runs, what it made of each message is listed here.</p></div>'
      : '<div class="bar">' + chips + '<span class="grow"></span><div style="width:160px">' + dayPick + '</div></div>' +
        '<div class="g4" style="margin:12px 0">' + tile(n, 'Seen') + tile(facts, 'Gave facts') + tile(empty, 'Nothing in them') + tile(notRead, 'Not read') + '</div>' +
        card('What each message came to', items.length ? '<div class="scroll">' + thead(['When', 'Reader', 'Conversation', 'Came to', 'Why']) + items.map(function (x) {
          var it = x.it;
          return '<tr>' + cell('When', when(it.at)) + cell('Reader', esc(READER_NAME[x.r])) + cell('Conversation', esc(clip(it.chat || '', 60))) + cell('Came to', outcomePill(it.outcome)) +
            cell('Why', esc(clip(lines(it.notes).join(' \u00b7 ') || (typeof it.facts === 'number' && it.facts ? it.facts + ' facts' : ''), it.outcome === 'facts' || it.outcome === 'nothing' ? 160 : 600))) + '</tr>';
        }).join('') + '</tbody></table></div>' : '<p class="muted">The ship keeps the items of the last two days only. This day is counted above.</p>');
    var parts = Object.keys(READER_NAME).map(function (r) {
      var l = rec[READER_REC[r]] || {}, at = l.at || l.pass_at, down = l.down && l.down.at ? l.down : null;
      var sub = (at ? 'Last pass ' + fmtTime(at) : 'No pass recorded') + (down ? '. The model could not be read ' + fmtTime(down.at) + (down.notes && down.notes.length ? ': ' + esc(clip(down.notes.join('; '), 200)) : '') : '');
      return wcRow(down ? 'r' : at ? 'g' : '', esc(READER_NAME[r]), sub, wcBtn('Read now', 'data-wake-reader="' + r + '"', 's'));
    });
    return body + card('The readers', wcRows(parts, '') + '<p class="hint">Each reader\'s switch, model and limits are on ' + READERS_LINK + '.</p>', { icon: 'inbox' }) +
      card('Would a chat pass find anything?', '<div id="peek-out"><p class="sm sec">Counts what changed in the last day without reading any of it.</p></div><div style="margin-top:8px">' + wcBtn('Peek without reading', 'data-chat-peek="1"', 's') + ' ' + wcBtn('Read now', 'data-wake-reader="chat"', 's p') + '</div>', { icon: 'search' });
  }
  function plural2(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function peekWords(p) {
    p = p || {};
    var side = function (name, s) {
      s = s || {};
      return '<p>' + esc(name) + ': ' + (s.answered ? plural2(s.conversations || 0, 'conversation', 'conversations') + ' changed, ' + (s.picked || 0) + ' picked, ' + plural2(s.messages || 0, 'message', 'messages') : 'it could not say' + (s.note ? '. ' + esc(s.note) : '')) + '.</p>';
    };
    return '<p class="muted">Since ' + fmtTime(p.since) + '</p>' + side('Direct messages', p.chat) + side('Channels', p.channels);
  }

  function captureBrowsing(d) {
    var s = d.status || {}, r = d.recent || {}, last = r.last && r.last.pass_at ? r.last : s.last || {};
    var warn = s.enabled === false ? '<p class="bad">Browsing is off. Turn it on in ' + READERS_LINK + '.</p>' : s.enabled && !s.model ? '<p class="bad">No zero-retention model yet, so pages wait on the ship and no model reads them. Set one in ' + READERS_LINK + '.</p>' : '';
    var research = (r.research || []).map(function (x) {
      var safe = /^https?:\/\//i.test(x.url || '');
      return wcRow('i:note', safe ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(clip(x.url, 70)) + '</a>' : esc(clip(x.url || '', 70)),
        '<a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>. ' + fmtTime(x.at),
        '<button type="button" class="btn s q" data-browsing-unrelate="1" data-url="' + esc(x.url) + '" data-body="' + esc(x.id) + '">Not about this</button>' +
        '<button type="button" class="btn s" data-browsing-place="1" data-url="' + esc(x.url) + '" data-body="' + esc(x.id) + '">Make it the place</button>');
    });
    var forms = (r.forms || []).map(function (f) {
      return wcRow('w', esc(f.title), 'Left half done.', wcBtn('Make it a task', 'data-form-task="' + esc(f.id) + '"', 's p') + wcBtn('Drop', 'data-form-drop="' + esc(f.id) + '"', 's'));
    });
    var topics = ((r.interests && r.interests.topics) || []).map(function (t) { return t.topic; }).filter(Boolean);
    var passLine = last.pass_at ? '<p class="sm sec">' + when(last.pass_at) + '. ' + (typeof s.inbox === 'number' ? s.inbox + ' pages waiting, ' : '') + (last.unread || 0) + ' new, ' + (last.tied || 0) + ' tied to something, ' + (last.sent || 0) + ' read by the model, ' + (last.filed || 0) + ' facts filed' + (last.trimmed ? ', ' + last.trimmed + ' old texts trimmed' : '') + '.</p>' +
      lines(last.notes).filter(function (n) { return !warn || !/^no ZDR model/.test(n); }).map(function (n) { return '<p class="muted">' + esc(capital(n)) + '</p>'; }).join('') : '<p class="muted">' + (typeof s.inbox === 'number' ? s.inbox + ' pages waiting. ' : '') + 'No pass yet.</p>';
    return warn + '<div class="cols"><div class="col">' +
      card('Pages tied to your plans', wcRows(research, 'No pages are filed under a plan in the last two weeks.'), { icon: 'note', right: wcBtn('File a page', 'data-file-page="1"', 's') }) +
      card('Forms you left half done', wcRows(forms, 'None.'), { icon: 'inbox' }) + '</div><div class="col">' +
      card('What you have been into', topics.length ? '<div class="chips">' + topics.map(function (t) { return wcPill(t); }).join('') + '</div><p class="hint" style="margin-top:8px">Named once a week from titles and sites, never page text.</p>' : '<p class="muted">Nothing named yet.</p>', { icon: 'eye' }) +
      card('Last pass', passLine +
        '<div class="bar" style="margin-top:8px">' + wcBtn('Run now', 'data-browsing-wake="1"', 's') + '<a class="btn s q" href="#settings/readers">What it never reads</a></div>', { icon: 'job' }) + '</div></div>';
  }

  var FOLLOW_STATE = { following: ['Following', 'g'], queued: ['Queued', 'w'], failed: ['Could not be read', 'r'], resolved: ['Resolved', ''] };
  function capturePages(d) {
    var list = Array.isArray(d.follows) ? d.follows : [], byId = index(d.state || {});
    var table = '<div class="scroll">' + thead(['Page', 'Situation', 'State', 'Still needs', '']) + list.map(function (f) {
      var st = FOLLOW_STATE[f.status] || [String(f.status || ''), ''], sb = f.situation && byId[f.situation], sit = f.situation ? '<a href="#body/' + esc(f.situation) + '">' + esc((sb && sb.name) || f.situation) + '</a>' : '';
      return '<tr>' + cell('Page', '<b>' + esc(f.path || f.name || '') + '</b>' + (f.title ? '<div class="muted">' + esc(f.title) + '</div>' : '') + (f.read_at ? '<div class="muted">Read ' + fmtTime(f.read_at) + '</div>' : '')) + cell('Situation', sit) +
        cell('State', wcPill(st[0], st[1]) + (f.note ? '<div class="muted">' + esc(clip(f.note, 200)) + '</div>' : '')) + cell('Still needs', esc(sb ? textOfAttr(sb, 'needs', byId) : '')) +
        cell('Stop', wcBtn('Stop', 'data-follow-stop="' + esc(f.path || '') + '"', 's q')) + '</tr>';
    }).join('') + '</tbody></table></div>';
    var hint = '<p class="hint" style="margin-top:8px">Follow a page by sending it from lattice with "Send to orrery". It is read again at every edit.</p>';
    return card('Lattice pages orrery follows', (list.length ? table + '<hr><div class="bar">' + wcBtn('Look at every page now', 'data-follow-wake="1"') + '</div>' : '<div class="empty">' + icon('note') + '<p>No pages are followed. Follow a page from lattice to have orrery read it again whenever it changes.</p></div>') + hint, { icon: 'note' });
  }

  function captureTab(tab, data, now) {
    data = data || {};
    tab = tab && CTAB[tab] ? tab : 'dump';
    var out = '<div class="wc">' + cjHead('Capture', wcBtn('Record a fact', 'data-new-fact="1"'));
    if (tab === 'dump') out += '<div class="cols"><div class="col">' + captureDumpForm(data.state) + '</div><div class="col"><div id="dump-lists">' + dumpLists(data.dumps, data.state) + '</div></div></div>';
    else if (tab === 'read') out += captureRead(data);
    else if (tab === 'browsing') out += captureBrowsing(data);
    else out += capturePages(data);
    return out + '</div>';
  }

  // Journal: what was written for the owner
  // what the brief says under its text: not a line the text has already
  function briefLines(b) {
    var has = String(b.text || '').split('\n').map(function (l) { return l.replace(/^\s*[-*\u2022]\s+/, '').trim(); });
    return lines(b.notes).concat(lines(b.said)).filter(function (n) { return has.indexOf(n.trim()) < 0; })
      .map(function (n) { return /^no model configured/.test(n) ? 'No model is set up, so it suggests nothing. Set one up in Settings.' : n; });
  }
  function eveningCard(e) {
    e = e || {};
    if (e.day && !e.line) return card('Evening review', '<p class="sm">Nothing was due for ' + esc(e.day) + ', so nothing was sent.</p>', { icon: 'moon' });
    return card('Evening review', e.day ? '<p class="sm">' + esc(String(e.line).replace(/\.$/, '')) + '.</p><p class="hint">Sent for ' + esc(e.day) + '. The review itself is done on your phone.</p>' : '<p class="muted">No evening review has gone out yet.</p>', { icon: 'moon' });
  }
  function weatherCard(w) {
    w = w || {};
    var ps = (Array.isArray(w.periods) ? w.periods : []).slice(0, 6), as = Array.isArray(w.alerts) ? w.alerts : [];
    if (!ps.length && !as.length) return card('Weather', '<p class="muted">' + esc(weatherSays(w.note) || 'No forecast yet.') + '</p>', { icon: 'cloud' });
    return card('Weather', (ps.length ? '<div class="g4" style="text-align:center">' + ps.slice(0, 4).map(function (p, i) {
      return '<div><div class="mut xs">' + (i === 0 && Date.parse(p.start) <= Date.now() ? 'Now' : clock(p.start)) + '</div><b class="mono">' + esc(String(p.temp)) + '\u00b0</b><div class="xs sec">' + esc(String(p.rain || 0)) + '% rain</div><div class="xs sec">' + esc(clip(p.short || '', 40)) + '</div></div>';
    }).join('') + '</div>' : '') + as.map(function (a) { return '<p class="sm">' + wcPill('Alert', 'w') + ' ' + esc(clip(a.headline || a.event || '', 200)) + '</p>'; }).join(''), { icon: 'cloud' });
  }
  function journalDay(d) {
    var b = d.picked || d.brief_last, latest = !d.picked, days = ((d.briefs && d.briefs.days) || []).filter(function (x) { return !b || x !== b.day; }).slice(0, 14);
    var main = !b || !b.day
      ? card('Brief', '<div class="empty">' + icon('journal') + '<p>No brief yet. Turn it on under Your day in ' + DAY_LINK + ', or make one now.</p>' + wcBtn('Make one now', 'data-brief-wake="1"', 'p') + '</div>', { icon: 'journal' })
      : card('Brief for ' + dayWords(b.day), '<div class="brief-text">' + esc(b.text || '') + '</div>' + (latest && b.map ? '<p><img class="brief-map" alt="Today\'s stops on a map" src="' + API + '/brief/map?at=' + encodeURIComponent(b.at || '') + '"></p>' : '') +
        briefLines(b).map(function (n) { return '<p class="muted">' + esc(n) + '</p>'; }).join('') + '<p class="hint">Made ' + fmtTime(b.at) + (b.tags ? '. ' + Object.keys(b.tags).length + ' actions tagged' : '') + '.</p>',
        { icon: 'journal', right: latest ? wcBtn('Make again', 'data-brief-wake="1"', 's') : wcBtn('Back to the latest', 'data-journal-day=""', 's') });
    var sent = (d.nudge && d.nudge.sent) || [];
    return '<div class="cols"><div class="col">' + main + '</div><div class="col">' +
      card('Earlier days', wcRows(days.map(function (x) { return '<button type="button" class="row" data-journal-day="' + esc(x) + '"><span class="dot"></span><span class="m"><b>' + esc(dayWords(x)) + '</b></span></button>'; }), 'No earlier briefs are kept.'), { icon: 'clock' }) +
      '<div id="evening-slot">' + card('Evening review', '<p class="muted">Looking\u2026</p>', { icon: 'moon' }) + '</div>' +
      card('Pushed to your phone' + (sent.length && d.nudge.day ? ' on ' + d.nudge.day : ''), wcRows(sent.map(function (n) { return wcRow('g', esc(n.title || ''), n.at ? fmtTime(n.at) : '', ''); }), 'Nothing pushed yet.'), { icon: 'spark' }) +
      '<div id="weather-slot"></div></div></div>';
  }
  function journalWeek(d) {
    var r = d.picked || d.review_last, latest = !d.picked, weeks = ((d.reviews && d.reviews.days) || []).filter(function (x) { return !r || x !== r.day; }).slice(0, 12);
    var main = !r || !r.day
      ? card('Week', '<div class="empty">' + icon('journal') + '<p>No review yet. It is written on Sunday when you turn it on under Your day in ' + DAY_LINK + '.</p>' + wcBtn('Make the review now', 'data-review-wake="1"', 'p') + '</div>', { icon: 'journal' })
      : card('Week to ' + dayWords(r.day), '<div class="brief-text">' + esc(r.text || '') + '</div>' + (r.line ? '<p class="sec" style="margin-top:8px">' + esc(r.line) + '</p>' : '') + '<p class="hint">Made ' + fmtTime(r.at) + '.</p>',
        { icon: 'journal', right: latest ? wcBtn('Make now', 'data-review-wake="1"', 's') : wcBtn('Back to the latest', 'data-journal-week=""', 's') });
    return '<div class="cols">' + main + card('Earlier weeks', wcRows(weeks.map(function (x) { return '<button type="button" class="row" data-journal-week="' + esc(x) + '"><span class="dot"></span><span class="m"><b>To ' + esc(dayWords(x, true)) + '</b></span></button>'; }), 'No earlier reviews are kept.'), { icon: 'clock' }) + '</div>';
  }
  function dayList(store) {
    var m = store && typeof store === 'object' && !Array.isArray(store) ? store : {};
    return Object.keys(m).sort().map(function (k) { return m[k] && typeof m[k] === 'object' ? m[k] : { day: k }; });
  }
  function spanHours(list) {
    var t = 0; (list || []).forEach(function (s) { var a = Date.parse(s.start), b = Date.parse(s.end); if (isFinite(a) && isFinite(b) && b > a) t += (b - a) / 3600000; });
    return t;
  }
  function bars(vals, days, fmt) {
    var max = Math.max.apply(null, vals.filter(function (v) { return typeof v === 'number'; }).concat([0]));
    return '<div class="bars">' + vals.map(function (v, i) {
      var has = typeof v === 'number' && max > 0;
      return '<span class="bar-i" role="img" aria-label="' + esc(dayShort(days[i]) + ': ' + (typeof v === 'number' ? fmt(v) : 'nothing')) + '" title="' + esc(dayShort(days[i]) + ': ' + (typeof v === 'number' ? fmt(v) : 'nothing')) + '"><i style="height:' + (has ? Math.max(3, Math.round(100 * v / max)) : 0) + '%"></i></span>';
    }).join('') + '</div><div class="bar xs mut" style="justify-content:space-between;margin-top:4px"><span>' + esc(days[0] ? dayShort(days[0]) : '') + '</span><span>' + esc(days.length ? (isToday(days[days.length - 1]) ? 'Today' : dayShort(days[days.length - 1])) : '') + '</span></div>';
  }
  function journalBody(d) {
    var hs = dayList(d.health_days || d.health), ws = dayList(d.work_days || d.work);
    if (!hs.length && !ws.length) return card('Body and desk', '<div class="empty">' + icon('activity') + '<p>Nothing has come in. Steps, sleep and workouts come from a device, your phone, and desk time from your computer. Neither is posted from this page.</p></div>', { icon: 'activity' });
    var keys = Object.keys(dayList(d.health_days || d.health).concat(dayList(d.work_days || d.work)).reduce(function (m, x) { if (x.day) m[x.day] = 1; return m; }, {})).sort().slice(-14);
    var H = {}, W = {}; hs.forEach(function (x) { H[x.day] = x; }); ws.forEach(function (x) { W[x.day] = x; });
    var steps = keys.map(function (k) { return H[k] && typeof H[k].steps === 'number' ? H[k].steps : null; });
    var sleep = keys.map(function (k) { var h = H[k] && H[k].sleep ? spanHours(H[k].sleep) : 0; return h ? h : null; });
    var desk = keys.map(function (k) { return W[k] && typeof W[k].active_minutes === 'number' ? W[k].active_minutes : null; });
    var avg = function (v) { var p = v.filter(function (x) { return typeof x === 'number'; }); return p.length ? p.reduce(function (a, b) { return a + b; }, 0) / p.length : null; };
    var had = function (v) { return v.filter(function (x) { return typeof x === 'number'; }).length; };
    var hm = function (mins) { var t = Math.round(mins), r = t % 60; return Math.floor(t / 60) + ' h ' + (r < 10 ? '0' : '') + r; };
    var chart = function (title, v, big, fmt) { return card(title, '<div class="big">' + (avg(v) === null ? 'None' : big(avg(v))) + '</div><p class="hint" style="margin-bottom:12px">' + (had(v) < keys.length ? 'Average of the ' + shPlural(had(v), 'day') + ' with a number' : 'Average a day') + ', last ' + shPlural(keys.length, 'day') + '</p>' + bars(v, keys, fmt)); };
    var workouts = []; hs.forEach(function (x) { (x.workouts || []).forEach(function (w) { workouts.push({ day: x.day, w: w }); }); });
    var recent = keys.slice(-7).reverse();
    return '<div class="g2">' + chart('Steps', steps, function (a) { return Math.round(a).toLocaleString('en-US'); }, function (v) { return v.toLocaleString('en-US') + ' steps'; }) +
      chart('Sleep', sleep, function (a) { return hm(a * 60); }, function (v) { return hm(v * 60); }) + chart('At the desk', desk, function (a) { return hm(a); }, function (v) { return hm(v); }) +
      card('Workouts', wcRows(workouts.slice(-6).reverse().map(function (x) { var m = Math.round(spanHours([x.w]) * 60); var wd = dayDate(x.day); return wcRow('g', esc(x.w.type || 'Workout') + (m ? ', ' + m + ' min' : ''), esc((wd ? DAYS[wd.getDay()] : x.day) + (x.w.start && clock(x.w.start) ? ' ' + clock(x.w.start) : '')), ''); }), 'None kept.')) + '</div>' +
      card('As a table', '<div class="scroll">' + thead(['Day', 'Steps', 'Sleep', 'Desk']) + recent.map(function (k) {
        var s = steps[keys.indexOf(k)], sl = sleep[keys.indexOf(k)], dk = desk[keys.indexOf(k)];
        return '<tr>' + cell('Day', esc(dayShort(k) + (isToday(k) ? ', so far' : ''))) + cell('Steps', s === null ? '' : esc(s.toLocaleString('en-US'))) + cell('Sleep', sl === null ? '' : esc(hm(sl * 60))) + cell('Desk', dk === null ? '' : esc(hm(dk))) + '</tr>';
      }).join('') + '</tbody></table></div>') + '<p class="hint">Yours only. These days are never facts and never reach a share. Sixty days are kept.</p>';
  }
  function journalAgents(d) {
    var w = d.world || {};
    return card('The digest an agent reads when it starts', w.text ? '<pre>' + esc(w.text) + '</pre>' : '<p class="muted">No digest yet. It is written when something changes.</p>', { icon: 'code', right: w.text ? wcBtn('Copy', 'data-copy-digest="1"', 's') : '' });
  }
  function journalTab(tab, data, now) {
    data = data || {};
    tab = tab && JTAB[tab] ? tab : 'day';
    var date = tab === 'day' ? '<div style="width:165px"><input class="i" type="date" data-journal-date="1" aria-label="Show a day" value="' + esc(cjDay((data.picked || data.brief_last || {}).day)) + '"></div>' : '';
    return '<div class="wc">' + cjHead('Journal', date) + (tab === 'day' ? journalDay(data) : tab === 'week' ? journalWeek(data) : tab === 'body' ? journalBody(data) : journalAgents(data)) + '</div>';
  }
  Object.assign(render, { captureTab: captureTab, journalTab: journalTab, peekWords: peekWords, eveningCard: eveningCard, weatherCard: weatherCard });

  // ---- area: settings ----
  SCREEN.settings = function () { return 'settings'; };
  TABS.settings = [['assistant', 'Assistant', 0, 'spark'], ['rules', 'Rules', 0, 'rule'], ['readers', 'Readers', 0, 'inbox'], ['day', 'Your day', 0, 'clock'], ['around', 'Getting around', 0, 'car'], ['jobs', 'Jobs', 0, 'job'], ['backup', 'Backup', 0, 'box'], ['advanced', 'Advanced', 0, 'code']];
  // the chat lists are over half the ship's time for this answer, and only Readers shows them
  NEEDS.settings = function (id, tab) { return [tab === 'readers' ? '/settings' : '/settings?lists=no']; };

  // small builders: a label or hint is page words, a value is ship text
  function setNum(v) { return v != null && v !== '' ? esc(String(v)) : ''; }
  function setField(label, input, hint) { return '<label class="f">' + label + input + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function setIn(name, val, o) {
    o = o || {};
    return '<input class="i" name="' + name + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.type === 'password' ? '' : ' value="' + setNum(val) + '"') +
      (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '') + (o.num ? ' inputmode="numeric"' : '') + ' autocomplete="off">';
  }
  // a secret is never drawn: the box only says whether one is held
  function setSecret(name, held, what) { return setIn(name, '', { type: 'password', ph: held ? 'A ' + what + ' is set. Leave blank to keep it' : 'No ' + what + ' is set' }); }
  function setTog(name, on, label, hint) {
    return '<label class="tog"><input type="checkbox" role="switch" name="' + name + '"' + (on ? ' checked' : '') + '><span>' + label + (hint ? '<small>' + hint + '</small>' : '') + '</span></label>';
  }
  function setBtn(label, attr, cls) { return '<button type="button" class="btn' + (cls ? ' ' + cls : '') + '" ' + attr + '>' + label + '</button>'; }
  function setRow(dot, title, sub, end) {
    return '<div class="row"><span class="dot ' + dot + '"></span><span class="m"><b>' + title + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + '</span><span class="e">' + (end || '') + '</span></div>';
  }
  function setNotes(last) { return (last.notes || []).map(function (n) { return '<p class="hint">' + esc(n) + '</p>'; }).join(''); }
  function setPill(text, cls) { return '<span class="pill' + (cls ? ' ' + cls : '') + '">' + text + '</span>'; }

  // ---- assistant
  // the notes a pass left, folded away under one line
  function setFold(last, what) {
    var n = (last && last.notes) || [];
    return n.length ? '<details class="fold"><summary>' + (what || 'Notes from the last pass') + ' (' + n.length + ')</summary>' + setNotes(last) + '</details>' : '';
  }
  function setPause(rh) {
    rh = rh || {};
    var until = rh.paused_until && Date.parse(rh.paused_until) > Date.now() ? rh.paused_until : '';
    var on = !!rh.paused || !!until;
    var opts = [['2', 'For 2 hours'], ['8', 'For 8 hours'], ['24', 'For a day'], ['168', 'For a week'], ['', 'Until I say so']];
    return card('Pause', '<div class="bar"><span id="pause-pick"' + (on ? ' hidden' : '') + '><select class="i" name="pause_hours" data-search="pause" aria-label="Pause for">' +
      opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></span>' +
      setBtn(on ? 'Resume' : 'Pause proactive work', 'data-pause-toggle="' + (on ? '0' : '1') + '"') +
      '<span id="pause-status" class="hint">' + (rh.paused ? 'Paused. Briefs, nudges and generator passes wait.' : until ? 'Paused until ' + fmtTime(until) + '.' : '') + '</span></div>' +
      '<p class="hint">Late alerts still come.</p>', { icon: 'clock' });
  }
  // the three ways the thinking can run, as tabs; the one last opened stays open
  var modelTab = '';
  var MODEL_WAYS = [['armillary', 'Armillary'], ['own', 'A model of my own'], ['reins', 'Reins on my computer']];
  // the job table: each job's model and where it comes from. A job picks its model in its own form
  // (a reader's form, or the model of my own tab), so "Pick by hand" goes there and only a job already
  // picked by hand has a button that changes anything here: Follow Armillary
  function setJobModels(doc, a) {
    var offered = !!a.offered, st = obj(a.settings), own = 0;
    var rows = Object.keys(ARM_NAMES).map(function (k) {
      var x = obj(st[k]), mine = k === 'generator' ? (x.following === false || !!x.own_key) : x.following === false;
      var model = k === 'search' ? 'Brave Search' : (mine || !offered ? obj(doc[k]).model || x.model : x.model || obj(doc[k]).model) || '';
      var from = 'Your own', act = '';
      if (offered && mine) {
        own++; from = 'Picked by hand' + (k === 'generator' ? (x.own_key ? ', with your own address and key' : ', on your vendor\'s address and key') : '');
        act = setBtn('Follow Armillary', 'data-follow-armillary="' + k + '"', 's');
      } else if (offered) {
        from = x.applied ? 'Armillary' : 'Armillary, once it offers one';
        act = k === 'search' ? '' : k === 'generator' ? setBtn('Pick by hand', 'data-model-tab="own"', 's q') : '<a class="btn s q" href="#settings/readers">Pick by hand</a>';
      }
      return '<tr>' + cell('Job', esc(ARM_NAMES[k])) + cell('Model', model ? '<code>' + esc(model) + '</code>' : '<span class="muted">' + (offered && !mine ? 'nothing yet' : 'not set') + '</span>') +
        cell('From', from) + cell('', act) + '</tr>';
    }).join('');
    return { own: own, html: '<div class="scroll">' + thead(['Job', 'Model', 'From', '']) + rows + '</tbody></table></div>' };
  }
  function setPanel(name, on, html) { return '<div data-model-panel="' + name + '"' + (name === on ? '' : ' hidden') + '>' + html + '</div>'; }
  // the generator's two cards share one wrapper, so the form is one: its fields are read by name from #generator
  function setGenerator(doc) {
    var g = obj(doc.generator), last = obj(doc.generator_last), a = obj(doc.armillary), ast = obj(obj(a.settings).generator);
    var jobs = setJobModels(doc, a), picked = ast.following === false || !!ast.own_key;
    var on = modelTab || (a.offered && !picked ? 'armillary' : 'own');
    var effort = g.reasoning && g.reasoning.enabled === false ? 'off' : (g.reasoning && g.reasoning.effort) || '';
    var u = last.usage || {};
    var armillary = a.offered
      ? '<p class="hint">Your Armillary vendor picks the model for each job and pays the bill you agreed with them. Anything you pick by hand stops following. Revision ' + esc(a.rev || 0) + ', ' + esc(a.mode || '') + ' mode.</p>' +
        (jobs.own ? '<div class="bar">' + setBtn('Use Armillary AI defaults for everything', 'data-follow-armillary=""', 's') + '</div>' : '')
      : '<p class="hint">No Armillary vendor is offering models on this ship.</p>';
    var mine = '<div class="f2">' + setField('Address', setIn('url', g.url, { ph: 'https://openrouter.ai/api/v1' })) + setField('Model', setIn('model', g.model, { ph: 'moonshotai/kimi-k3' })) +
      setField('Key', setSecret('api_key', g.api_key_set, 'key')) + setField('Effort', setIn('effort', effort, { ph: 'high, medium, low, or off' })) +
      setField('Longest answer', setIn('max_tokens', g.max_tokens, { num: 1 }), 'Tokens') + setField('Most actions in a pass', setIn('max_actions', g.max_actions, { num: 1 })) + '</div>';
    var thinking = card('Where the thinking runs', jobs.html + '<hr><div class="seg" role="group" aria-label="Where the thinking runs from">' + MODEL_WAYS.map(function (t) {
      return '<button type="button" data-model-tab="' + t[0] + '" aria-pressed="' + (t[0] === on) + '">' + t[1] + '</button>';
    }).join('') + '</div><div class="panels">' + setPanel('armillary', on, armillary) + setPanel('own', on, mine) +
      setPanel('reins', on, '<div id="reins-slot">' + setReins(null, true) + '</div>') + '</div>', { icon: 'spark' });
    var spend = '<div class="g3">' +
      '<div class="tile"><span class="n">' + (last.spend_month_micro != null ? '$' + (last.spend_month_micro / 1e6).toFixed(2) : '&ndash;') + '</span>This month</div>' +
      '<div class="tile"><span class="n">' + (last.calls_today != null ? esc(String(last.calls_today)) + (g.max_daily ? ' / ' + esc(String(g.max_daily)) : '') : '&ndash;') + '</span>Passes today' + (last.urgent_today ? ' (' + esc(String(last.urgent_today)) + ' urgent)' : '') + '</div>' +
      '<div class="tile"><span class="n">' + (u.cost != null ? '$' + Number(u.cost).toFixed(4) : '&ndash;') + '</span>Last pass</div></div>';
    var line = last.at ? '<p class="hint">Last pass ' + fmtTime(last.at) + ': ' + (last.skipped ? 'skipped' : (last.error ? 'failed: ' + (/^no model configured/.test(last.error) ? 'no model is set up' : esc(last.error)) : (last.filed || 0) + ' filed, ' + (last.dropped || 0) + ' dropped' + (last.seconds != null ? ', ' + esc(String(last.seconds)) + ' s' : ''))) + '.</p>' + setFold(last) : '';
    var limits = card('Limits and spend', setTog('enabled', g.enabled, 'Make proposals', 'A pass runs when the state changes.') + spend + '<hr><div class="g3">' +
      setField('Passes a day', setIn('max_daily', g.max_daily, { num: 1 })) + setField('Urgent passes', setIn('max_urgent', g.max_urgent, { num: 1 })) +
      setField('Minutes between passes', setIn('cooldown_minutes', g.cooldown_minutes, { num: 1 })) + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-generator="1"', 'p') + setBtn('Run a pass now', 'data-generate="1"', 's') + '<span class="hint">Nothing changes until you save.</span></div>' + line, { icon: 'spark' });
    return '<div id="generator" class="stack">' + thinking + limits + '</div>';
  }
  // the reins form; bare, it sits inside the thinking card instead of being a card of its own
  function setReins(r, bare) {
    function wrap(body) { return bare ? '<div' + (r ? ' id="reins-card"' : '') + '>' + body + '</div>' : card('Reins (subscriptions)', body, { id: 'reins-card', icon: 'code' }); }
    if (!r) return wrap('<p class="hint">Checking %reins on this ship&hellip;</p>');
    var cfg = r.config || {}, hosts = Array.isArray(r.hosts) ? r.hosts : [];
    var hostLine = !r.available ? 'Not installed on this ship.' : (!hosts.length ? 'Installed, no online hosts reported.' : hosts.map(function (h) {
      return h.ship + ' [' + (h.harness || 'unknown') + ']' + (Array.isArray(h.agents) && h.agents.length ? ' (' + h.agents.join(', ') + ')' : '');
    }).join('; '));
    var target = r.active_target ? ' Active target: <code>' + esc(r.active_target.host) + '</code> / <code>' + esc(r.active_target.agent) + '</code>.' : (r.note ? ' ' + esc(r.note) : '');
    return wrap('<p class="hint">Run the AI jobs on your own computer through its Claude or agent subscription, not on OpenRouter credits. ' + esc(hostLine) + target + '</p>' +
      '<div class="form">' + setTog('enabled', cfg.enabled, 'Use Reins for the AI jobs') + setTog('fallback_openrouter', cfg.fallback_openrouter !== false, 'Fall back to the address above when Reins is offline') +
      '<div class="f2">' + setField('Computer', setIn('host', cfg.host, { ph: 'auto from dispatch' })) + setField('Agent', setIn('agent', cfg.agent, { ph: 'auto (claude-code)' })) +
      setField('Model', setIn('model', cfg.model, { ph: 'default' })) + setField('Account', setIn('account', cfg.account, { ph: 'auto' })) + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-reins="1"', 'p') + setBtn('Test it', 'data-test-reins="1"', 's') + '<span id="reins-test-out" class="hint"></span></div></div>');
  }
  // the preferences are rows, each with Remove; the list the save sends is the hidden box under them
  function prefRows(lines) {
    return lines.length ? '<div class="rows">' + lines.map(function (p, i) {
      return setRow('', esc(p), 'Yours', setBtn('Remove', 'data-pref-drop="' + i + '"', 's q'));
    }).join('') + '</div>' : '<p class="hint">No preferences yet.</p>';
  }
  function setPrefs(schema, reasons) {
    schema = schema || {};
    var prefs = Array.isArray(schema.preferences) ? schema.preferences.filter(function (p) { return typeof p === 'string'; }) : [];
    var have = Object.create(null);
    prefs.forEach(function (p) { have[p.trim().toLowerCase()] = true; });
    var fresh = (reasons || []).filter(function (r) { return r && r.reason && !have[String(r.reason).trim().toLowerCase()]; });
    return card('How it writes and what you prefer', '<div class="form"><p class="hint">Every prompt reads these.</p>' +
      setField('Style', '<textarea class="i" id="pref-style" rows="3">' + esc(typeof schema.style === 'string' ? schema.style : '') + '</textarea>') +
      '<div id="pref-rows">' + prefRows(prefs) + '</div>' +
      '<textarea class="i" id="pref-list" rows="5" aria-label="Preferences, one a line" hidden>' + esc(prefs.join('\n')) + '</textarea>' +
      setField('Add one', setIn('pref_add', '', { ph: 'In your own words' })) +
      '<hr><div class="bar">' + setBtn('Save', 'data-save-prefs="1"', 'p') + '<span class="hint">Nothing changes until you save.</span></div></div>' +
      (fresh.length ? '<hr><div class="kick">Reasons you gave for dismissing</div><p class="hint">A reason you give again and again is taste. Keep it as a preference and every prompt reads it.</p><div class="rows">' +
        fresh.map(function (r) { return setRow('', esc(r.reason), r.count > 1 ? esc(String(r.count)) + ' times' : 'Once', setBtn('Keep as a preference', 'data-prefer="' + esc(r.reason) + '"', 's')); }).join('') + '</div>' : ''), { id: 'prefs', icon: 'note' });
  }
  function setTally(tally) {
    if (!tally || !tally.length) return '';
    return card('How well it does', '<div class="scroll">' + thead(['Who proposed', 'Kind', 'You kept', 'You dismissed', 'Waiting', 'Failed', 'Kept of decided']) + tally.map(function (t) {
      var decided = (t.kept || 0) + (t.dismissed || 0);
      return '<tr>' + cell('Who proposed', esc(capital(t.by))) + cell('Kind', esc(capital(t.kind))) + cell('You kept', String(t.kept || 0)) +
        cell('You dismissed', (t.dismissed || 0) + (t.reasoned ? ' <span class="muted">(' + t.reasoned + ' with a reason)</span>' : '')) +
        cell('Waiting', String(t.waiting || 0)) + cell('Failed', String(t.failed || 0)) + cell('Kept of decided', decided ? Math.round(100 * (t.kept || 0) / decided) + '%' : '&ndash;') + '</tr>';
    }).join('') + '</tbody></table></div>', { icon: 'check' });
  }

  // ---- rules
  // the kinds a policy may approve on arrival; merge and delete never are
  var AUTO_KINDS = { task: 'Tasks', note: 'Notes', message: 'Messages', calendar: 'Calendar events', home: 'Home controls' };
  var KIND_WORDS = Object.assign({ fact: 'New facts', correct: 'Corrections', preference: 'Preferences', resolve: 'Closing a situation', close: 'Closing an action', merge: 'Merges', 'delete': 'Deletes' }, AUTO_KINDS);
  function kindWord(k) { return Object.prototype.hasOwnProperty.call(KIND_WORDS, k) ? KIND_WORDS[k] : String(k); }
  function setAuto(policy) {
    if (!policy || typeof policy !== 'object') return card('Approved without asking', '<p class="bad">The policy could not be read, so it cannot be changed here now.</p>', { icon: 'check' });
    var on = Array.isArray(policy.auto) ? policy.auto.filter(function (k) { return typeof k === 'string'; }) : [];
    var kinds = Object.keys(AUTO_KINDS).concat(on.filter(function (k, i) { return !AUTO_KINDS[k] && k !== 'merge' && k !== 'delete' && on.indexOf(k) === i; }));
    return card('Approved without asking', '<div id="approve-form" class="form"><p class="hint">These kinds go ahead as soon as they are proposed.</p><div>' + kinds.map(function (k) {
      return '<label class="tog"><input type="checkbox" role="switch" name="auto_' + esc(k) + '" data-auto-kind="' + esc(k) + '"' + (on.indexOf(k) >= 0 ? ' checked' : '') + '><span>' + esc(kindWord(k)) + '</span></label>';
    }).join('') + '</div><p class="hint">Merges, deletes and anything another ship asks for always wait for you.</p><div class="bar">' + setBtn('Save', 'data-save-auto="1"', 's p') + '</div></div>', { icon: 'check' });
  }
  // the reasons given for dismissing, as the ship counted them
  function setWhyNo(reasons) {
    var list = (reasons || []).filter(function (r) { return r && r.reason; });
    if (!list.length) return '';
    return card('Why you say no', '<div class="rows">' + list.map(function (r) { return setRow('', esc(r.reason), r.count > 1 ? esc(String(r.count)) + ' times' : 'Once', ''); }).join('') + '</div>' +
      '<p class="hint">A reason you give again and again can be kept as a preference, under <a href="#settings/assistant">Assistant</a>.</p>', { icon: 'x' });
  }
  function setPush(policy) {
    if (!policy || typeof policy !== 'object') return '';
    var now = ['all', 'none'].indexOf(policy.push) >= 0 ? policy.push : 'proposed';
    return card('What reaches your phone', '<div id="push-form" class="form"><div class="f2">' + setField('Push me about', '<select class="i" name="push">' +
      [['proposed', 'What needs an answer'], ['all', 'Everything new'], ['none', 'Nothing']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === now ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>') +
      setField('Keep old facts for', setIn('retention_days', policy.retention_days == null ? 365 : policy.retention_days, { num: 1 }), 'Days') + '</div>' +
      setField('Sensitive facts', setIn('sensitive', (Array.isArray(policy.sensitive) ? policy.sensitive : []).join(', ')), 'With commas. A key sees these only when you allow it.') +
      '<div class="bar">' + setBtn('Save', 'data-save-push="1"', 's p') + '<span class="hint">Nothing changes until you save.</span></div></div>', { icon: 'inbox' });
  }
  // policyWith(policy, change): the whole policy with only what a form shows
  // changed. change is { shown, on } for the kinds, or { push, retention_days, sensitive }
  function policyWith(policy, change) {
    var out = Object.assign({}, policy);
    if (change.shown) out.auto = (Array.isArray(out.auto) ? out.auto : []).filter(function (k) { return change.shown.indexOf(k) < 0; }).concat(change.on);
    if (change.push) {
      out.push = change.push;
      out.retention_days = parseInt(change.retention_days, 10);
      out.sensitive = String(change.sensitive || '').split(',').map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
    }
    return out;
  }
  function setRules(policy, state) {
    var byId = index(state || {}), named = function (x) { return byId[x] && byId[x].name || x; };
    var rules = (policy && Array.isArray(policy.rules)) ? policy.rules : [];
    var body = '<p class="hint">These approve or hold a proposed action by themselves. Merge and delete always wait for you.</p>', opts = { id: 'rules-card', icon: 'rule', right: setBtn('New rule', 'data-new-rule="1"', 's') };
    if (!rules.length) return card('Standing rules', body + '<div class="empty"><p>No standing rules yet. Make one here, or press Always allow on a proposal in the Inbox.</p></div>', opts);
    return card('Standing rules', body + '<div class="rows">' + rules.map(function (r) {
      var what = (r.kind ? kindWord(r.kind) : 'Anything') + [['about', 'about'], ['sphere', 'in'], ['to', 'to'], ['channel', 'on'], ['by', 'proposed by']].map(function (w) { return r[w[0]] ? ' ' + w[1] + ' ' + named(r[w[0]]) : ''; }).join('');
      var end = r.until === 'when-closed' ? 'Until ' + esc(named(r.situation || 'it')) + ' closes' : (r.until ? 'Until ' + fmtTime(r.until) : '');
      return setRow('', esc(what), end, (r.effect === 'propose' ? setPill('Asks you', 'w') : setPill('Approves', 'g')) + setBtn('Remove', 'data-drop-rule="' + esc(r.id || '') + '"', 's q'));
    }).join('') + '</div>', opts);
  }
  // bodyNamed(text, bodies): the one body a typed id or name means
  function bodyNamed(text, bodies) {
    var q = String(text || '').trim().toLowerCase(), all = bodies || [];
    var byId = all.filter(function (b) { return b.id === q; });
    var hits = byId.length ? byId : all.filter(function (b) { return String(b.name || '').trim().toLowerCase() === q; });
    if (hits.length > 1) return { error: 'Two things are called that. Pick one from the list, by its id.' };
    return hits.length ? { body: hits[0] } : { error: 'Nothing is called that. Pick one from the list.' };
  }
  // ruleFrom(form, bodies): { rule } to send, or { error } in words
  function ruleFrom(f, bodies) {
    var rule = { effect: f.effect === 'propose' ? 'propose' : 'approve' }, about = String(f.about || '').trim(), id = '';
    if (!f.kind && !about) return { error: 'Pick a kind, or say who or what it is about.' };
    if (f.kind) rule.kind = f.kind;
    if (about) {
      var hit = bodyNamed(about, bodies);
      if (hit.error) return hit;
      id = hit.body.id;
      rule[id.indexOf('sphere/') === 0 ? 'sphere' : 'about'] = id;
    }
    if (f.closes) {
      if (id.indexOf('situation/') !== 0) return { error: 'Only a rule about a situation can stop when it closes.' };
      rule.until = 'when-closed'; rule.situation = id;
    } else if (f.until) {
      var end = new Date(f.until + 'T23:59:59');
      if (isNaN(end)) return { error: 'That day could not be read.' };
      rule.until = end.toISOString().replace(/\.\d+Z$/, 'Z');
    }
    return { rule: rule };
  }
  function ruleForm(bodies) {
    return '<div class="form">' + setField('What is proposed', '<select class="i" name="rule_kind"><option value="">Anything</option>' + Object.keys(AUTO_KINDS).map(function (k) { return '<option value="' + k + '">' + AUTO_KINDS[k] + '</option>'; }).join('') + '</select>') +
      setField('About', '<input class="i" name="rule_about" list="rule-bodies" autocomplete="off">', 'A person, a situation or a sphere. Leave blank for any.') +
      '<datalist id="rule-bodies">' + (bodies || []).map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.name || b.id) + '</option>'; }).join('') + '</datalist>' +
      setField('Then', '<select class="i" name="rule_effect"><option value="approve">Approve it</option><option value="propose">Ask me</option></select>', 'A message that names a channel is approved only by Always allow in the Inbox.') +
      setField('Until', setIn('rule_until', '', { type: 'date' }), 'Leave blank to keep the rule.') + setTog('rule_closes', false, 'Stop when that situation closes') + '<p class="bad" data-form-error="1" role="alert"></p></div>';
  }
  function setTemplates(tmpls) {
    if (!tmpls) return card('Templates', '<p class="hint">Reading the templates&hellip;</p>', { id: 'templates-card', icon: 'box' });
    tmpls = typeof tmpls === 'object' ? tmpls : {};
    var ids = Object.keys(tmpls).sort(), opts = { id: 'templates-card', icon: 'box', right: setBtn('New template', 'data-edit-template=""', 's') };
    var body = '<p class="hint">A template starts a situation with its steps already chained.</p>';
    if (!ids.length) return card('Templates', body + '<div class="empty"><p>No templates yet. Make one for something you do again and again, such as a trip.</p></div>', opts);
    return card('Templates', body + '<div class="rows">' + ids.map(function (id) {
      var t = tmpls[id] || {}, n = Array.isArray(t.steps) ? t.steps.length : 0;
      var titles = (Array.isArray(t.steps) ? t.steps : []).map(function (st) { return st && st.title ? esc(st.title) : ''; }).filter(Boolean).join(', ');
      return setRow('', esc(t.name || id), n + ' step' + (n === 1 ? '' : 's') + (titles ? ': ' + titles : ''),
        setBtn('Start one', 'data-apply-template="' + esc(id) + '"', 's p') + setBtn('Edit', 'data-edit-template="' + esc(id) + '"', 's') + setBtn('Delete', 'data-drop-template="' + esc(id) + '"', 's d'));
    }).join('') + '</div>', opts);
  }
  // A template on the form is a name and rows of { step, title, after }:
  // step is the step as the ship holds it, after the number of the earlier
  // step it waits for, or ''. What the form does not show is kept.
  function templateRows(doc) {
    return (Array.isArray(obj(doc).steps) ? doc.steps : []).map(function (st) { return { step: st, title: st.title || '', after: st.depends_on_step == null ? '' : String(st.depends_on_step) }; });
  }
  function stepOut(rows, i) {
    return rows.filter(function (r, k) { return k !== i; }).map(function (r) {
      var a = r.after === '' ? -1 : Number(r.after);
      return Object.assign({}, r, { after: a < 0 || a === i ? '' : String(a > i ? a - 1 : a) });
    });
  }
  function templateFrom(doc, name, rows) {
    for (var i = rows.length - 1; i >= 0; i--) if (!rows[i].title.trim()) rows = stepOut(rows, i);
    return Object.assign({}, doc, { name: name.trim(), steps: rows.map(function (r) {
      var st = Object.assign({}, r.step, { title: r.title.trim() });
      if (r.after === '') delete st.depends_on_step; else st.depends_on_step = Number(r.after);
      return st;
    }) });
  }
  function templateId(name, held) {
    var base = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'template', id = base, n = 2;
    while (Object.prototype.hasOwnProperty.call(held || {}, id)) id = base + '-' + n++;
    return id;
  }
  function templateForm(name, rows) {
    return '<div class="form" id="template-form">' + setField('Name', setIn('template_name', name, { ph: 'Weekend trip' })) + '<div class="kick">Steps</div>' + rows.map(function (r, i) {
      var opts = '<option value="">Right away</option>';
      for (var k = 0; k < i; k++) opts += '<option value="' + k + '"' + (r.after === String(k) ? ' selected' : '') + '>After ' + (k + 1) + '</option>';
      return '<div class="tmpl-step"><span class="mono">' + (i + 1) + '</span><input class="i" name="step_title" value="' + esc(r.title) + '" aria-label="Step ' + (i + 1) + '" autocomplete="off">' +
        '<select class="i" name="step_after" aria-label="When step ' + (i + 1) + ' starts">' + opts + '</select>' + setBtn('Remove', 'data-step-out="' + i + '" aria-label="Remove step ' + (i + 1) + '"', 's q') + '</div>';
    }).join('') + '<div class="bar">' + setBtn('Add a step', 'data-step-add="1"', 's') + '</div><p class="hint">In a step, {{name}} becomes the name you give when you start one.</p><p class="bad" data-form-error="1" role="alert"></p></div>';
  }
  function setStruck(cs, state) {
    if (!cs || !cs.length) return '';
    return card('What you struck as wrong', '<p class="hint">The writer refuses these, and every prompt is told of them. Refused if filed again.</p><div class="rows">' + cs.map(function (c) {
      return setRow('r', '<a href="#body/' + esc(c.subject) + '">' + esc(nameOfBody(c.subject, state)) + '</a>: ' + esc(c.attr) + ' = ' + esc(c.value), (c.why ? '\u201c' + esc(c.why) + '\u201d ' : '') + fmtTime(c.at), setBtn('Take back', 'data-uncorrect="' + esc(c.id) + '"', 's'));
    }).join('') + '</div>', { icon: 'x' });
  }

  // ---- readers
  function setLimits(c) {
    return '<details class="fold"><summary>Limits</summary><div class="g3">' + setField('Reads a day at most', setIn('max_daily_messages', c.max_daily_messages, { num: 1 })) + setField('Gate', setIn('gate', c.gate, { num: 1 }), 'Hundredths') +
      setField('Escalate', setIn('escalate', c.escalate, { num: 1 }), 'Hundredths') + '</div></details>';
  }
  // "12 read today of 200", from the reader's last pass and its daily limit
  function readToday(last, c) { return last && last.read_today != null ? ' ' + esc(String(last.read_today)) + ' read today' + (c && c.max_daily_messages ? ' of ' + esc(String(c.max_daily_messages)) : '') + '.' : ''; }
  function setSeen() { return '<a class="btn s q" href="#capture/read">What it read</a>'; }
  // the people a reader knows by account: who each is, a way to change it, and a way to add one. The map
  // (account to person id) is what is saved; it rides in the hidden box, and the rows are drawn from it
  function personAccounts(map, more) {
    var out = Object.keys(map);
    (more || []).forEach(function (a) { a = String(a).trim(); if (a && out.indexOf(a) < 0) out.push(a); });
    return out;
  }
  function peopleRows(kind, map, accounts, state) {
    if (!accounts.length) return '<p class="hint">No one yet.</p>';
    return '<div class="rows">' + accounts.map(function (a) {
      var id = map[a], seen = !id && kind === 'chat' ? ((state && state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.ship === a; })[0] : null;
      var who = id ? bodyLink(id, state) : seen ? bodyLink(seen.id, state) : '<span class="muted">Nobody yet</span>';
      return setRow('', '<code>' + esc(a) + '</code>', who, setBtn(id || seen ? 'Change' : 'Who is this?', 'data-person-edit="' + esc(a) + '"', 's' + (id || seen ? ' q' : '')));
    }).join('') + '</div>';
  }
  function setPeople(kind, map, more, state) {
    map = obj(map);
    var accounts = personAccounts(map, more);
    return '<div data-people="' + kind + '"><div class="kick">People</div><input type="hidden" name="people" value="' + esc(JSON.stringify(map)) + '" data-was="' + esc(JSON.stringify(map)) + '">' +
      '<div data-people-rows="1" data-accounts="' + esc(JSON.stringify(more || [])) + '">' + peopleRows(kind, map, accounts, state) + '</div>' +
      '<div class="bar"><input class="i" name="people_add" placeholder="' + (kind === 'chat' ? 'A ship, such as ~sampel-palnet' : 'A Telegram user id') + '" aria-label="Add an account" autocomplete="off">' +
      setBtn('Add one', 'data-person-new="' + kind + '"', 's') + '</div></div>';
  }
  function setReader(title, id, sub, on, form, buttons, tail, attrs) {
    return card(title, '<p class="hint">' + sub + '</p><div id="' + id + '" class="form"' + (attrs || '') + '>' + form + '<div class="bar">' + buttons + '</div></div>' + tail,
      { right: setPill(on ? 'Up' : 'Off', on ? 'g' : ''), icon: 'inbox' });
  }
  function setDown(last, text) {
    return last.down && last.down.at ? '<p class="bad">' + text + '</p>' + (last.down.notes || []).map(function (n) { return '<p class="hint">' + esc(n) + '</p>'; }).join('') : '';
  }
  function setTelegram(t, last, state) {
    t = t || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last update ' + esc(String(last.update_id)) + ', ' + fmtTime(last.at) + ' from ' + esc(last.from || '') + ' in ' + esc(last.chat || '') + ': ' + esc(last.outcome || '') + '. Read today: ' + (last.read_today || 0) + '.</p>' + setFold(last);
    if (last.down && last.down.update_id) {
      tail += '<p class="bad">Update ' + esc(String(last.down.update_id)) + ' has waited since ' + fmtTime(last.down.at) + '. The model could not be read. It tries again every five minutes. Fix the model or the key, then wake the reader.</p>' +
        (last.down.notes || []).map(function (n) { return '<p class="hint">' + esc(n) + '</p>'; }).join('') + '<p>' + setBtn('Wake the reader', 'data-wake="1"', 's') + '</p>';
    }
    return setReader('Telegram', 'telegram', 'Messages sent to your bot, read through its webhook.' + readToday(last, t), t.enabled,
      setTog('enabled', t.enabled, 'On') +
      '<div class="f2">' + setField('Bot token', setSecret('token', t.token_set, 'token')) +
      setField('Webhook secret', setSecret('secret', t.secret_set, 'secret'), setBtn('Make one', 'data-make-secret="1"', 's q')) +
      setField('Public address of this ship', setIn('public_url', t.public_url, { ph: 'https://your.ship' })) + setField('Reader model', setIn('model', t.model)) + '</div>' +
      setField('Chats', setIn('chats', (t.chats || []).join(',')), 'Ids, with commas') +
      setPeople('telegram', t.people, (t.chats || []).map(String), state) + setLimits(t),
      setBtn('Save', 'data-save-telegram="1"', 's p') + setBtn('Register the webhook', 'data-webhook="1"', 's') + setBtn('What Telegram holds', 'data-webhook-info="1"', 's') + setSeen() + '<span id="webhook-info" class="hint"></span>', tail);
  }
  // the chat reader: the DMs and channels the ship holds are picked from a search box
  function chatChipText(kind, n) { return kind === 'dms' ? (n ? 'DMs: ' + n + ' picked' : 'DMs: all') : kind === 'channels' ? 'Channels: ' + (n ? n + ' picked' : 'none') : 'People: ' + n; }
  function setChat(c, last, dms, channels, state) {
    c = c || {}; last = last || {}; dms = dms || {}; channels = channels || {};
    chatLists = { dms: dms.items || [], channels: channels.items || [] };
    var counts = { dms: (c.dms || []).length, channels: (c.channels || []).length, people: personAccounts(obj(c.people), (c.dms || []).map(String)).length };
    var chips = '<div class="chips" role="group" aria-label="Lists">' + ['dms', 'channels', 'people'].map(function (k) {
      return '<button type="button" class="chip" data-chat-open="' + k + '" aria-pressed="false">' + chatChipText(k, counts[k]) + '</button>';
    }).join('') + '</div>';
    function pick(kind, what, title, list, held) {
      return '<div data-chat-panel="' + kind + '" hidden><div class="kick">' + title + '</div>' + (kind === 'dms' ? '<p class="hint">None picked means every DM.</p>' : '') + pickedList(kind, list) +
        (held.note ? '<p class="hint">' + esc(held.note) + '</p>'
          : setField('Add a ' + what, '<input class="i" name="' + kind + '-find" placeholder="Type a name or id to filter" autocomplete="off">') + '<ul class="matches" data-matches="' + kind + '"></ul>') + '</div>';
    }
    var tail = '';
    if (last.at) {
      tail += '<p class="hint">Last pass ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' conversations changed' + (last.unpicked ? ' (' + last.unpicked + ' not picked)' : '') + ', ' + (last.changed || 0) + ' messages' + (last.own ? ' (' + last.own + ' of your own left unread)' : '') + '. Read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setFold(last);
    }
    tail += setDown(last, 'The model could not be read ' + fmtTime((last.down || {}).at) + '. The pass stopped there and tries again on the next tick. Fix the model or the key, then read now.');
    return setReader('Chat', 'chat', 'Tlon DMs and channels, read every few minutes.' + readToday(last, c), c.enabled,
      setTog('enabled', c.enabled, 'On') + listsGone(c, last.lists_seen) + chips + pick('dms', 'DM', 'DMs and group DMs', c.dms || [], dms) + pick('channels', 'channel', 'Channels', c.channels || [], channels) +
      '<div data-chat-panel="people" hidden>' + setPeople('chat', c.people, (c.dms || []).map(String), state) + '<p class="hint">A person body with a ship needs no row.</p></div>' +
      setTog('read_own', c.read_own, 'Read what I write too') + setTog('send_dms', c.send_dms, 'Send approved chat messages as DMs', 'Needs the kernel\'s DM marc. Off, the client sends them.') +
      '<div class="f2">' + setField('Look every', setIn('poll_minutes', c.poll_minutes, { num: 1 }), 'Minutes') + setField('Look back at first', setIn('backfill_hours', c.backfill_hours, { num: 1 }), 'Hours') +
      setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-chat="1"', 's p') + setBtn('Read now', 'data-chat-wake="1"', 's') + setSeen(), tail,
      ' data-was-dms="' + esc((c.dms || []).join(',')) + '" data-was-channels="' + esc((c.channels || []).join(',')) + '"');
  }
  function setMail(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last pass ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' threads, ' + (last.changed || 0) + ' messages. Read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setFold(last);
    tail += setDown(last, 'The model could not be read ' + fmtTime((last.down || {}).at) + '. The pass stopped there and tries again on the next tick.');
    return setReader('Mail', 'mail', 'The mail Auspex holds, read every few minutes.' + readToday(last, c), c.enabled,
      setTog('enabled', c.enabled, 'On') + '<div class="f2">' + setField('Look every', setIn('poll_minutes', c.poll_minutes, { num: 1 }), 'Minutes') + setField('Look back at first', setIn('backfill_hours', c.backfill_hours, { num: 1 }), 'Hours') +
      setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-mail="1"', 's p') + setBtn('Read now', 'data-mail-wake="1"', 's') + setSeen(), tail);
  }
  function setRead(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last read ' + fmtTime(last.at) + ': read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setFold(last);
    tail += setDown(last, 'The model could not be read ' + fmtTime((last.down || {}).at) + '. The text waits and is tried again in five minutes.');
    return setReader('Text you hand in', 'read', 'A page from the browser extension, or a note a key sends, goes through the reader like a message.' + readToday(last, c), c.enabled,
      setTog('enabled', c.enabled, 'On') + '<div class="f2">' + setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-read="1"', 's p') + setBtn('Read now', 'data-read-wake="1"', 's') + setSeen(), tail);
  }
  function setBrowsing(c, last, interests) {
    c = c || {}; last = last || {}; interests = interests || {};
    var on = c.enabled !== false, tail = '';
    if (!c.model) tail += '<p class="bad">No zero-retention model yet. Your Armillary vendor names one, or set one above. Until then pages wait on the ship and no model reads them.</p>';
    if (last.pass_at) tail += '<p class="hint">Last pass ' + fmtTime(last.pass_at) + ': ' + (last.unread || 0) + ' new pages, ' + (last.tied || 0) + ' tied to something, ' + (last.sent || 0) + ' read by the model, ' + (last.filed || 0) + ' filed' + (last.trimmed ? ', ' + last.trimmed + ' old texts trimmed' : '') + '.</p>' + setFold(last);
    var topics = (interests.topics || []).map(function (t) { return t.topic; }).filter(Boolean);
    if (topics.length) tail += '<p>Lately you have been into ' + topics.map(esc).join(', ') + ' <span class="hint">(the week to ' + fmtTime(interests.at) + ')</span>.</p>';
    return setReader('Browsing', 'browsing', 'What the browser extension sends. The ship keeps it and asks a zero-retention model only about pages tied to a plan, a todo, a person or a place. Banking and medical sites are never read.', on,
      setTog('enabled', on, 'On') + '<div class="f2">' + setField('Read every', setIn('interval_hours', c.interval_hours, { num: 1 }), 'Hours') + setField('Model', setIn('model', c.model), 'Zero retention only') + '</div>' +
      setField('Also never read', '<textarea class="i" name="exclude" rows="3">' + esc((c.exclude || []).join('\n')) + '</textarea>', 'One site a line'),
      setBtn('Save', 'data-save-browsing="1"', 's p') + setBtn('Read now', 'data-browsing-wake="1"', 's') + '<a class="btn s q" href="#capture/browsing">What it read</a>', tail);
  }
  function setReinsWork(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last pass ' + fmtTime(last.at) + ': read ' + (last.read || 0) + ' sessions, opened ' + (last.created || 0) + ', updated ' + (last.updated || 0) + ', closed ' + (last.closed || 0) + ', left alone ' + (last.ignored || 0) + '. Model calls today: ' + (last.calls_today || 0) + '.</p>' + setFold(last);
    if (last.down) tail += '<p class="bad">The pass stopped ' + fmtTime(last.down.at) + ': ' + esc(last.down.note || '') + '</p>';
    return setReader('Coding work', 'reins-work', 'Your Reins sessions, kept as situations in the coding sphere.', c.enabled !== false,
      setTog('enabled', c.enabled !== false, 'On') + setTog('auto_close', c.auto_close !== false, 'Close a situation when its session is cleared') +
      '<div class="f2">' + setField('Look every', setIn('interval_minutes', c.interval_minutes, { num: 1 }), 'Minutes') + setField('Most model calls a day', setIn('max_daily', c.max_daily, { num: 1 })) +
      setField('Reader model', setIn('model', c.model)) + '</div>',
      setBtn('Save', 'data-save-reins-work="1"', 's p') + setBtn('Read now', 'data-reins-work-wake="1"', 's'), tail);
  }

  // ---- your day
  // a time zone box: the one the ship holds, the browser's, then every name the browser knows
  function zoneOptions(now) {
    var seen = Object.create(null), out = [], browser = '', all = [];
    try { browser = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    try { all = Intl.supportedValuesOf('timeZone'); } catch (e) {}
    [now, browser].concat(all).forEach(function (z) { if (z && !seen[z]) { seen[z] = true; out.push(z); } });
    return '<option value=""' + (now ? '' : ' selected') + '>Not set, so UTC</option>' + out.map(function (z) { return '<option value="' + esc(z) + '"' + (z === now ? ' selected' : '') + '>' + esc(z) + '</option>'; }).join('');
  }
  // two times as one setting: "Quiet 21:00 to 07:00"
  function setSpan(label, a, b) {
    return '<div class="f" role="group" aria-label="' + esc(label) + '"><span class="lbl">' + esc(label) + '</span><span class="pair">' + a + '<span class="sec">to</span>' + b + '</span></div>';
  }
  function setRhythm(rh, g) {
    rh = rh || {}; g = g || {};
    var v = function (n, what) { return setIn(n, rh[n] != null ? String(rh[n]) : '', { ph: 'HH:MM', aria: what }); };
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var zoneField = g.home_zone === undefined ? '' : setField('Time zone', '<select class="i" name="timezone" data-now="' + esc(g.home_zone || '') + '">' + zoneOptions(g.home_zone || '') + '</select>', g.home_zone ? 'Where your times are read and shown.' : '') ;
    var zoneWarn = g.home_zone === '' ? '<p class="bad">No home time zone is set, so every time is read and shown in UTC. An all-day event or a late evening can land on the wrong day. ' +
      (zone ? setBtn('Use ' + esc(zone), 'data-home-zone="' + esc(zone) + '"', 's') : 'Pick one below.') + '</p>' : '';
    return '<div id="rhythm" class="stack">' +
      card('Your hours', zoneWarn + '<p class="hint">Times as HH:MM on your clock. Leave family time blank if you have none.</p><div class="f2">' + zoneField +
        setSpan('Quiet', v('quiet_from', 'Quiet from'), v('quiet_to', 'Quiet to')) + setSpan('Family time', v('family_from', 'Family time from'), v('family_to', 'Family time to')) +
        setSpan('Evening free time', v('evening_from', 'Evening habits from'), v('evening_to', 'Evening habits to')) + setSpan('Weekend free time', v('weekend_from', 'Weekend mornings from'), v('weekend_to', 'Weekend mornings to')) +
        setField('Habits in one window', setIn('per_window', rh.per_window, { num: 1 })) + setField('A young child is under', setIn('young_age', rh.young_age, { num: 1 }), 'Years old') +
        setField('Their share of your time', setIn('young_share', rh.young_share, { num: 1 }), 'Percent') + '</div>', { icon: 'clock' }) +
      card('What it writes for you', '<div class="f2">' + setTog('brief', rh.brief, 'A brief each morning') + setField('At', setIn('brief_at', rh.brief_at, { ph: '07:00' })) +
        setField('News feed', setIn('news_feed', rh.news_feed, { ph: 'Blank for none' }), 'A JSON Feed address') + setField('News topics', setIn('news_topics', rh.news_topics, { ph: 'Blank for none' }), 'Picked headlines end the brief') +
        setTog('week_review', rh.week_review, 'A look back each Sunday', 'At six in the evening.') + '<span></span>' + '<div><span class="lbl">An evening review</span><p class="hint">Leave the time blank for none.</p></div>' + setField('At', setIn('review_at', rh.review_at, { ph: 'Blank for none' })) + '</div>' +
        '<p class="hint">Each brief and each week\'s write-up is kept for your journal, which lattice shows under journal/.</p>', { icon: 'journal' }) +
      '<div class="bar">' + setBtn('Save your day', 'data-save-rhythm="1"', 'p') + '<span class="hint">Nothing changes until you save.</span></div></div>';
  }
  // the habits the ship looks for room for: activities that carry a per-week number, from the state
  function habitsCard(state) {
    var list = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'activity' && rowsAt(b, 'per-week').length; });
    var num = function (b, a, d) { var r = rowsAt(b, a)[0], n = r ? Number(r.value) : NaN; return isNaN(n) ? d : n; };
    return card('Habits it looks for room for', list.length ? '<div class="rows">' + list.map(function (b) {
      return setRow('', bodyLink(b.id, state), esc(String(num(b, 'per-week', 0))) + ' a week, ' + esc(String(num(b, 'minutes', 30))) + ' min.', '');
    }).join('') + '</div>' : '<p class="hint">None yet. Say what you want to do and how often, such as reading three times a week.</p>', { icon: 'job' });
  }
  function setReceived(d) {
    var h = d.health_last || {}, w = d.work_last || {}, nu = d.nudge_last || {}, sent = nu.sent || [], days = d.health_days || 0;
    return card('What reached it, and the nudges', '<dl class="kv"><dt>Health</dt><dd>' + (days ? days + ' day' + (days === 1 ? '' : 's') + ' kept' + (days < 14 ? '. The baseline needs 14' : '') +
      (h.day ? '. Last, ' + esc(h.day) + ': ' + (h.steps != null ? esc(String(h.steps)) + ' steps' : 'no steps') + ', ' + (h.workouts || []).length + ' workout' + ((h.workouts || []).length === 1 ? '' : 's') : '') : 'Nothing from your phone yet') + '</dd>' +
      '<dt>Work</dt><dd>' + (w.day ? esc(w.day) + ': ' + Math.floor((w.active_minutes || 0) / 60) + ' h ' + ((w.active_minutes || 0) % 60) + ' min at the computer' : 'Nothing from your computer yet') + '</dd>' +
      '<dt>Nudges</dt><dd>' + (nu.day ? 'On ' + esc(nu.day) + ': ' + sent.length + ' of 3' : 'Today: none yet') + (sent.length ? '. Last: ' + esc(sent[sent.length - 1].title || '') + ' (' + fmtTime(sent[sent.length - 1].at) + ')' : '') + '</dd></dl>' +
      '<p class="hint">Three nudges a day at most, none in your quiet hours.</p>', { icon: 'cloud' });
  }
  function setCalendars(policy, last) {
    policy = policy || {}; last = last || {};
    return card('Calendars', '<div class="f2">' +
      setField('Put todos in', '<select class="i" id="todo-cal" data-now="' + esc(policy.todo_calendar || '') + '"><option value="">The calendar\'s default</option></select>', 'Todos stay on your ship. Google Calendar and most CalDAV servers do not show them.') +
      setField('Put events in', '<select class="i" id="event-cal" data-now="' + esc(policy.event_calendar || '') + '"><option value="">The calendar\'s default</option></select>') + '</div>' +
      '<p class="hint">Events from every calendar are read.' + (last.at ? ' Last read ' + fmtTime(last.at) + ', ' + (last.events || 0) + ' on the calendar.' : '') + '</p>' +
      '<div class="bar">' + setBtn('Save', 'data-save-cals="1"', 's p') + '</div>', { icon: 'today' });
  }

  // ---- getting around
  function setTravel(t, last) {
    t = t || {}; last = last || {};
    var out = '<p class="hint">Your phone says where it is, and the ship keeps only the latest. It tells you when to leave for an appointment you go to, with Mapbox\'s live traffic, and sends Mapbox the appointment\'s address.</p>' +
      '<div id="travel" class="form">' + setTog('enabled', t.enabled, 'Tell me when to leave') + '<div class="g3">' + setField('Mapbox token', setSecret('token', t.token_set, 'token')) +
      setField('Tell me ahead', setIn('lead_min', t.lead_min, { num: 1, ph: '10' }), 'Minutes') + setField('Spare time', setIn('buffer_min', t.buffer_min, { num: 1, ph: '5' }), 'Minutes to park and walk in') + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-travel="1"', 's p') + setBtn('Look now', 'data-travel-wake="1"', 's') + '</div></div>' +
      '<p class="hint">' + (t.position_at ? 'Your phone last said where you are ' + fmtTime(t.position_at) + '.' : 'Your phone has not said where you are.') + ' Sharing where you are is on <a href="#sharing">Sharing</a>.</p>';
    var n = last.next;
    if (n && n.name) {
      var usual = n.typical_minutes != null && n.minutes >= n.typical_minutes + 3 ? ' (' + n.typical_minutes + ' usual)' : '';
      out += '<p>Next: ' + esc(n.name) + ', ' + fmtTime(n.starts) + ', ' + esc(String(n.minutes)) + ' min with traffic' + esc(usual) + (n.via ? ' via ' + esc(n.via) : '') + ', leave by ' + fmtTime(n.leave_by) + '.' +
        (n.learned_min ? ' Your arrivals there add ' + esc(String(n.learned_min)) + ' min to park.' : '') + '</p>';
      if (n.incident) out += '<p class="hint">On the way: ' + esc(n.incident) + '</p>';
    }
    return card('Time to leave', out + setFold(last), { icon: 'car' });
  }
  function setOutdoors(od, wl, pl) {
    od = od || {}; wl = wl || {}; pl = pl || {};
    return card('Weather and parks', '<p class="hint">The weather for home adds minutes to the time to leave in rain or storms, and the brief names the days an outing\'s weather comes. ' +
      (wl.forecast_at ? 'Forecast ' + fmtTime(wl.forecast_at) + (wl.alerts ? ', ' + wl.alerts + ' alert' + (wl.alerts === 1 ? '' : 's') : '') + '.' : esc(weatherSays(wl.note) || 'No forecast yet.')) +
      (pl.at ? ' Parks ' + fmtTime(pl.at) + ': ' + (pl.near || 0) + ' near, ' + (pl.added || 0) + ' new' + (pl.note ? ' (' + esc(pl.note) + ')' : '') + '.' : '') + '</p>' +
      '<div id="outdoors" class="form"><div class="f2">' + setTog('weather', od.weather !== false, 'Read the weather for home', 'From the National Weather Service.') + setTog('pota', od.pota, 'Parks on the Air') +
      setField('Park location', setIn('pota_location', od.pota_location, { ph: 'US-CO' })) + setField('Within', setIn('pota_radius_km', od.pota_radius_km, { num: 1, ph: '40' }), 'Kilometres') + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-outdoors="1"', 's p') + '</div></div>', { icon: 'cloud' });
  }
  // the flight service has its form on World, with the watches that use it
  function setFlights() { return card('Flights', '<p class="hint">The flight service and its key are set under <a href="#world/watches">World, Watches</a>, beside the flights it looks up.</p>', { icon: 'car' }); }
  function setSearch(sc, sl) {
    sc = sc || {}; sl = sl || {};
    return card('Place lookups', '<p class="hint">Brave Search fills in what a place is missing (address, phone, hours, website), ten at most twice a day, never over your facts. Each lookup sends Brave the place\'s name and your home\'s area, never a person.' +
      (sl.at ? ' Last ' + fmtTime(sl.at) + ': ' + (sl.looked || 0) + ' looked up, ' + (sl.filled || 0) + ' facts, ' + (sl.used || 0) + ' this month' + (sl.note ? ' (' + esc(sl.note) + ')' : '') + '.' : '') + '</p>' +
      '<div id="search" class="form">' + setTog('enabled', sc.enabled, 'Fill in missing addresses, phones and hours') + '<div class="f2">' + setField('Brave Search key', setSecret('api_key', sc.api_key_set, 'key')) +
      setField('At most a month', setIn('monthly_cap', sc.monthly_cap, { num: 1, ph: '500' })) + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-search="1"', 's p') + '</div></div>', { icon: 'place' });
  }

  // ---- jobs
  function setJobs(d) {
    function pass(l, f) { return l.error ? setPill('Failed', 'r') + ' ' + esc(l.error) : f(l); }
    function down(l) { return l.down && (l.down.at || l.down.update_id) ? setPill('Down', 'r') + ' ' : ''; }
    var g = d.generator_last || {}, rc = d.reconcile_last || {}, ex = d.exec_last || {}, tl = d.telegram_last || {}, cl = d.chat_last || {}, ml = d.mail_last || {}, rl = d.read_last || {}, bl = d.browsing_last || {}, kl = d.reins_work_last || {};
    var tv = d.travel_last || {}, tr = tv.next || {}, br = d.brief_last || {}, rv = d.review_last || {}, wl = d.weather_last || {}, pl = d.parks_last || {}, sl = d.search_last || {}, cal = d.calendar_last || {};
    var exMore = (ex.failed || []).map(function (f) { return '<div class="bad">Failed: ' + esc(f.title || f.id || '') + ' <span class="muted">' + esc(f.note || '') + '</span></div>'; }).join('') +
      (ex.missing || []).map(function (m) { return '<div class="bad">The ' + esc(m) + ' desk is not installed. What it would carry out stays approved for another executor.</div>'; }).join('') + setFold(ex);
    var lines = [
      ['Proposals', g.at, g.skipped ? 'Skipped' : pass(g, function (l) { return (l.filed || 0) + ' filed, ' + (l.dropped || 0) + ' dropped'; }), 'data-generate="1"', setFold(g)],
      ['Clean-up', rc.at, (rc.times || 0) + ' time rows fixed, ' + ((rc.activities || []).length ? 'activities made: ' + esc(rc.activities.join(', ')) + ', ' : '') + (rc.people_made || 0) + ' people made, ' + (rc.participants || 0) + ' participants added, ' + (rc.proposed || 0) + ' merges proposed, ' + (rc.merged || 0) + ' merged, ' + (rc.retired || 0) + ' retired, ' + (rc.pruned || 0) + ' pruned', 'data-reconcile="1"'],
      ['Carrying out', ex.at, ex.acted_at ? (ex.claimed || 0) + ' claimed, ' + (ex.sent || 0) + ' sent, ' + (ex.placed || 0) + ' placed, ' + (ex.ticked || 0) + ' todos ticked, ' + (ex.deleted || 0) + ' deleted, ' + (ex.moved || 0) + ' moved, ' + (ex.closed || 0) + ' tasks closed from the calendar, ' + (ex.adopted || 0) + ' todos adopted' : 'Nothing done yet', 'data-exec-wake="1"', exMore],
      ['Calendar', cal.at, (cal.events || 0) + ' events on the calendar' + (cal.acted_at ? ', ' + (cal.made || 0) + ' bodies made, ' + (cal.rows || 0) + ' facts, ' + (cal.cancelled || 0) + ' cancelled' : ''), ''],
      ['Telegram', tl.at, down(tl) + esc(tl.outcome || '') + (tl.read_today ? '. Read today: ' + tl.read_today : ''), 'data-wake="1"', setFold(tl)],
      ['Chat', cl.at, down(cl) + (cl.changed || 0) + ' messages, read ' + (cl.read || 0) + ', filed ' + (cl.filed || 0), 'data-chat-wake="1"', setFold(cl)],
      ['Mail', ml.at, down(ml) + (ml.changed || 0) + ' messages, read ' + (ml.read || 0) + ', filed ' + (ml.filed || 0), 'data-mail-wake="1"', setFold(ml)],
      ['Text you hand in', rl.at, down(rl) + 'Read ' + (rl.read || 0) + ', filed ' + (rl.filed || 0), 'data-read-wake="1"', setFold(rl)],
      ['Coding work', kl.at, down(kl) + 'Read ' + (kl.read || 0) + ', opened ' + (kl.created || 0) + ', closed ' + (kl.closed || 0), 'data-reins-work-wake="1"', setFold(kl)],
      ['Browsing', bl.pass_at, (bl.unread || 0) + ' new pages, ' + (bl.sent || 0) + ' read by the model, ' + (bl.filed || 0) + ' filed', 'data-browsing-wake="1"', setFold(bl)],
      ['Time to leave', tv.at, tr.name ? 'Next: ' + esc(tr.name) + ', leave by ' + fmtTime(tr.leave_by) : 'Nothing to leave for', 'data-travel-wake="1"'],
      ['Daily brief', br.at, br.at ? 'For ' + esc(br.day || '') + ', ' + Object.keys(br.tags || {}).length + ' actions tagged' : '', 'data-brief-wake="1"', setFold(br)],
      ['Week review', rv.at, rv.at ? 'Written' : '', 'data-review-wake="1"'],
      ['Weather', wl.forecast_at, wl.forecast_at ? (wl.alerts || 0) + ' alerts' : esc(weatherSays(wl.note)), ''],
      ['Parks', pl.at, pl.at ? (pl.near || 0) + ' near, ' + (pl.added || 0) + ' new' : '', ''],
      ['Place lookups', sl.at, sl.at ? (sl.looked || 0) + ' looked up, ' + (sl.filled || 0) + ' facts' : '', ''],
    ];
    // a job's dot: red when it failed or is down, green when it has run, grey when it never has
    var trouble = { Proposals: g.error, 'Carrying out': (ex.failed || []).length || (ex.missing || []).length, Telegram: tl.down && tl.down.at, Chat: cl.down && cl.down.at, Mail: ml.down && ml.down.at,
      'Text you hand in': rl.down && rl.down.at, 'Coding work': kl.down };
    return card('Everything that runs on its own', '<div class="scroll">' + thead(['Job', 'Last ran', 'What it did', '']) + lines.map(function (j) {
      return '<tr>' + cell('Job', '<span class="dot ' + (trouble[j[0]] ? 'r' : j[1] ? 'g' : '') + '"></span><b>' + esc(j[0]) + '</b>') + cell('Last ran', j[1] ? when(j[1]) : '<span class="muted">Never</span>') +
        cell('What it did', '<span>' + (j[2] || '<span class="muted">Nothing yet</span>') + (j[4] || '') + '</span>') + cell('', j[3] ? setBtn('Run now', j[3], 's') : '') + '</tr>';
    }).join('') + '</tbody></table></div>', { icon: 'job' });
  }

  // ---- backup
  function setBackup(owners) {
    var del = owners && owners.mode === 'delegate';
    var co = card('Co-owner ships', '<p class="hint">' + (del ? 'This ship is connected as a co-owner to <code>' + esc(owners.primary || '') + '</code>. ' : 'Give other ships you control full owner access to this Orrery. ') + '<a href="#sharing">Manage co-owner ships on Sharing</a>.</p>', { icon: 'share' });
    if (del) {
      return card('Save a copy', '<p class="hint">Saving a copy and putting one back run only on the main ship, <code>' + esc(owners.primary || '') + '</code>.</p>', { id: 'transfer', icon: 'box' }) + co;
    }
    return card('Save a copy', '<p class="hint">Everything this ship holds in one <code>.jam</code> file: bodies, every fact and its history, actions, settings, keys, journals and browsing. Live shares with other ships are left out.</p><div class="bar">' +
      setBtn('Download the copy', 'data-export="1"', 'p') + '</div>', { icon: 'box' }) +
      card('Put a copy back', '<div id="transfer" class="stack"><p class="hint">Pick a file and look inside it first. Putting it back replaces this ship\'s state and rewrites <code>person/me</code> to this ship.</p>' +
        '<input class="i" type="file" name="bundle" accept=".jam,application/octet-stream" aria-label="Copy to put back"><div class="bar">' + setBtn('Look inside', 'data-import-check="1"', 's') + '</div><div id="import-preview"></div></div>', { icon: 'box' }) + co;
  }

  // ---- advanced
  // logTable(entries, filter): the write log, newest first, a hundred rows at most
  function logTable(entries, filter) {
    var all = Array.isArray(entries) ? entries : [], q = String(filter || '').trim().toLowerCase();
    var hits = all.slice().reverse().sort(function (a, b) { var x = String(obj(a).at || ''), y = String(obj(b).at || ''); return x < y ? 1 : x > y ? -1 : 0; }).filter(function (e) {
      e = obj(e);
      return !q || [e.op, e.by, e.why].some(function (x) { return String(x == null ? '' : x).toLowerCase().indexOf(q) >= 0; });
    });
    if (!hits.length) return '<p class="muted">' + (q ? 'Nothing written matches that.' : 'Nothing written yet.') + '</p>';
    return '<div class="scroll">' + thead(['When', 'What', 'Who', 'Came to']) + hits.slice(0, 100).map(function (e) {
      e = obj(e);
      return '<tr>' + cell('When', when(e.at)) + cell('What', esc(e.op == null ? '' : e.op)) + cell('Who', esc(e.by == null ? '' : e.by)) +
        cell('Came to', (e.ok === false ? setPill('Refused', 'r') : setPill('Applied', 'g')) + (e.why ? ' <span class="muted">' + esc(e.why) + '</span>' : '')) + '</tr>';
    }).join('') + '</tbody></table></div>' + (hits.length > 100 ? '<p class="hint">' + (hits.length - 100) + ' more. Type a word to narrow.</p>' : '');
  }
  // the address and the tools the agents' endpoint offers. The count is checked against the tool files in the repo by the page test.
  var AGENT_PATH = '/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/tools';
  var AGENT_TOOLS = ['state', 'body', 'search', 'rows', 'observe', 'retract', 'correct', 'merge', 'act', 'actions', 'resolve', 'rules', 'preferences', 'schema', 'watches', 'brief'];
  var NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  function setAgents() {
    var n = AGENT_TOOLS.length;
    return card('For agents', '<p class="sec">' + (NUMBER_WORDS[n] || String(n)) + ' tools: ' + AGENT_TOOLS.map(esc).join(', ') + '.</p><p class="hint">Their address on this ship: <code id="agent-address">' + esc(AGENT_PATH) + '</code></p>' +
      '<div class="bar">' + setBtn('Copy the address', 'data-copy-address="1"', 's') + '<a class="btn s" href="#sharing/keys">Make a key</a></div>', { icon: 'code' });
  }
  // the text editor for a document: hidden until Edit as text, and the save is the one it always was
  function setEditor(id, doc) {
    return '<div data-edit-box="' + id + '" hidden><textarea class="i json" id="' + id + '" rows="14" aria-label="' + id + '.json">' + esc(JSON.stringify(doc, null, 2)) + '</textarea>' +
      '<div class="bar">' + setBtn('Save ' + id, 'data-save="' + id + '"', 'p') + setBtn('Close', 'data-edit-text="' + id + '"', 's q') + '<span class="hint">Nothing changes until you save.</span></div></div>';
  }
  function setUnread(title, id, hint) {
    return card(title, '<p class="hint">' + hint + '</p><p class="bad">The ' + id + ' could not be read, so it cannot be changed here now. Open this page again to try once more.</p>', { icon: 'code' });
  }
  function kindName(k) { return String(k).charAt(0).toUpperCase() + String(k).slice(1); }
  // each kind as a table of what it can carry, its one-or-several, and the notes the readers are given
  function setSchema(schema) {
    var hint = 'What each kind of thing can carry, and the kinds and attributes the readers know.';
    if (!schema || typeof schema !== 'object') return setUnread('Schema', 'schema', hint);
    var kinds = obj(schema.kinds), multi = Array.isArray(schema.multi) ? schema.multi : [], pay = obj(schema.payloads);
    var names = Object.keys(kinds).concat(Object.keys(pay).length ? ['actions'] : []);
    var panels = names.map(function (k, i) {
      var rows;
      if (k === 'actions' && !kinds.actions) {
        rows = [];
        Object.keys(pay).forEach(function (a) { Object.keys(obj(pay[a])).forEach(function (f) {
          var t = String(pay[a][f]), cut = t.indexOf(': ');
          rows.push([a + ': ' + f, cut > 0 && cut < 10 ? t.slice(0, cut) : '', cut > 0 && cut < 10 ? t.slice(cut + 2) : t]);
        }); });
      } else {
        var kd = obj(kinds[k]), notes = obj(kd.notes);
        rows = (Array.isArray(kd.attrs) ? kd.attrs : []).map(function (a) { return [a, multi.indexOf(a) >= 0 ? 'Several' : 'One', notes[a] || '']; });
      }
      return '<div data-schema-panel="' + esc(k) + '"' + (i ? ' hidden' : '') + '><div class="scroll">' + thead(['Attribute', 'Holds', 'Notes for the readers']) + rows.map(function (r) {
        return '<tr>' + cell('Attribute', esc(r[0])) + cell('Holds', esc(r[1])) + cell('Notes for the readers', '<span class="sec">' + esc(r[2]) + '</span>') + '</tr>';
      }).join('') + '</tbody></table></div></div>';
    }).join('');
    return card('Schema', '<p class="hint">' + hint + '</p><div class="chips" role="group" aria-label="Kinds">' + names.map(function (k, i) {
      return '<button type="button" class="chip" data-schema-kind="' + esc(k) + '" aria-pressed="' + (i === 0) + '">' + esc(kindName(k)) + '</button>';
    }).join('') + '</div>' + panels + '<hr><div data-edit-view="schema">' + setBtn('Edit as text', 'data-edit-text="schema"', 's') + '</div>' + setEditor('schema', schema), { icon: 'code' });
  }
  function setPolicy(policy) {
    var hint = 'What is approved without asking, what is pushed, how long old facts are kept, and the rules.';
    if (!policy || typeof policy !== 'object') return setUnread('Policy', 'policy', hint);
    return card('Policy', '<p class="hint">' + hint + '</p><div data-edit-view="policy"><pre>' + esc(JSON.stringify(policy)) + '</pre><div class="bar">' + setBtn('Edit as text', 'data-edit-text="policy"', 's') + '</div></div>' + setEditor('policy', policy), { icon: 'code' });
  }

  // settingsTab(tab, doc, owners): one group of Settings, from the ship's /settings answer
  function settingsTab(tab, doc, owners, state) {
    doc = obj(doc);
    var out;
    if (tab === 'rules') {
      out = setAuto(doc.policy) + '<div id="rules-slot">' + setRules(doc.policy, state) + '</div><div id="templates-slot">' + setTemplates(null) + '</div><div data-state-slot="struck" style="display:contents">' + setStruck(doc.corrections, state) + '</div>' + setWhyNo(doc.reasons) + setPush(doc.policy);
    } else if (tab === 'readers') {
      var l = obj(doc.chat_lists);
      out = setTelegram(doc.telegram, doc.telegram_last, state) + setChat(doc.chat, doc.chat_last, l.dms, l.channels, state) + setMail(doc.mail, doc.mail_last) + setBrowsing(doc.browsing, doc.browsing_last, doc.browsing_interests) + setRead(doc.read, doc.read_last) + setReinsWork(doc.reins_work, doc.reins_work_last);
    } else if (tab === 'day') {
      out = setRhythm(doc.rhythm, doc.generator) + setReceived(doc) + '<div data-state-slot="habits">' + (state ? habitsCard(state) : '') + '</div>' + setCalendars(doc.policy, doc.calendar_last);
    } else if (tab === 'around') {
      out = setTravel(doc.travel, doc.travel_last) + setOutdoors(doc.outdoors, doc.weather_last, doc.parks_last) + setSearch(doc.search, doc.search_last) + setFlights();
    } else if (tab === 'jobs') {
      out = setJobs(doc);
    } else if (tab === 'backup') {
      out = setBackup(owners);
    } else if (tab === 'advanced') {
      out = setSchema(doc.schema) + setPolicy(doc.policy) + setAgents() +
        card('What was written', '<label class="f">Narrow by a word<input class="i" data-search="log" placeholder="A name, a reader or a reason" autocomplete="off"></label><div id="log-rows"><p class="hint">Reading the log&hellip;</p></div>' +
          '<p class="hint">The last 500 writes, newest first.</p>', { icon: 'rule' }) +
        (obj(owners).local_version != null ? '<p class="hint">Orrery version ' + esc(String(owners.local_version)) + '</p>' : '');
    } else {
      tab = 'assistant';
      out = setPause(doc.rhythm) + setGenerator(doc) + setPrefs(doc.schema, doc.reasons) + setTally(doc.tally);
    }
    return '<div class="stack" data-settings-tab="' + tab + '">' + out + '</div>';
  }

  // the page keeps what was typed and not saved: a draft is a field whose
  // value is not the one it was drawn with. fields: [{ key, now, was }]
  function draftsOf(fields) {
    var out = {};
    (fields || []).forEach(function (f) { if (JSON.stringify(f.now) !== JSON.stringify(f.was)) out[f.key] = f.now; });
    return out;
  }
  // draftsApply(drafts, fields): what to put back on a page just drawn.
  // fields: [{ key, was }]. A key that is no longer drawn, or already
  // holds the draft, is left alone.
  function draftsApply(drafts, fields) {
    var out = [];
    (fields || []).forEach(function (f) {
      if (!Object.prototype.hasOwnProperty.call(drafts || {}, f.key)) return;
      if (JSON.stringify(drafts[f.key]) !== JSON.stringify(f.was)) out.push({ key: f.key, value: drafts[f.key] });
    });
    return out;
  }
  // draftsDrop(drafts, saved): the drafts without those a save sent as they
  // stand. What was typed after the save differs from it, and is kept.
  function draftsDrop(drafts, saved) {
    var out = {};
    Object.keys(drafts || {}).forEach(function (k) { if (!saved || !(k in saved) || JSON.stringify(saved[k]) !== JSON.stringify(drafts[k])) out[k] = drafts[k]; });
    return out;
  }
  Object.assign(render, { agentTools: AGENT_TOOLS, agentPath: AGENT_PATH, habitsCard: habitsCard, peopleRows: peopleRows, settingsTab: settingsTab, logTable: logTable, setRules: setRules, setTemplates: setTemplates, setReins: setReins, draftsOf: draftsOf, draftsApply: draftsApply, draftsDrop: draftsDrop, policyWith: policyWith, ruleFrom: ruleFrom, templateRows: templateRows, stepOut: stepOut, templateFrom: templateFrom, templateId: templateId, templateForm: templateForm });

  if (typeof module !== 'undefined' && module.exports) { module.exports = render; }
  if (typeof document === 'undefined') { return; }

  // ---- the app ----

  // ---- the graph: a relationship diagram, flat, centred on one body
  // (the owner, until another is tapped), each line labelled with what
  // it is. A force layout places the rest: bodies push apart, a line
  // pulls its ends together. Drag moves the diagram, a pinch or the
  // wheel zooms it, a tap on a body centres on it. Positions live across
  // refreshes so the beacon's redraw does not scatter what the owner was
  // looking at, and it is drawn only while something moves. Its colours
  // are the page's own, so it reads in dark mode too.
  // ponytail: the repulsion is every pair, fine to a thousand bodies;
  // a grid when it shows.
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var graphPos = Object.create(null), graphView = { zoom: 1, px: 0, py: 0, picked: null, focus: null, past: false, hidden: Object.assign({}, DEFAULT_HIDDEN), touching: 0 }, graphTimer = null, graphState = null, graphResize = null;
  function palette() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, dflt) { return (cs.getPropertyValue(name) || '').trim() || dflt; }
    return { ink: v('--ink', '#101541'), muted: v('--muted', '#6b6f80'), card: v('--card', '#ffffff') };
  }
  function mountGraph(state) {
    graphState = state;
    var canvas = document.getElementById('graph');
    if (!canvas) return;
    var pane = document.getElementById('graph-pane'), find = document.getElementById('graph-find'), pastBox = document.getElementById('graph-past'), kindBoxes = document.querySelectorAll('[data-kind]'), aloneEl = document.getElementById('graph-alone');
    pastBox.checked = graphView.past;
    Array.prototype.forEach.call(kindBoxes, function (b) { b.checked = !graphView.hidden[b.dataset.kind]; });
    // the pane lists every connection, events too, whatever the diagram shows
    var g = graphOf(state, graphView.past, graphView.hidden), full = graphOf(state, graphView.past), ctx = canvas.getContext('2d');
    var alone = g.all.length - g.nodes.length;
    if (aloneEl) aloneEl.textContent = alone ? alone + ' with no connection: find them by name' : '';
    var at = Object.create(null), added = 0;
    g.nodes.forEach(function (n, i) {
      at[n.id] = i;
      var p = graphPos[n.id];
      if (!p || p.z !== undefined) {
        var t = i * 2.399, r = 40 + 30 * Math.sqrt(i);
        graphPos[n.id] = { x: r * Math.cos(t), y: r * Math.sin(t), vx: 0, vy: 0 };
        added += 1;
      }
      n.p = graphPos[n.id];
    });
    Object.keys(graphPos).forEach(function (id) { if (at[id] === undefined) delete graphPos[id]; });
    if (!graphView.focus || at[graphView.focus] === undefined) graphView.focus = at[g.me] !== undefined ? g.me : null;
    // a refresh that brought no new body leaves the layout as it lies
    var hot = 220, steps = added ? 0 : hot, drag = null, moved = false, proj = [], frames = 0, touchy = coarse;
    function step() {
      if (steps >= hot) return;
      steps += 1;
      var k = 0.02 * (1 - steps / hot) + 0.002, i, j;
      for (i = 0; i < g.nodes.length; i++) {
        var a = g.nodes[i].p;
        for (j = i + 1; j < g.nodes.length; j++) {
          var b = g.nodes[j].p, dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 1, f = 9000 / d2;
          if (f > 40) f = 40;
          var d = Math.sqrt(d2);
          dx = dx / d * f; dy = dy / d * f;
          a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
        }
        a.vx -= a.x * 0.01; a.vy -= a.y * 0.01;
      }
      g.edges.forEach(function (e) {
        var a = g.byId[e.from].p, b = g.byId[e.to].p, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, f = (d - 90) * 0.02;
        dx = dx / d * f; dy = dy / d * f;
        a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
      });
      g.nodes.forEach(function (n) {
        var p = n.p;
        p.x += p.vx * k * 10; p.y += p.vy * k * 10;
        p.vx *= 0.6; p.vy *= 0.6;
      });
      // the body in focus is drawn to the centre, and the rest settle round it
      var fp = graphView.focus && g.byId[graphView.focus] && g.byId[graphView.focus].p;
      if (fp) { fp.x *= 0.7; fp.y *= 0.7; fp.vx = 0; fp.vy = 0; }
    }
    function size() {
      var w = canvas.clientWidth || 600, h = canvas.clientHeight || 480, dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      return { w: w, h: h, dpr: dpr };
    }
    // the farthest body from the centre sets the scale, so the whole
    // diagram fits the canvas at zoom 1 on any screen
    function scaleOf(s) {
      var R = 60;
      g.nodes.forEach(function (n) { var d = Math.sqrt(n.p.x * n.p.x + n.p.y * n.p.y); if (d > R) R = d; });
      return graphView.zoom * Math.min(s.w, s.h) * 0.45 / R;
    }
    function project(p, s, scale) { return { x: s.w / 2 + graphView.px + p.x * scale, y: s.h / 2 + graphView.py + p.y * scale }; }
    // a label with a halo of the canvas's own colour, readable over lines,
    // put at the first of its places that no label drawn before covers; a
    // label with no free place is left out, unless it must be drawn
    var boxes = [], room = { w: 0, h: 0 };
    function label(text, spots, font, color, c, must) {
      ctx.font = font;
      var w = ctx.measureText(text).width, h = 14, at = null;
      for (var i = 0; i < spots.length && !at; i++) {
        var x = spots[i][0], y = spots[i][1], free = x >= 2 && x + w <= room.w - 2 && y - h >= 0 && y + 3 <= room.h;
        for (var j = 0; j < boxes.length && free; j++) {
          var b = boxes[j];
          if (x < b[0] + b[2] && x + w > b[0] && y - h + 3 < b[1] + b[3] && y + 3 > b[1]) free = false;
        }
        if (free) at = spots[i];
      }
      if (!at) { if (!must) return; at = spots[0]; }
      boxes.push([at[0], at[1] - h + 3, w, h]);
      ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = c.card; ctx.strokeText(text, at[0], at[1]);
      ctx.fillStyle = color; ctx.fillText(text, at[0], at[1]);
    }
    function draw() {
      var s = size(), scale = scaleOf(s), c = palette();
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
      proj = g.nodes.map(function (n) { return project(n.p, s, scale); });
      var focus = graphView.focus, pickedEdge = graphView.picked && graphView.picked.attr ? graphView.picked : null;
      var near = Object.create(null);
      if (focus) g.edges.forEach(function (e) { if (e.from === focus) near[e.to] = true; if (e.to === focus) near[e.from] = true; });
      // a line's words are drawn where they fit: every line of a small
      // diagram, the lines at the body in focus when there are few, and
      // all of them close up
      var close = graphView.zoom >= 1.8, words = [], lit0 = 0;
      g.edges.forEach(function (e) { if (e.from === focus || e.to === focus) lit0 += 1; });
      var sayAll = g.edges.length <= 40, sayLit = lit0 <= 12;
      g.edges.forEach(function (e) {
        var a = proj[at[e.from]], b = proj[at[e.to]];
        var lit = pickedEdge === e || e.from === focus || e.to === focus;
        ctx.globalAlpha = lit ? 0.9 : (focus ? 0.2 : 0.4);
        ctx.strokeStyle = lit ? c.ink : c.muted;
        ctx.lineWidth = lit ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (close || sayAll || pickedEdge === e || (lit && sayLit)) words.push([edgeWord(e.attr), 0, 0, lit, e]);
      });
      ctx.globalAlpha = 1;
      g.nodes.forEach(function (n, i) {
        var p = proj[i], ev = !!EVENT_KINDS[n.kind], r = (ev ? 4 : 6 + Math.min(n.degree, 10) * 0.4) * Math.min(1.6, Math.sqrt(graphView.zoom)) + (n.id === focus ? 3 : 0);
        ctx.globalAlpha = focus && n.id !== focus && !near[n.id] ? 0.35 : 1;
        ctx.fillStyle = n.closed ? c.muted : (KIND_COLORS[n.kind] || c.muted);
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        if (n.id === focus || (graphView.picked && graphView.picked.id === n.id)) { ctx.lineWidth = 2.5; ctx.strokeStyle = c.ink; ctx.stroke(); }
        n.r = r;
      });
      ctx.globalAlpha = 1;
      boxes = []; room = { w: s.w, h: s.h };
      // names first, the body in focus before the rest, then the lines'
      // words in the room that is left
      var nearCount = Object.keys(near).length, named = [];
      g.nodes.forEach(function (n, i) {
        var ev = !!EVENT_KINDS[n.kind];
        // people, places, things and orgs are few, and always named where
        // there is room; an event only near the focus or close up
        if (n.id === focus || !ev || (near[n.id] && nearCount <= 25) || graphView.zoom >= 2.2) named.push(i);
      });
      named.sort(function (i, j) { return (g.nodes[j].id === focus) - (g.nodes[i].id === focus); });
      named.forEach(function (i) {
        var n = g.nodes[i], p = proj[i], t = n.name.length > 28 ? n.name.slice(0, 27) + '\u2026' : n.name, font = (n.id === focus ? 'bold ' : '') + '12px system-ui';
        ctx.font = font;
        var w = ctx.measureText(t).width;
        label(t, [[p.x + n.r + 3, p.y + 4], [p.x - n.r - 3 - w, p.y + 4], [p.x - w / 2, p.y - n.r - 4], [p.x - w / 2, p.y + n.r + 13]],
          font, focus && n.id !== focus && !near[n.id] ? c.muted : c.ink, c, n.id === focus);
      });
      words.forEach(function (wd) {
        var e = wd[4], a = proj[at[e.from]], b = proj[at[e.to]], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d * 12, ny = dx / d * 12;
        ctx.font = '11px system-ui';
        var w = ctx.measureText(wd[0]).width, spots = [];
        [0.5, 0.35, 0.65].forEach(function (t) {
          var mx = a.x + dx * t - w / 2, my = a.y + dy * t + 4;
          spots.push([mx, my], [mx + nx, my + ny], [mx - nx, my - ny]);
        });
        label(wd[0], spots, '11px system-ui', wd[3] ? c.ink : c.muted, c, pickedEdge === e);
      });
    }
    // a frame is drawn while the layout settles or a hand is on it, and
    // twice after anything else moved it; then it rests
    function wake() { frames = 2; if (!graphTimer) graphTimer = requestAnimationFrame(loop); }
    function loop() {
      graphTimer = null;
      var settling = steps < hot;
      step();
      draw();
      if (frames > 0) frames -= 1;
      if (settling || graphView.touching || frames > 0) graphTimer = requestAnimationFrame(loop);
    }
    // a finger is wider than a cursor, so a touch reaches farther
    function hit(x, y) {
      var best = null, bd = touchy ? 24 : 12;
      g.nodes.forEach(function (n, i) { var p = proj[i], d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = n; } });
      if (best) return best;
      var be = null, ed = touchy ? 14 : 8;
      g.edges.forEach(function (e) {
        var a = proj[at[e.from]], b = proj[at[e.to]];
        var l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y); if (!l2) return;
        var t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2));
        var d = Math.hypot(a.x + t * (b.x - a.x) - x, a.y + t * (b.y - a.y) - y);
        if (d < ed) { ed = d; be = e; }
      });
      return be;
    }
    // a body picked is centred on, when it is on the diagram; a line
    // picked is only lit
    function pick(what) {
      graphView.picked = what;
      if (what && !what.attr && at[what.id] !== undefined && graphView.focus !== what.id) {
        graphView.focus = what.id; graphView.px = 0; graphView.py = 0;
        steps = Math.min(steps, hot / 2);
      }
      if (!what) pane.innerHTML = emptyPane();
      else pane.innerHTML = what.attr ? edgePane(what, g) : nodePane(full.byId[what.id] || what, full);
      wake();
    }
    // pointer events carry mouse, pen and touch alike: one pointer moves
    // the diagram, two pinch it about their midpoint, a touch that did
    // not move picks
    var pts = Object.create(null), pinch = null;
    function pos(ev) { var r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
    function held() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
    function spread(t) { return Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1; }
    function mid(t) { return { x: (t[0].x + t[1].x) / 2, y: (t[0].y + t[1].y) / 2 }; }
    // zoom about a point on the canvas: what is under it stays under it
    function zoomAbout(z, x, y, z0, px0, py0) {
      z = Math.max(0.3, Math.min(8, z));
      var w = canvas.clientWidth || 600, h = canvas.clientHeight || 480;
      var ax = x - w / 2 - px0, ay = y - h / 2 - py0;
      graphView.px = px0 + ax - ax * z / z0; graphView.py = py0 + ay - ay * z / z0;
      graphView.zoom = z;
    }
    canvas.onpointerdown = function (ev) {
      touchy = ev.pointerType !== 'mouse';
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* a pointer the page did not see start */ }
      pts[ev.pointerId] = pos(ev);
      var t = held();
      graphView.touching = t.length;
      if (t.length === 1) { drag = t[0]; moved = false; }
      else { pinch = { d: spread(t), zoom: graphView.zoom, mid: mid(t), px: graphView.px, py: graphView.py }; drag = null; moved = true; }
      wake();
    };
    canvas.onpointermove = function (ev) {
      if (!pts[ev.pointerId]) return;
      var p = pos(ev);
      pts[ev.pointerId] = p;
      var t = held();
      if (pinch && t.length >= 2) {
        var m = mid(t);
        zoomAbout(pinch.zoom * spread(t) / pinch.d, pinch.mid.x, pinch.mid.y, pinch.zoom, pinch.px, pinch.py);
        graphView.px += m.x - pinch.mid.x; graphView.py += m.y - pinch.mid.y;
      } else if (drag) {
        var dx = p.x - drag.x, dy = p.y - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > (touchy ? 8 : 3)) moved = true;
        if (moved) { graphView.px += dx; graphView.py += dy; }
        drag = p;
      }
      wake();
    };
    function lift(ev) {
      var p = pts[ev.pointerId];
      if (!p) return;
      delete pts[ev.pointerId];
      var t = held();
      graphView.touching = t.length;
      if (t.length < 2) pinch = null;
      if (!t.length) { if (ev.type === 'pointerup' && drag && !moved) pick(hit(p.x, p.y)); drag = null; }
      else drag = t[0];
      wake();
    }
    canvas.onpointerup = canvas.onpointercancel = lift;
    canvas.onwheel = function (ev) { ev.preventDefault(); var p = pos(ev); zoomAbout(graphView.zoom * (ev.deltaY > 0 ? 0.9 : 1.1), p.x, p.y, graphView.zoom, graphView.px, graphView.py); wake(); };
    canvas.ondblclick = function () { graphView.zoom = 1; graphView.px = 0; graphView.py = 0; wake(); };
    pane.onclick = function (ev) {
      var a = ev.target.closest('[data-pick]'); if (!a) return;
      ev.preventDefault(); var n = full.byId[a.dataset.pick]; if (n) pick(n);
    };
    find.oninput = function () {
      var q = find.value.trim().toLowerCase(); if (!q) return;
      var n = full.all.filter(function (n) { return n.name.toLowerCase().indexOf(q) >= 0 || n.id.indexOf(q) >= 0; })[0];
      if (n) pick(n);
    };
    pastBox.onchange = function () { graphView.past = pastBox.checked; unmountGraph(); mountGraph(graphState); };
    Array.prototype.forEach.call(kindBoxes, function (b) {
      b.onchange = function () {
        if (b.checked) delete graphView.hidden[b.dataset.kind]; else graphView.hidden[b.dataset.kind] = true;
        unmountGraph(); mountGraph(graphState);
      };
    });
    unmountGraph();
    var resizeTimer = null;
    graphResize = function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(wake, 80); };
    window.addEventListener('resize', graphResize);
    if (graphView.picked) { var again = graphView.picked.attr ? null : full.byId[graphView.picked.id]; pick(again || null); }
    else pick(null);
    wake();
  }
  function unmountGraph() {
    if (graphTimer) cancelAnimationFrame(graphTimer);
    graphTimer = null;
    if (graphResize) { window.removeEventListener('resize', graphResize); graphResize = null; }
  }
  var view = document.getElementById('view');
  var statusEl = document.getElementById('status');
  var countEl = document.getElementById('inbox-count');
  var dumpCountEl = document.getElementById('dump-count');
  var ownerBadgeEl = document.getElementById('owner-badge');
  var ownerBannerEl = document.getElementById('owner-banner');
  var ownerInfo = null;
  var dumpPollTimer = null;
  var lastRev = null;
  var minted = null;
  var pendingImport = null;

  function renderOwnerChrome(ow) {
    var could = mayWrite(ownerInfo);
    ownerInfo = ow || null;
    if (ownerBadgeEl) {
      if (ow && ow.mode === 'delegate' && ow.primary) {
        ownerBadgeEl.textContent = 'via ' + ow.primary;
        ownerBadgeEl.hidden = false;
      } else {
        ownerBadgeEl.textContent = '';
        ownerBadgeEl.hidden = true;
      }
    }
    if (ownerBannerEl) {
      var bn = ownerBanner(ow);
      ownerBannerEl.innerHTML = bn.html;
      ownerBannerEl.className = 'owner-banner' + (bn.warn ? ' warn' : '');
      ownerBannerEl.hidden = !bn.html;
    }
    applyWriteState();
    if (!could && mayWrite(ownerInfo)) refresh();
  }
  function loadOwners() {
    return api('/owners').then(function (ow) { renderOwnerChrome(ow); return ow; }).catch(function () { return ownerInfo; });
  }
  function resetAfterModeChange() {
    lastState = null; lastRev = null; seen = Object.create(null); extrasHeld = null; extrasAt = 0; extrasP = null; dirty = false; tabCache.clear();
  }

  function say(msg, bad) { statusEl.textContent = msg; statusEl.className = 'status' + (bad ? ' bad' : ''); }
  function oops(e) { say(e.message, true); }
  function api(path, opts) {
    return fetch(API + path, Object.assign({ cache: 'no-store' }, opts || {})).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          // a refusal relayed from Telegram carries its description, not an error
          var e = new Error(d.error || d.description || ('http ' + r.status));
          e.status = r.status;
          throw e;
        });
      }
      return r.json();
    });
  }
  function post(path, bodyObj, method) {
    return api(path, { method: method || 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(bodyObj) });
  }

  // drawn: the view the page shows, so a refresh can tell a redraw of
  // it from a move to another. seen: each view's last answer, so a view
  // visited before draws at once while its fresh answer comes (each
  // request costs the owner's ship seconds). Settings and keys are never
  // drawn from it: their forms save whole documents, and a stale one
  // saved would undo a newer change.
  var refreshing = false, again = false, drawn = '', seen = Object.create(null), seenAt = Object.create(null), lastState = null;
  // tokenOf(route): the address down to the tab and the old view name, which a late answer is checked against
  function tokenOf(r) { return r.area + '/' + r.tab + '/' + (r.id || '') + '/' + r.name; }
  function viewNow() {
    var r = route(location.hash), name = r.name;
    return { r: r, name: name, here: name + ' ' + (r.id || ''), token: tokenOf(r), cached: name !== 'settings' && name !== 'keys' && name !== 'sharing' && name !== 'dump' && name !== 'journal' };
  }
  function updateDumpBadge(dumps) {
    if (!dumpCountEl || !Array.isArray(dumps)) return;
    var n = dumps.filter(function (d) { return d.status === 'needs_target' || d.status === 'processing'; }).length;
    dumpCountEl.textContent = n ? String(n) : '';
  }
  function dumpListsEditing() {
    var slot = document.getElementById('dump-lists');
    if (!slot) return false;
    var ae = document.activeElement;
    if (ae && slot.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) return true;
    return false;
  }
  function scheduleDumpPoll(dumps) {
    if (dumpPollTimer) { clearTimeout(dumpPollTimer); dumpPollTimer = null; }
    if (!Array.isArray(dumps) || !dumps.some(function (d) { return d.status === 'processing'; })) return;
    if (viewNow().name !== 'dump') return;
    dumpPollTimer = setTimeout(function () {
      dumpPollTimer = null;
      if (viewNow().name !== 'dump') return;
      api('/dumps').then(function (list) {
        updateDumpBadge(list);
        var slot = document.getElementById('dump-lists');
        // M1: never clobber a clarification form while the owner is typing or picking
        if (slot && !dumpListsEditing() && !dirty) slot.innerHTML = dumpLists(list, lastState);
        scheduleDumpPoll(list);
      }).catch(function () {});
    }, 3000);
  }
  // one view drawn from its answer, through show, which may hold it. Each
  // area draws its own screens: DRAW[area](v, d, show), set in the area's
  // block at the end of the app. d is the list of answers needs() asked for,
  // or the one answer when it asked for one.
  var DRAW = {};
  // on a phone the tab strip scrolls: bring the open tab into it
  function showTab() {
    document.querySelectorAll('.tabs a[aria-current=page]').forEach(function (a) {
      var bar = a.parentNode; bar.scrollLeft = a.offsetLeft - bar.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
    });
  }
  function drawView(v, d, show) {
    if (v.name !== 'wgraph') unmountGraph();
    if (v.name !== 'settings') pendingImport = null;
    if (v.name !== 'dump' && dumpPollTimer) { clearTimeout(dumpPollTimer); dumpPollTimer = null; }
    var f = DRAW[v.r.area];
    var did = f ? f(v, d, show) : show('<p class="muted">Nothing here yet.</p>');
    showTab();
    return did;
  }
  // a move to a view seen before draws it from what was seen, at once
  function drawSeen(v) {
    if (v.here === drawn || !v.cached || !seen[v.here]) return;
    // the tab cache answers while its rev holds; else the last answer seen
    var held = tabCache.get(v.token, lastRev);
    drawView(v, held === undefined ? seen[v.here] : held, function (html) { paint(html, v); return true; });
  }
  // the state: with the rev drawn already the ship answers "same" when
  // nothing moved since, and the state already held stands
  // what every answer with the state in it leaves behind, whichever screen asked
  function keepState(s) {
    if (!s || s === lastState) return;
    var cold = !lastState;
    lastState = s;
    if (typeof s.rev === 'number') lastRev = String(s.rev);
    countEl.textContent = yesCount(s) || '';
    drawAccount();
    // the state answers the bodies, inbox and spheres views alike
    seen['bodies '] = s; seen['inbox '] = s; seen['spheres '] = s;
    fillStateSlots(cold);
  }
  function freshState() {
    var had = lastState;
    var rev = had && typeof had.rev === 'number' ? '?rev=' + had.rev : '';
    return api('/state' + rev).then(function (s) { return s && s.same ? had : s; });
  }
  // the explorer's every action, and GET /explore (the parts' records,
  // a week of verdicts, the trail), read at most every five minutes: the
  // beacon moves on every fact, and each request costs the ship seconds
  var EXTRAS_MS = 300000;
  var extrasHeld = null, extrasAt = 0, extrasP = null;
  function exploreExtras() {
    if (extrasHeld && Date.now() - extrasAt < EXTRAS_MS) return Promise.resolve(extrasHeld);
    // both paths ask here, and a pair already out is shared
    if (extrasP) return extrasP;
    extrasP = Promise.all([api('/actions?status=all'), api('/explore')]).then(function (d) { extrasP = null; extrasHeld = d; extrasAt = Date.now(); return d; }, function (e) { extrasP = null; throw e; });
    return extrasP;
  }
  // the facts card's last answer, and a new one asked for on a press
  var factsHeld = null;
  function fetchFacts() {
    var slot = document.getElementById('facts-rows');
    if (slot) slot.innerHTML = '<p class="muted">Reading the facts\u2026</p>';
    api('/rows?' + factsQuery(factsFilter, undefined, lastState)).then(function (a) { factsHeld = a; })
      .catch(function (e) { factsHeld = { error: String(e.message || e) }; })
      .then(function () { var el = document.getElementById('facts-rows'); if (el) el.innerHTML = factsRows(factsHeld, lastState, worldSphere); });
  }
  // the explorer's filters redraw its rows from the answer held; a new
  // kind redraws its controls too. Nothing is fetched
  function redrawExplore(whole) {
    var st = drawnState(), el = document.getElementById(whole ? 'explore-table' : 'explore-rows');
    if (st && el) el.outerHTML = whole ? exploreTable(st, exploreFilter) : exploreRows(st, exploreFilter);
  }
  // the old screen stands under the new tab until the ship answers: it is
  // dimmed, and said to be on its way, until what is asked for is drawn
  // paint(html, v): the one place the screen is replaced. The tab bar stands
  // under the title of the new drawing, and a drawing with no title gets its area's
  function paint(html, v) {
    var at = document.activeElement, had = tabsEl.contains(at), left = tabsEl.scrollLeft;
    view.innerHTML = html; drawn = v.here; drawnArea = v.r.area;
    view.classList.toggle('railed', v.r.area === 'settings');
    var h = view.querySelector('h1'), a = AREAS.filter(function (x) { return x.id === v.r.area; })[0];
    if (!h) { view.insertAdjacentHTML('afterbegin', '<div class="bar"><h1>' + esc(a.label) + '</h1></div>'); h = view.querySelector('h1'); }
    (h.closest('.bar') || h).after(tabsEl);
    tabsEl.scrollLeft = left;
    if (had) at.focus({ preventScroll: true });
  }
  // a move to another area shows its title and tabs at once, before the ship answers
  var drawnArea = '';
  function openArea(v) { if (drawnArea !== v.r.area && drawn !== v.here) { paint('<p class="wait"><span class="wait-dot" aria-hidden="true"></span>Asking the ship</p>', v); drawn = ''; } }
  // stillWaits: does the state not show the owner's own move yet?
  function stillWaits(s, before, gone, here) {
    var has = function (id) { return (s.bodies || []).some(function (x) { return x.id === id; }); };
    return gone ? gone.some(has) : here ? !has(here) : s.rev === before;
  }
  function markBusy(here) { if (refreshing && drawn !== here) view.setAttribute('aria-busy', 'true'); else view.removeAttribute('aria-busy'); }
  function refresh(force) {
    var v = viewNow();
    drawChrome(v.r);
    if (v.name !== 'keys') minted = null;
    // an answer still out for another view does not hold a move
    if (refreshing) { again = true; drawSeen(v); openArea(v); markBusy(v.here); return; }
    if (keepForm(dirty, fieldFocused(), v.here === drawn) && !force) { say('not refreshed: a form holds unsaved changes'); return; }
    refreshing = true;
    // the fetches take seconds on a busy ship, and the owner may start
    // typing meanwhile: what was typed on this same view outlives the
    // refresh (a schema edit was lost so, 2026-09-25)
    var mark = edits, held = false;
    function show(html) {
      if ((edits !== mark || graphView.touching) && v.here === drawn) { held = true; say('not refreshed: a form holds unsaved changes'); return false; }
      // the button or link the keyboard is on is replaced too: its twin takes the focus
      var at = v.here === drawn && view.contains(document.activeElement) ? document.activeElement : null;
      paint(html, v); focusTwin(at); return true;
    }
    // the paths come from needs(): the state carries the open actions,
    // /settings every document the settings page shows, and a body's page
    // takes its names from the last state read when there is one. The
    // sharing page lets any one of its reads fail and draws the rest.
    var SOFT = { '/shares': {}, '/location': {}, '/pairing': [], '/policy': {}, '/private': [] };
    function load(path) {
      if (path === '/state') {
        if (v.name === 'body') return lastState ? Promise.resolve(lastState) : api('/state');
        if (v.name === 'sharing') return freshState().catch(function () { return lastState; });
        return freshState();
      }
      if (path === '/actions?status=all') return exploreExtras().then(function (x) { return x[0]; });
      if (path === '/explore') return exploreExtras().then(function (x) { return x[1]; });
      if (path === '/owners') return loadOwners();
      if (path === '/settings' && v.name === 'today') return todaySoon();
      var p = api(path);
      return v.name === 'sharing' && SOFT[path] !== undefined ? p.catch(function () { return SOFT[path]; }) : p;
    }
    function fetchView() {
      return Promise.all(needs(v.r.area, v.r.tab, v.r.id, v.name).map(load)).then(function (r) { return r.length === 1 ? r[0] : r; });
    }
    drawSeen(v);
    openArea(v);
    markBusy(v.here);
    var before = lastState && lastState.rev;
    var p = fetchView().then(function (d) {
      // the very answer drawn already needs no drawing again; asked before
      // the answer is kept below, or every answer would look drawn
      var again = seen[v.here] === d && drawn === v.here;
      var s = v.name === 'body' ? d[1] : (v.name === 'sharing' || v.name === 'today' || v.name === 'inbox:history') ? d[0] : (v.name === 'bodies' || v.name === 'explore' || v.name.indexOf('inbox') === 0 || v.name === 'spheres') ? d : null;
      if (!s) s = stateOfView(v, d);
      if (awaitMove > 0 && s) {
        var still = stillWaits(s, before, awaitGone, awaitHere);
        if (still) { awaitMove -= 1; if (awaitMove > 0) setTimeout(function () { refresh(!dirty); }, 1000); }
        else { awaitMove = 0; awaitGone = null; awaitHere = ''; }
      }
      keepState(s);
      // a page opened on a screen that reads no state still gets its menu count
      if (!lastState) freshState().then(keepState, function () {});
      seen[v.here] = d; seenAt[v.here] = Date.now();
      tabCache.put(v.token, lastRev, d);
      // the owner moved on while it was out: kept, not drawn over the
      // screen or tab they are on
      if (!isCurrent(v.token, viewNow().token) || again) { if (!held) { say(pending); pending = ''; } return; }
      drawView(v, d, show);
      applyWriteState();
      if (!held) { say(pending); pending = ''; }
    }).catch(function (e) {
      // a co-owner ship whose main ship is silent keeps the last answer
      // on screen, says how old it is, and turns writes off
      var old = seen[v.here] && drawn === v.here && ownerInfo && ownerInfo.mode === 'delegate';
      say(String(e.message || e) + (old ? '. Showing the answer from ' + ageWords(Date.now() - (seenAt[v.here] || Date.now())) + ' ago, and nothing can be saved until the main ship answers' : ''), true);
      if (drawn !== v.here && isCurrent(v.token, viewNow().token)) show('<p class="bad">This page could not be read. Open it again to try once more.</p>');
      loadOwners().then(applyWriteState);
    });
    p.then(function () { refreshing = false; markBusy(v.here); if (again) { again = false; refresh(); } });
  }
  // a tidy move shows at once: its button says what is under way, and once
  // the ship has taken it the row is struck through, before the refresh
  // that follows comes back (each costs the ship seconds)
  function working(b, what) { b.disabled = true; b.dataset.was = b.textContent; b.textContent = what + '\u2026'; say(what + '\u2026'); }
  function settled(b, what) {
    var li = b.closest('li') || b.closest('.row');
    if (li) { li.classList.add('done'); b.remove(); li.insertAdjacentHTML('beforeend', ' <span class="muted">' + what + '</span>'); }
    say(what);
  }
  function unsettled(b) { b.disabled = false; if (b.dataset.was) b.textContent = b.dataset.was; }
  // the calendar's own lists for the executor card's two choices, from
  // the calendar's route on this same ship; a calendar not installed
  // leaves the default alone
  // location shared for a while (version 88): who you share with and
  // until when, who shares with you and how far from home, and a form
  function locationCard(loc) {
    loc = loc || {};
    var mine = loc.out || [], theirs = loc.in || [], peers = loc.peers || [], asks = loc.asks || [];
    var nameOf = function (ship) { var p = peers.filter(function (x) { return x.ship === ship; })[0]; return p ? p.name : ship; };
    var row = function (dot, title, sub, end) { return '<div class="row"><span class="dot ' + dot + '"></span><span class="m"><b>' + title + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + '</span>' + (end ? '<span class="e">' + end + '</span>' : '') + '</div>'; };
    var form = '<p class="sec">Share where you are with someone for a while. It stops by itself at the time you set, or when you get home. Your position is never kept as a fact, and the other ship keeps only the latest.</p>';
    form += !peers.length ? '<p class="sec">No one here has a ship to share with yet.</p>'
      : '<div id="loc-form" class="form"><label class="f">With<select class="i" name="ship">' + peers.map(function (p) { return '<option value="' + esc(p.ship) + '">' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
        '<div class="f2"><label class="f">For<select class="i" name="hours">' + [[1, '1 hour'], [2, '2 hours'], [4, '4 hours'], [8, '8 hours'], [24, 'A day'], [72, '3 days']].map(function (h) { return '<option value="' + h[0] + '"' + (h[0] === 2 ? ' selected' : '') + '>' + h[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="f">How close<select class="i" name="precision"><option value="area">About a kilometre</option><option value="exact">Exact</option></select></label></div>' +
        '<label class="tog"><input type="checkbox" role="switch" name="home" checked><span>Stop when I am home</span></label>' +
        '<button type="button" class="btn p" data-loc-share="1">Start sharing</button></div>';
    var seeMe = mine.length ? '<div class="rows">' + mine.map(function (g) {
      var when = g.always ? 'Until stopped' : ((g.until ? 'Until ' + fmtTime(g.until) : '') + (g.home ? (g.until ? ' or ' : 'Until ') + 'you are home' : ''));
      return row('g', esc(nameOf(g.ship)), esc(when + (g.exact ? '' : (when ? '. ' : '') + 'About a kilometre.')), '<button type="button" class="btn s d" data-loc-stop="' + esc(g.ship) + '">Stop</button>');
    }).join('') + '</div>' : '<p class="sec">No one can see where you are.</p>';
    var iSee = theirs.length ? '<div class="rows">' + theirs.map(function (e) {
      return row('g', esc(e.name || nameOf(e.ship)), esc((e.km_from_home != null ? e.km_from_home + ' km from home' : 'Where they are') + ', ' + fmtTime(e.at) + (e.until ? '. Until ' + fmtTime(e.until) + '.' : '.')));
    }).join('') + '</div>' : '<p class="sec">No one is sharing where they are with you.</p>';
    var out = '<div id="location-card" class="g2">' + card('Share where you are', form, { icon: 'place' }) + '<div class="stack">' + card('Who can see you', seeMe) + card('Who you can see', iSee);
    if (asks.length) out += card('Asking to share with you', '<div class="rows">' + asks.map(function (a) {
      return row('w', '<code>' + esc(a.ship) + '</code>', 'Wants to share where they are' + (a.asked ? ', since ' + fmtTime(a.asked) : '') + '.',
        '<button type="button" class="btn s p" data-loc-accept="' + esc(a.ship) + '">Accept</button><button type="button" class="btn s" data-loc-decline="' + esc(a.ship) + '">Decline</button>');
    }).join('') + '</div>');
    return out + '</div></div>';
  }
  // ==  sharing (version 95): one page for every share, and a card on each
  // body. The people a share can go to are the people here with a ship.
  function shipPeople(state) {
    return ((state && state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.ship && b.id !== 'person/me'; });
  }
  function nameOfShip(ship, state) {
    var p = ((state && state.bodies) || []).filter(function (b) { return b.ship === ship; })[0];
    return p ? (p.name || p.id) : ship;
  }
  function nameOfBody(id, state) {
    var b = ((state && state.bodies) || []).filter(function (x) { return x.id === id; })[0];
    return b ? (b.name || b.id) : id;
  }
  function bodyLink(id, state) { return '<a href="#body/' + esc(id) + '">' + esc(nameOfBody(id, state)) + '</a>'; }
  // a person picker (version 95): a box that finds people as you type, by
  // name, nickname, ship or id, close matches first; the one picked rides
  // in a hidden field of the given name. Long lists stay usable. All spans:
  // a picker sits in a <p>, which a <ul> would close and leave behind.
  function personPicker(name, people, opts) {
    opts = opts || {};
    var data = (opts.blank ? [{ v: '', t: opts.blank, s: '', a: [], id: '' }] : []).concat(people.map(function (p) {
      return { v: opts.ships ? (p.ship || '') : p.id, t: p.name || p.id, s: p.ship || '', a: (p.aliases || []).filter(function (x) { return x && x !== p.name; }).slice(0, 6), id: p.id };
    }));
    var cur = data.filter(function (d) { return opts.current != null && d.v === opts.current; })[0];
    return '<span class="picker" data-picker="' + esc(JSON.stringify(data)) + '">' +
      '<input class="picker-q" aria-label="find a person" placeholder="' + esc(opts.placeholder || 'type a name, nickname or ship') + '" autocomplete="off" value="' + esc(cur ? cur.t : '') + '">' +
      '<input type="hidden" name="' + esc(name) + '" value="' + esc(cur ? cur.v : '') + '">' +
      '<span class="picker-list" role="listbox" hidden></span></span>';
  }
  // how well a typed phrase finds a person: the whole word, a word's start,
  // inside a word, or its letters in order; 0 when it does not
  function matchScore(q, text) {
    q = String(q || '').trim().toLowerCase(); text = String(text || '').toLowerCase();
    if (!q || !text) return 0;
    if (text === q) return 100;
    if (text.indexOf(q) === 0) return 80;
    if (text.split(/[^a-z0-9~]+/).some(function (w) { return w.indexOf(q) === 0; })) return 70;
    if (text.indexOf(q) >= 0) return 60;
    var i = 0, gaps = 0, last = -1;
    for (var j = 0; j < text.length && i < q.length; j++) if (text.charAt(j) === q.charAt(i)) { if (last >= 0) gaps += j - last - 1; last = j; i += 1; }
    return i === q.length ? Math.max(1, 30 - gaps) : 0;
  }
  function pickMatches(data, q, n) {
    n = n || 8;
    if (!String(q || '').trim()) return data.slice().sort(function (a, b) { return a.v === '' ? -1 : b.v === '' ? 1 : String(a.t).localeCompare(String(b.t)); }).slice(0, n);
    return data.map(function (d) {
      var best = Math.max.apply(null, [matchScore(q, d.t), matchScore(q, d.s) - 5, matchScore(q, d.id) - 10].concat(d.a.map(function (x) { return matchScore(q, x) - 2; })));
      return { d: d, s: best };
    }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s || String(a.d.t).localeCompare(String(b.d.t)); }).slice(0, n).map(function (x) { return x.d; });
  }
  function pickList(data, q) {
    var hits = pickMatches(data, q);
    if (!hits.length) return '<span class="pick muted">no one by that</span>';
    return hits.map(function (d, i) {
      var also = [d.s].concat(d.a).filter(Boolean).map(esc).join(' &middot; ');
      return '<span role="option" data-pick="' + esc(d.v) + '" data-pick-text="' + esc(d.t) + '" class="pick' + (i === 0 ? ' on' : '') + '">' + esc(d.t) + (also ? ' <span class="muted">' + also + '</span>' : '') + '</span>';
    }).join('');
  }
  function modeSelect(name) {
    return '<select name="' + name + '"><option value="edit">they can edit</option><option value="read">read only</option></select>';
  }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  // an offer the other ship refused, and why (version 126); an offer it
  // took, or an orrery too old to answer, says nothing
  function refusedText(shares, ref, ship) {
    var a = obj(obj(obj(shares).offer_answers)[ref + '|' + ship]);
    return a.taken === false ? ' &middot; their ship refused the offer: ' + esc(a.why || 'no reason given') : '';
  }
  // the card on a body's page: who it is shared with and the form to
  // share it (a sphere's whole; a situation's alone, by person); the rows
  // the owner may keep to themselves when the body is in a shared sphere
  function bodySharingCard(v, state, shares, priv) {
    v = v || {}; shares = obj(shares);
    var people = shipPeople(state), everyone = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'person' && b.id !== 'person/me'; });
    var out = '<div class="card sh" id="body-sharing" data-id="' + esc(v.id) + '"><h2>Sharing</h2>', cut = out.length, said = [];
    if (v.kind === 'sphere') {
      var ppl = shPeople(shModel(state, shares), v.id);
      out += ppl.length ? '<p>This sphere is shared with ' + ppl.map(function (p) { return esc(p.name); }).join(', ') + '.</p>' + shRows(ppl.map(function (p) { return shPersonRow(v.id, p); })) : '<p class="muted">Not shared.</p>';
      if (people.length) out += '<div id="share-sphere-form"><input type="hidden" name="sphere" value="' + esc(v.id) + '"><p><label class="field">share it with ' + personPicker('ship', people, { ships: true }) + '</label> ' +
        '<label class="field">' + modeSelect('mode') + '</label> <button data-share-sphere="1">share the sphere</button></p></div>';
      return out + '</div>';
    }
    if (v.id !== 'person/me') {
      var bw = obj(obj(shares.shares)[v.id]);
      var sitWith = obj(obj(shares.situation_shares)[v.id]);
      var bs = Object.keys(bw).filter(function (s) { return !Object.keys(sitWith).some(function (p) { return obj(sitWith[p]).ship === s; }); });
      if (bs.length) said.push('Shared alone with ' + bs.map(function (x) { return esc(nameOfShip(x, state)) + ' (' + (bw[x] === 'edit' ? 'can edit' : 'read only') + ')'; }).join(', ') + '.');
      out += bs.length ? '<p>Shared alone with ' + bs.map(function (s) {
        return esc(nameOfShip(s, state)) + ' <span class="muted">' + (bw[s] === 'edit' ? 'can edit' : 'read only') + refusedText(shares, v.id, s) + '</span> <button type="button" class="btn s d" data-unshare-body="' + esc(v.id) + '" data-ship="' + esc(s) + '">Stop</button>';
      }).join('; ') + '</p>' : '';
      if (people.length) out += '<div id="share-body-form"><p><label class="field">share this alone with ' + personPicker('ship', people, { ships: true }) + '</label> ' +
        '<label class="field">' + modeSelect('mode') + '</label> <button type="button" class="btn s p" data-share-body="' + esc(v.id) + '">Share</button></p></div>';
    }
    if (v.kind === 'situation') {
      var rows = (function (r) { return !r ? [] : Array.isArray(r) ? r : [r]; })((v.attrs || {})['shared-with']);
      var how = obj(obj(shares.situation_shares)[v.id]);
      if (rows.length) said.push('Shared with ' + rows.map(function (r) { return bodyLink(r.value && r.value.ref, state); }).join(', ') + ', just this situation.');
      out += '<h3>Shared with, just this situation</h3>';
      out += rows.length ? '<ul>' + rows.map(function (r) {
        var p = r.value && r.value.ref, e = obj(how[p]);
        return '<li>' + bodyLink(p, state) + ' <span class="muted">' + (e.ship ? 'on their orrery' : e.via ? 'invited by ' + esc(e.via === 'mail' ? 'email' : e.via) : e.note ? esc(e.note) : 'on the next pass') + '</span> ' +
          '<button type="button" class="btn s d" data-unshare-situation="' + esc(r.obs || '') + '">Remove</button></li>';
      }).join('') + '</ul>' : '<p class="muted">With no one. Someone with orrery is offered it; anyone else gets an invitation, sent again when the time, place or what is needed changes. It ends a day after the situation does.</p>';
      if (everyone.length) out += '<div id="share-situation-form"><p><label class="field">share with ' + personPicker('who', everyone) + '</label> ' +
        '<button type="button" class="btn s p" data-share-situation="' + esc(v.id) + '">Add</button></p></div>';
    }
    if (v.id === 'person/me') { said.push('Your own record is not shared on its own.'); out += '<p class="muted">Your own record is not shared on its own.</p>'; }
    // a body in a shared sphere: the owner's own rows may be kept back
    var shared = Object.keys(obj(shares.sphere_shares)).filter(function (s) { return Object.keys(obj(shares.sphere_shares[s])).length; });
    var filed = (function (r) { return !r ? [] : Array.isArray(r) ? r : [r]; })((v.attrs || {}).sphere).map(function (r) { return r.value && r.value.ref; });
    var inShared = v.kind !== 'sphere' && (filed.length ? filed.some(function (s) { return shared.indexOf(s) >= 0; }) : shared.indexOf('sphere/home') >= 0);
    if (inShared) {
      var ids = (obj(priv).ids || []);
      var own = [];
      Object.keys(v.attrs || {}).forEach(function (a) {
        if (a === 'twin' || a === 'sphere') return;
        (function (r) { return !r ? [] : Array.isArray(r) ? r : [r]; })(v.attrs[a]).forEach(function (r) { if (r && r.obs && String(r.by || '').charAt(0) !== '~') own.push({ a: a, r: r }); });
      });
      said.push('In a shared sphere: your rows go to who you share it with.');
      out += '<h3>In a shared sphere</h3><p class="muted">Your rows go to who you share it with. Keep one to yourself and it never goes.</p>';
      out += own.length ? '<ul>' + own.map(function (x) {
        var kept = ids.indexOf(x.r.obs) >= 0;
        return '<li>' + esc(x.a) + ': ' + fmtValue(x.r.value) + ' ' + (kept ? '<span class="muted">kept to yourself</span> ' : '') +
          '<button type="button" class="btn s" data-private="' + esc(x.r.obs) + '" data-keep="' + (kept ? '0' : '1') + '">' + (kept ? 'share it' : 'keep to myself') + '</button></li>';
      }).join('') + '</ul>' : '<p class="muted">No rows of yours here.</p>';
    }
    // the card is a line and a button; the controls open under it, in full
    return out.slice(0, cut) + '<p class="sm sec">' + (said.length ? said.join(' ') : 'Not shared.') + '</p><details class="share-more"><summary class="btn s">Share with someone</summary>' + out.slice(cut) + '</details></div>';
  }
  function fillReins(force) {
    var slot = document.getElementById('reins-slot');
    if (!slot) return;
    api('/reins').then(function (r) {
      var now = document.getElementById('reins-slot');
      if (!now) return;
      var ae = document.activeElement;
      if (!force && ae && now.contains(ae)) return;
      now.innerHTML = setReins(r, true);
      applyDrafts('');
    }).catch(function () {});
  }
  function fillDumps(force) {
    api('/dumps').then(function (list) {
      updateDumpBadge(list);
      var slot = document.getElementById('dump-lists');
      if (slot && (force || (!dumpListsEditing() && !dirty))) slot.innerHTML = dumpLists(list, lastState);
      scheduleDumpPoll(list);
    }).catch(oops);
  }
  function fillRules() {
    var slot = document.getElementById('rules-slot');
    if (!slot) return;
    api('/policy').then(function (pol) {
      var now = document.getElementById('rules-slot');
      if (now) now.innerHTML = setRules(pol, lastState);
    }).catch(function () {});
  }
  function fillTemplates() {
    var slot = document.getElementById('templates-slot');
    if (!slot) return;
    api('/templates').then(function (t) {
      var now = document.getElementById('templates-slot');
      if (now) now.innerHTML = setTemplates(t);
    }).catch(function () {});
  }
  function fillBodyPrep(pressed) {
    var slot = document.getElementById('body-prep');
    if (!slot || !slot.dataset.id) return;
    var id = slot.dataset.id;
    api('/body/' + seg(id) + '/prep').then(function (p) {
      var now = document.getElementById('body-prep');
      if (now && now.dataset.id === id) now.outerHTML = prepCard(p, id, lastState);
    }).catch(function (e) {
      var now = document.getElementById('body-prep');
      if (pressed && now) now.innerHTML = '<p class="bad">The ship could not make the dossier: ' + esc(e.message) + '</p>';
    });
  }
  function fillRadar() {
    var slot = document.getElementById('radar-slot');
    if (!slot) return;
    api('/radar').then(function (r) {
      var now = document.getElementById('radar-slot');
      if (now) now.innerHTML = radarCard(r, drawnState());
    }).catch(function () {});
  }
  function fillBodySharing() {
    var slot = document.getElementById('body-sharing');
    if (!slot) return;
    var id = slot.dataset.id;
    Promise.all([api('/body/' + seg(id)), api('/shares'), api('/private')]).then(function (d) {
      var now = document.getElementById('body-sharing');
      if (!now || now.dataset.id !== id) return;
      var wasOpen = !!now.querySelector('details.share-more[open]');
      now.outerHTML = bodySharingCard(d[0], lastState, d[1], d[2]);
      var fresh = document.getElementById('body-sharing'), more = fresh && fresh.querySelector('details.share-more');
      if (wasOpen && more) more.open = true;
    }).catch(function () { /* the card keeps its words */ });
  }
  // after a share moves: the view again, and the body card
  // what a sharing button did, said again once the redraw is done
  var pending = '';
  // wait: what the state shows once the save is in, looked for each second:
  // the id of a body just made, a list of bodies to go, or true for any change
  function shared(msg, wait) { dirty = false; say(msg); pending = msg; if (wait) { awaitGone = Array.isArray(wait) ? wait : null; awaitHere = typeof wait === 'string' ? wait : ''; awaitMove = wait === true ? 5 : 20; } setTimeout(function () { refresh(true); fillBodySharing(); }, 800); }
  // pairing (version 91): a sphere another ship shares is matched to what
  // you hold before any of it comes in; a match by name only is yours to
  // say is the same thing, or not
  function pairingCard(list) {
    list = Array.isArray(list) ? list : [];
    if (!list.length) return '<div id="pairing-card"></div>';
    return '<div class="card" id="pairing-card"><h2>To pair</h2><p class="muted">A sphere shared with you waits for these before it comes in: ' +
      'the same name, here and there. Say whether each is the same.</p><ul>' + list.map(function (p) {
        var at = 'data-pair-key="' + esc(p.key) + '" data-pair-there="' + esc(p.there) + '"';
        return '<li>' + esc(p.there_name || p.there) + ' <span class="muted">on ' + esc(p.host) + '</span> and <a href="#body/' + esc(p.here) + '">' + esc(p.here_name || p.here) + '</a> here ' +
          '<button class="small" ' + at + ' data-pair-same="1">same</button> <button class="small" ' + at + ' data-pair-same="0">different</button></li>';
      }).join('') + '</ul></div>';
  }
  function fillPairing() {
    if (!document.getElementById('pairing-card')) return;
    fetch(API + '/pairing', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (list) {
      var slot = document.getElementById('pairing-card');
      if (slot) slot.outerHTML = pairingCard(list);
    }).catch(function () { /* nothing waits */ });
  }
  function fillLocation() {
    var slot = document.getElementById('location-card');
    if (!slot) return;
    fetch(API + '/location', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (loc) {
      if (loc && document.getElementById('location-card')) document.getElementById('location-card').outerHTML = locationCard(loc);
    }).catch(function () { /* the card keeps its words */ });
  }
  function fillCalendars() {
    var picks = ['todo-cal', 'event-cal'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!picks.length) return;
    fetch(API + '/calendar/calendars', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (cals) {
      picks.forEach(function (sel) {
        (Array.isArray(cals) ? cals : []).forEach(function (c) {
          if (!c || !c.id || c.readonly) return;
          var o = document.createElement('option');
          o.value = c.id;
          o.textContent = (c.name || c.id) + (c.kind && c.kind !== 'local' ? ' (' + c.kind + ')' : '');
          sel.appendChild(o);
        });
        sel.value = sel.dataset.now || '';
        if (sel.value !== (sel.dataset.now || '')) {
          var gone = document.createElement('option');
          gone.value = sel.dataset.now; gone.textContent = sel.dataset.now + ' (not on the calendar)';
          sel.appendChild(gone); sel.value = sel.dataset.now;
        }
      });
    }).catch(function () { /* no calendar: the default stands */ });
  }
  // the inbox's actions, newest first, as the actions route answered them
  function openActions(state) {
    return (state.actions || []).slice().sort(function (a, b) { return String(b.proposed || '').localeCompare(String(a.proposed || '')); });
  }

  // a write answers before the writer applies, so the refetch waits
  // after a move: a note half-typed under another action is kept, so the
  // refresh waits for it rather than wiping it
  function typedNote() { return Array.prototype.some.call(view.querySelectorAll('[data-refine-text], [data-instruct-text]'), function (i) { return !!i.value.trim(); }); }
  // after the owner's own move the refresh looks again each second until
  // the move shows: the writer applies it a while after the answer, and
  // the beacon's news can lag a minute. A merge or a delete shows when
  // the body is gone from the state (the rev also moves for the ship's
  // other writes meanwhile); any other move when the rev moves.
  var awaitMove = 0, awaitGone = null, awaitHere = '', tidyGone = Object.create(null);
  // A handler given straight to .then hands its answer in: only a list
  // names bodies to wait for. An answer taken for one threw in every
  // refresh after, and the page stopped updating (6de6141 to 90d8086).
  function later(gone) { dirty = typedNote(); awaitGone = Array.isArray(gone) ? gone : null; awaitHere = ''; awaitMove = awaitGone ? 20 : 10; setTimeout(function () { refresh(!dirty); }, 300); }

  // the person pickers: the list follows what is typed; a click or Enter
  // picks; leaving the box closes it. Typing clears the pick, so a share
  // goes only to someone picked.
  function pickerOf(el) { return el && el.closest ? el.closest('.picker') : null; }
  function pickerData(pk) { try { return JSON.parse(pk.dataset.picker || '[]'); } catch (e) { return []; } }
  function pickerShow(pk) {
    var list = pk.querySelector('.picker-list');
    list.innerHTML = pickList(pickerData(pk), pk.querySelector('.picker-q').value);
    list.hidden = false;
  }
  function pickerPick(pk, li) {
    if (!li || !li.hasAttribute('data-pick')) return;
    pk.querySelector('input[type="hidden"]').value = li.getAttribute('data-pick');
    pk.querySelector('.picker-q').value = li.getAttribute('data-pick-text');
    pk.querySelector('.picker-list').hidden = true;
  }
  view.addEventListener('input', function (ev) {
    var pk = pickerOf(ev.target);
    if (!pk || !ev.target.classList.contains('picker-q')) return;
    pk.querySelector('input[type="hidden"]').value = '';
    pickerShow(pk);
  });
  view.addEventListener('focusin', function (ev) {
    var pk = pickerOf(ev.target);
    if (pk && ev.target.classList.contains('picker-q')) pickerShow(pk);
  });
  view.addEventListener('focusout', function (ev) {
    var pk = pickerOf(ev.target);
    if (pk) setTimeout(function () { if (!pk.contains(document.activeElement)) pk.querySelector('.picker-list').hidden = true; }, 150);
  });
  view.addEventListener('keydown', function (ev) {
    var pk = pickerOf(ev.target);
    if (!pk || !ev.target.classList.contains('picker-q')) return;
    var list = pk.querySelector('.picker-list'), items = Array.prototype.slice.call(list.querySelectorAll('.pick[data-pick]'));
    var at = items.findIndex(function (li) { return li.classList.contains('on'); });
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (list.hidden) pickerShow(pk);
      items = Array.prototype.slice.call(list.querySelectorAll('.pick[data-pick]'));
      if (!items.length) return;
      var next = ev.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
      items.forEach(function (li, i) { li.classList.toggle('on', i === next); });
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      pickerPick(pk, items[at >= 0 ? at : 0]);
    } else if (ev.key === 'Escape') {
      list.hidden = true;
    }
  });
  view.addEventListener('mousedown', function (ev) {
    var li = ev.target.closest && ev.target.closest('.picker-list [data-pick]');
    if (li) { ev.preventDefault(); pickerPick(pickerOf(li), li); }
  });
  view.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.merge) {
      if (!confirm('Merge ' + b.dataset.merge + ' into ' + b.dataset.into + '? Its facts move, what pointed at it points at ' + b.dataset.into + ', and ' + b.dataset.merge + ' goes.')) return;
      working(b, 'merging');
      post('/merge', { from: b.dataset.merge, into: b.dataset.into }).then(function () { tidyGone[b.dataset.merge] = true; settled(b, 'merged'); later([b.dataset.merge]); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (b.dataset.deleteBody) {
      if (!confirm('Delete ' + (b.dataset.name || b.dataset.deleteBody) + ' and everything the ship knows of it?')) return;
      working(b, 'deleting');
      api('/body/' + b.dataset.deleteBody.split('/').map(seg).join('/'), { method: 'DELETE' }).then(function () { tidyGone[b.dataset.deleteBody] = true; settled(b, 'deleted'); later([b.dataset.deleteBody]); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (b.dataset.unalias) {
      if (!confirm('Take "' + b.dataset.unalias + '" off ' + b.dataset.id + '? The readers no longer know it by that name.')) return;
      working(b, 'removing');
      post('/unalias', { id: b.dataset.id, alias: b.dataset.unalias }).then(function () { var s = b.closest('.alias'); if (s) s.remove(); say('alias removed'); later(); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (b.dataset.prefer) {
      prefAdd(b.dataset.prefer);
      var li = b.closest('li, .row'); if (li) li.remove();
      say('added above: save to keep it');
    } else if (b.dataset.savePrefs) {
      var style = (document.getElementById('pref-style') || {}).value || '';
      var typed = view.querySelector('#prefs [name="pref_add"]');
      if (typed && typed.value.trim()) { prefAdd(typed.value); typed.value = ''; }
      var lines = ((document.getElementById('pref-list') || {}).value || '').split('\n').map(function (t) { return t.trim(); }).filter(Boolean);
      post('/preferences', { style: style.trim(), preferences: lines }, 'PUT')
        .then(function () { dirty = false; say('style and preferences saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.saveCals) {
      var todoCal = (document.getElementById('todo-cal') || {}).value || '', eventCal = (document.getElementById('event-cal') || {}).value || '';
      api('/policy').then(function (pol) {
        pol = pol && typeof pol === 'object' ? pol : {};
        pol.todo_calendar = todoCal;
        pol.event_calendar = eventCal;
        return post('/policy', pol, 'PUT');
      }).then(function () { dirty = false; say('saved: new todos and events go there'); refresh(true); }).catch(oops);
    } else if (b.dataset.correct) {
      var cwhy = prompt('Why is "' + b.dataset.value + '" wrong? It goes from every source, and the ship will not write it again.');
      if (cwhy === null) return;
      working(b, 'striking');
      post('/correct', { subject: b.dataset.correct, attr: b.dataset.attr, value: b.dataset.value, why: cwhy.trim().slice(0, 500) })
        .then(function () { b.textContent = 'struck'; say('struck: it goes from every source'); later(); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (b.dataset.uncorrect) {
      working(b, 'undoing');
      api('/corrections/' + seg(b.dataset.uncorrect), { method: 'DELETE' }).then(function () {
        var row = b.closest('li, .row'), held = seen[viewNow().here];
        if (row) row.remove();
        if (held && held.corrections) held.corrections = held.corrections.filter(function (c) { return String(c.id) !== b.dataset.uncorrect; });
        say('taken back: the value may be written again');
      }).catch(function (e) { unsettled(b); oops(e); });
    } else if (b.dataset.instruct) {
      var ik = b.dataset.instruct, cut0 = ik.indexOf('|');
      var ibox = view.querySelector('[data-instruct-text="' + ik + '"]'), inote = view.querySelector('[data-instruct-note="' + ik + '"]');
      var itext = ibox ? ibox.value.trim() : '';
      if (!itext) { if (inote) inote.textContent = 'type an instruction first'; return; }
      var ireq = { text: itext, apply: !b.dataset.propose };
      if (ik.slice(0, cut0)) ireq.about = [ik.slice(0, cut0)];
      if (ik.slice(cut0 + 1)) ireq.action = ik.slice(cut0 + 1);
      working(b, 'thinking');
      post('/instruct', ireq).then(function (d) {
        var el = view.querySelector('[data-instruct-note="' + ik + '"]'), box = view.querySelector('[data-instruct-text="' + ik + '"]');
        var n = (d.actions || []).length;
        replied[ik] = (d.reply || '') + (n ? ' (' + n + (ireq.apply ? ' approved)' : ' proposed)') : '') + (d.note ? ' ' + d.note : '');
        if (el) el.textContent = replied[ik];
        if (box) box.value = '';
        dirty = typedNote();
        unsettled(b);
        say(n ? (ireq.apply ? 'done: the writer applies it' : 'proposed: see the inbox') : 'answered');
        if (n) later();
      }).catch(function (e) { unsettled(b); var el = view.querySelector('[data-instruct-note="' + ik + '"]'); if (el) el.textContent = e.message; });
    } else if (b.dataset.retract) {
      var note = prompt('Why retract this observation?');
      if (note === null) return;
      post('/retract', { id: b.dataset.retract, note: note, by: 'page' }).then(later).catch(oops);
    } else if (b.dataset.approveRule) {
      var ruleSpec;
      try { ruleSpec = JSON.parse(b.dataset.rule || '{}'); } catch (e) { oops(e); return; }
      var condText = ['kind', 'sphere', 'about', 'to', 'channel', 'by']
        .filter(function (k) { return ruleSpec[k]; })
        .map(function (k) { return k + '=' + ruleSpec[k]; }).join(', ');
      if (!confirm('Approve this action and automatically approve future actions matching: ' + (condText || 'this pattern') + '?')) return;
      post('/rules', ruleSpec).then(function () {
        return post('/actions/' + seg(b.dataset.approveRule), { status: 'approved', by: 'page' });
      }).then(function () { say('approved and saved standing rule'); later(); }).catch(oops);
    } else if (b.dataset.dropRule) {
      if (!confirm('Remove this rule? What it settled for you will ask again.')) return;
      api('/rules/' + seg(b.dataset.dropRule), { method: 'DELETE' }).then(function () { say('rule removed'); fillRules(); }).catch(oops);
    } else if (b.dataset.applyTemplate) {
      var tname = prompt('Name for the new situation:');
      if (!tname || !tname.trim()) return;
      var tstarts = prompt('Start date or time (YYYY-MM-DD, optional):');
      if (tstarts === null) return;
      var body = { name: tname.trim() };
      if (tstarts.trim()) body.starts = tstarts.trim();
      post('/templates/' + seg(b.dataset.applyTemplate) + '/apply', body)
        .then(function (d) { say('created ' + (d && d.id ? d.id : 'situation') + ' with ' + ((d && d.steps) || 0) + ' steps'); later(); }).catch(oops);
    } else if (b.dataset.dropTemplate) {
      if (!confirm('Delete template "' + b.dataset.dropTemplate + '"?')) return;
      api('/templates/' + seg(b.dataset.dropTemplate), { method: 'DELETE' }).then(function () { say('template deleted'); fillTemplates(); }).catch(oops);
    } else if (b.dataset.pauseToggle !== undefined) {
      var wantPause = b.dataset.pauseToggle === '1';
      var hoursEl = view.querySelector('[name="pause_hours"]');
      var pauseBody = wantPause && hoursEl && hoursEl.value ? { hours: parseInt(hoursEl.value, 10) } : { paused: wantPause };
      post('/pause', pauseBody).then(function (r) {
        b.dataset.pauseToggle = wantPause ? '0' : '1';
        b.textContent = wantPause ? 'Resume' : 'Pause proactive work';
        var pick = document.getElementById('pause-pick');
        if (pick) pick.hidden = wantPause;
        var st = document.getElementById('pause-status');
        if (st) st.textContent = wantPause ? (r && r.paused_until ? 'Paused until ' + fmtTime(r.paused_until) + '.' : 'Paused. Briefs, nudges and generator passes wait.') : '';
        say(wantPause ? 'proactive work paused' : 'proactive work resumed');
      }).catch(oops);
    } else if (b.dataset.move) {
      var cut = b.dataset.move.indexOf(':');
      var moveId = b.dataset.move.slice(0, cut), moveTo = b.dataset.move.slice(cut + 1);
      var move = { status: moveTo, by: 'page' };
      if (moveTo === 'dismissed') {
        // the reason rides in the note and reaches the generator's prompt
        // with the decision, where it teaches taste, not just this title;
        // a dismissal without one teaches nothing, so one is required
        var why = prompt('Why? A few words teach the generator: "just the event", "I always do this", "not mine to do", "already done".');
        if (why === null) return;
        if (!why.trim()) { say('a reason is needed to dismiss: it is what the generator learns from', true); return; }
        move.note = why.trim().slice(0, 500);
      }
      post('/actions/' + seg(moveId), move).then(later).catch(oops);
    } else if (b.dataset.refine) {
      var rid = b.dataset.refine;
      // The row is looked up fresh each time, since the writer's revision
      // moves the beacon while the request runs and the redraw replaces the row.
      var noteOf = function () { return view.querySelector('[data-refine-note="' + rid + '"]'); };
      var textOf = function () { return view.querySelector('[data-refine-text="' + rid + '"]'); };
      // The row's move buttons are held while the note is applied: an
      // approval in that window would move the action the revision is
      // aimed at, and the ship would answer that it moved.
      var holdMoves = function (held) {
        Array.prototype.forEach.call(view.querySelectorAll('[data-move^="' + rid + ':"]'), function (m) { m.disabled = held; });
      };
      var input = textOf(), noteEl = noteOf();
      var text = input ? input.value.trim() : '';
      if (!text) { if (noteEl) noteEl.textContent = 'type a note first'; return; }
      b.disabled = true;
      holdMoves(true);
      if (noteEl) noteEl.textContent = 'refining';
      post('/actions/' + seg(rid) + '/refine', { text: text }).then(function (d) {
        var el = noteOf(), inp = textOf();
        if (d && d.ok) {
          if (el) el.textContent = 'revised' + (d.note ? ': ' + d.note : '');
          // The box's own text is spent, so only another box still typing
          // holds the page unsaved, and the revised row is fetched at once.
          if (inp) { inp.value = ''; inp.blur(); }
          dirty = Array.prototype.some.call(view.querySelectorAll('[data-refine-text]'), function (i) { return !!i.value.trim(); });
          refresh(true);
        } else if (el) el.textContent = (d && d.note) || 'not refined';
        b.disabled = false;
        holdMoves(false);
      }).catch(function (e) { var el = noteOf(); if (el) el.textContent = e.message; b.disabled = false; holdMoves(false); });
    } else if (b.dataset.save) {
      var which = b.dataset.save;
      var parsed;
      try { parsed = JSON.parse(document.getElementById(which).value); } catch (e) { say(which + ': ' + e.message, true); return; }
      post('/' + which, parsed, 'PUT').then(function () { say(which + ' saved'); dirty = false; }).catch(oops);
    } else if (b.dataset.revoke) {
      if (!confirm('Revoke "' + b.dataset.name + '"? Its next request is refused.')) return;
      api('/clients/' + seg(b.dataset.revoke), { method: 'DELETE' }).then(later).catch(oops);
    } else if (b.dataset.mint) {
      post('/clients', mintForm()).then(function (d) { minted = d; dirty = false; refresh(true); }).catch(oops);
    } else if (b.dataset.copy) {
      var text = document.getElementById(b.dataset.copy).textContent;
      if (!navigator.clipboard) { say('copy by hand: the browser offers no clipboard here', true); return; }
      navigator.clipboard.writeText(text).then(function () { say('copied'); }, function () { say('copy failed: select it by hand', true); });
    } else if (b.dataset.dismissToken) {
      minted = null;
      dirty = false;
      refresh(true);
    } else if (b.dataset.homeZone) {
      say('setting the home time zone to ' + b.dataset.homeZone);
      post('/generator', { timezone: b.dataset.homeZone }, 'PUT').then(function () { say('home time zone set'); refresh(true); }).catch(oops);
    } else if (b.dataset.followArmillary != null) {
      var feature = b.dataset.followArmillary;
      say(feature ? 'following your Armillary vendor for ' + feature : 'following your Armillary vendor for everything');
      post('/armillary/follow', feature ? { feature: feature } : {}).then(function () {
        dirty = false;
        say('following your Armillary vendor');
        refresh(true);
      }).catch(oops);
    } else if (b.dataset.saveGenerator) {
      var gf = generatorForm();
      say('saving generator settings');
      post('/generator', gf, 'PUT').then(function () {
        var ak = view.querySelector('#generator input[name="api_key"]:not(#reins-card *)');
        if (ak && gf.api_key) { ak.value = ''; ak.placeholder = 'A key is set. Leave blank to keep it'; }
        dirty = false;
        say('generator saved');
        refresh(true);
      }).catch(oops);
    } else if (b.dataset.saveTravel) {
      var tv = function (name) { return field('#travel', name); };
      var tf = { enabled: !!view.querySelector('#travel input[name="enabled"]:checked'), lead_min: numOrNull(tv('lead_min')), buffer_min: numOrNull(tv('buffer_min')) };
      if (tv('token')) tf.token = tv('token');
      say('saving time to leave');
      post('/travel', tf, 'PUT').then(function () {
        var tk = view.querySelector('#travel input[name="token"]');
        if (tk && tf.token) { tk.value = ''; tk.placeholder = 'A token is set. Leave blank to keep it'; }
        dirty = false;
        say('time to leave saved');
        refresh(true);
      }).catch(oops);
    } else if (b.dataset.saveRhythm) {
      // a field that is not on the screen is left out, never sent as if emptied
      var rf = {}, rhythmPut = function (names, put) { names.forEach(function (k) { var el = view.querySelector('#rhythm [name="' + k + '"]'); if (el) rf[k] = put(el); }); };
      rhythmPut(['quiet_from', 'quiet_to', 'family_from', 'family_to', 'evening_from', 'evening_to', 'weekend_from', 'weekend_to', 'review_at', 'brief_at', 'news_feed', 'news_topics'], function (el) { return el.value.trim(); });
      rhythmPut(['per_window', 'young_age', 'young_share'], function (el) { return numOrNull(el.value); });
      rhythmPut(['brief', 'week_review'], function (el) { return el.checked; });
      say('saving your day');
      var zoneEl = view.querySelector('#rhythm [name="timezone"]'), zoneNew = zoneEl && zoneEl.value && zoneEl.value !== zoneEl.dataset.now ? zoneEl.value : '';
      post('/rhythm', rf, 'PUT').then(function () { return zoneNew ? post('/generator', { timezone: zoneNew }, 'PUT') : null; })
        .then(function () { dirty = false; say('your day saved'); if (zoneNew) refresh(true); }).catch(oops);
    } else if (b.dataset.locShare) {
      var lv = function (name) { return field('#loc-form', name); };
      var lf = { ship: (view.querySelector('#loc-form select[name="ship"]') || {}).value, hours: numOrNull(lv('hours')),
        home: !!view.querySelector('#loc-form input[name="home"]:checked'), precision: lv('precision') === 'exact' ? 'exact' : 'area' };
      say('sharing your location');
      post('/location/share', lf).then(function () { dirty = false; say('location shared'); fillLocation(); }).catch(oops);
    } else if (b.dataset.locAccept) {
      post('/location/accept', { ship: b.dataset.locAccept }).then(function () { say('accepted'); fillLocation(); }).catch(oops);
    } else if (b.dataset.locDecline) {
      post('/location/decline', { ship: b.dataset.locDecline }).then(function () { say('declined'); fillLocation(); }).catch(oops);
    } else if (b.dataset.acceptSphere) {
      if (!confirm('Accept this sphere? It lands on a new sphere here. Whatever ' + b.dataset.host + ' files under it comes in. In edit mode what you add to it goes back to them; you, and people with a ship, only once you file them under it yourself.')) return;
      post('/sphere-accept', { host: b.dataset.host, sphere: b.dataset.sphere }).then(function () { shared('accepted: the sphere comes in once any matches are paired'); }).catch(oops);
    } else if (b.dataset.declineSphere) {
      post('/sphere-decline', { host: b.dataset.host, sphere: b.dataset.sphere }).then(function () { shared('declined'); }).catch(oops);
    } else if (b.dataset.acceptBody) {
      post('/accept', { host: b.dataset.host, id: b.dataset.id }).then(function () { shared('accepted'); }).catch(oops);
    } else if (b.dataset.declineBody) {
      post('/decline', { host: b.dataset.host, id: b.dataset.id }).then(function () { shared('declined'); }).catch(oops);
    } else if (b.dataset.shareSphere) {
      var sf = b.closest('#share-sphere-form') || view;
      var sphere = (sf.querySelector('[name="sphere"]') || {}).value, sship = (sf.querySelector('[name="ship"]') || {}).value, smode = (sf.querySelector('[name="mode"]') || {}).value;
      if (!sphere) { say('choose a sphere first', true); return; }
      if (!sship) { say('choose who to share it with: type a name and pick one', true); return; }
      say('sharing the sphere');
      post('/sphere-share', { sphere: sphere, ship: sship, mode: smode }).then(function (r) { shared(r && r.notified ? 'shared: they are offered it' : 'shared, but their ship did not answer; it is offered when it does'); }).catch(oops);
    } else if (b.dataset.unshareSphere) {
      if (!confirm('Stop sharing ' + b.dataset.unshareSphere + ' with ' + b.dataset.ship + '? What they hold stays with them.')) return;
      api('/sphere-share/' + b.dataset.unshareSphere + '/' + encodeURIComponent(b.dataset.ship), { method: 'DELETE' }).then(function () { shared('stopped sharing'); }).catch(oops);
    } else if (b.dataset.sphereLeave) {
      if (!confirm('Leave this sphere? What you hold stays; nothing more comes or goes.')) return;
      post('/sphere-leave', { host: b.dataset.host, sphere: b.dataset.sphere }).then(function () { shared('left the sphere'); }).catch(oops);
    } else if (b.dataset.shareBody) {
      var bf = b.closest('#share-body-form') || view;
      if (!(bf.querySelector('[name="ship"]') || {}).value) { say('choose who to share it with: type a name and pick one', true); return; }
      post('/share', { id: b.dataset.shareBody, ship: (bf.querySelector('[name="ship"]') || {}).value, mode: (bf.querySelector('[name="mode"]') || {}).value })
        .then(function (r) { shared(r && r.notified ? 'shared: they are offered it' : 'shared, but their ship did not answer'); }).catch(oops);
    } else if (b.dataset.unshareBody) {
      if (!confirm('Stop sharing this with ' + b.dataset.ship + '? What they hold stays with them.')) return;
      api('/share/' + b.dataset.unshareBody + '/' + encodeURIComponent(b.dataset.ship), { method: 'DELETE' }).then(function () { shared('stopped sharing'); }).catch(oops);
    } else if (b.dataset.leaveBody) {
      if (!confirm('Stop following this? What you hold stays.')) return;
      post('/leave', { host: b.dataset.host, id: b.dataset.id }).then(function () { shared('left'); }).catch(oops);
    } else if (b.dataset.sync) {
      post('/sync', {}).then(function () { shared('reading now'); }).catch(oops);
    } else if (b.dataset.shareSituation) {
      var who = ((b.closest('#share-situation-form') || view).querySelector('[name="who"]') || {}).value;
      if (!who) { say('choose who to share it with: type a name and pick one', true); return; }
      post('/observe', { bodies: [], observations: [{ subject: b.dataset.shareSituation, attr: 'shared-with', value: { ref: who }, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] })
        .then(function () { shared('shared: they are reached on the next pass'); }).catch(oops);
    } else if (b.dataset.unshareSituation) {
      post('/retract', { id: b.dataset.unshareSituation, note: 'no longer shared with them' }).then(function () { shared('removed: their share ends'); }).catch(oops);
    } else if (b.dataset.private) {
      post('/private', { id: b.dataset.private, private: b.dataset.keep === '1' }).then(function () { shared(b.dataset.keep === '1' ? 'kept to yourself' : 'shared again'); }).catch(oops);
    } else if (b.dataset.savePeerPush) {
      var choice = (view.querySelector('input[name="peer_push"]:checked') || {}).value || 'asks';
      api('/policy').then(function (pol) { pol.peer_push = choice; return post('/policy', pol, 'PUT'); }).then(function () { dirty = false; say('saved'); }).catch(oops);
    } else if (b.dataset.priority) {
      post('/actions/' + seg(b.dataset.priority) + '/priority', { priority: b.dataset.level || '' }).then(function () { say(b.dataset.level ? 'marked high' : 'no longer high'); later(); }).catch(oops);
    } else if (b.dataset.snooze) {
      post('/actions/' + seg(b.dataset.snooze) + '/snooze', { minutes: 60 }).then(function () { say('snoozed for an hour'); later(); }).catch(oops);
    } else if (b.dataset.assign) {
      var box = b.closest('.assign') || view;
      var sel = box.querySelector('[name="assign-who"]'), q = box.querySelector('.picker-q');
      if (q && q.value.trim() && !(sel && sel.value)) { say('choose who to assign it to: type a name and pick one', true); return; }
      post('/actions/' + seg(b.dataset.assign) + '/assign', { assignee: sel ? sel.value : '' }).then(function () { say('assigned'); later(); }).catch(oops);
    } else if (b.dataset.pairThere) {
      post('/pairing', { key: b.dataset.pairKey, there: b.dataset.pairThere, same: b.dataset.pairSame === '1' })
        .then(function () { say(b.dataset.pairSame === '1' ? 'paired' : 'kept apart'); fillPairing(); }).catch(oops);
    } else if (b.dataset.locStop) {
      api('/location/share/' + encodeURIComponent(b.dataset.locStop), { method: 'DELETE' }).then(function () { say('stopped sharing'); todayAt = 0; fillLocation(); if (viewNow().name === 'today') later(); }).catch(oops);
    } else if (b.dataset.saveSearch) {
      var sv = function (name) { return field('#search', name); };
      var sf = { enabled: !!view.querySelector('#search input[name="enabled"]:checked'), monthly_cap: numOrNull(sv('monthly_cap')) };
      if (sv('api_key')) sf.api_key = sv('api_key');
      say('saving place lookups');
      post('/search', sf, 'PUT').then(function () {
        var sk = view.querySelector('#search input[name="api_key"]');
        if (sk && sf.api_key) { sk.value = ''; sk.placeholder = 'A key is set. Leave blank to keep it'; }
        dirty = false;
        say('place lookups saved');
        refresh(true);
      }).catch(oops);
    } else if (b.dataset.saveOutdoors) {
      var ov = function (name) { return field('#outdoors', name); };
      var of = { weather: !!view.querySelector('#outdoors input[name="weather"]:checked'), pota: !!view.querySelector('#outdoors input[name="pota"]:checked'),
        pota_location: ov('pota_location'), pota_radius_km: numOrNull(ov('pota_radius_km')) };
      say('saving outdoors');
      post('/outdoors', of, 'PUT').then(function () { dirty = false; say('outdoors saved'); }).catch(oops);
    } else if (b.dataset.travelWake) {
      post('/travel/wake', {}).then(function () { say('looking now; the card updates in a moment'); setTimeout(refresh, 8000); }).catch(oops);
    } else if (b.dataset.generate) {
      post('/generate', {}).then(function () { say('pass started; the last pass line updates when it ends'); setTimeout(refresh, 30000); }).catch(oops);
    } else if (b.dataset.reconcile) {
      post('/reconcile', {}).then(function () { say('reconcile started; the last run line updates when it ends'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.saveTelegram) {
      var t = telegramForm();
      if (!t) return;
      say('saving telegram settings');
      b.disabled = true;
      post('/telegram', t, 'PUT').then(function () {
        // the fields already hold what was saved; only the two masks are
        // read back, so the card is right at once and the full reload
        // (six requests, a second each on the ship) comes later
        var tok = view.querySelector('#telegram input[name="token"]'), sec = view.querySelector('#telegram input[name="secret"]');
        if (tok && t.token) { tok.value = ''; tok.placeholder = 'A token is set. Leave blank to keep it'; }
        if (sec && t.secret) { sec.value = ''; sec.placeholder = 'A secret is set. Leave blank to keep it'; }
        dirty = false;
        say('telegram saved');
        b.disabled = false;
      }).catch(function (e) { say(e.message, true); b.disabled = false; });
    } else if (b.dataset.pick) {
      var kind = b.dataset.pick, ul = view.querySelector('[data-picked="' + kind + '"]');
      var empty = ul.querySelector('[data-empty]'); if (empty) empty.remove();
      var item = chatLists[kind].filter(function (x) { return x.id === b.dataset.id; })[0] || { id: b.dataset.id };
      var li = document.createElement('li'); li.dataset.id = item.id;
      li.innerHTML = labelOf(item) + ' <button class="small" data-unpick="' + kind + '">remove</button>';
      ul.appendChild(li); dirty = true; edits += 1;
      var find = view.querySelector('#chat input[name="' + kind + '-find"]');
      view.querySelector('[data-matches="' + kind + '"]').innerHTML = matchesHtml(kind, find ? find.value : '');
    } else if (b.dataset.unpick) {
      var k2 = b.dataset.unpick, ul2 = b.closest('ul');
      b.closest('li').remove(); dirty = true; edits += 1;
      if (!ul2.querySelector('li[data-id]')) ul2.innerHTML = '<li class="muted" data-empty="1">none picked</li>';
      var find2 = view.querySelector('#chat input[name="' + k2 + '-find"]');
      view.querySelector('[data-matches="' + k2 + '"]').innerHTML = matchesHtml(k2, find2 ? find2.value : '');
    } else if (b.dataset.saveChat) {
      var c = chatForm();
      if (!c) return;
      say('saving chat settings');
      post('/chat', c, 'PUT').then(function () { dirty = false; say('chat saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.chatWake) {
      post('/chat/wake', {}).then(function () { say('reader woken; the card updates when the pass ends'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.saveMail) {
      var mc = { enabled: !!view.querySelector('#mail input[name="enabled"]:checked'), model: field('#mail', 'model') };
      ['poll_minutes', 'backfill_hours', 'gate', 'escalate', 'max_daily_messages'].forEach(function (k) { var n = parseInt(field('#mail', k), 10); mc[k] = isNaN(n) ? null : n; });
      say('saving mail settings');
      post('/mail', mc, 'PUT').then(function () { dirty = false; say('mail saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.saveRead) {
      var rc = { enabled: !!view.querySelector('#read input[name="enabled"]:checked'), model: field('#read', 'model') };
      ['gate', 'escalate', 'max_daily_messages'].forEach(function (k) { var n = parseInt(field('#read', k), 10); rc[k] = isNaN(n) ? null : n; });
      say('saving read settings');
      post('/read/settings', rc, 'PUT').then(function () { dirty = false; say('read saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.saveBrowsing) {
      var bc = { enabled: !!view.querySelector('#browsing input[name="enabled"]:checked'), model: field('#browsing', 'model') };
      var hrs = parseInt(field('#browsing', 'interval_hours'), 10); bc.interval_hours = isNaN(hrs) ? null : hrs;
      var ex = view.querySelector('#browsing textarea[name="exclude"]');
      bc.exclude = (ex ? ex.value : '').split(/[\n,]/).map(function (x) { return x.trim(); }).filter(Boolean);
      say('saving browsing settings');
      post('/browsing/settings', bc, 'PUT').then(function () { dirty = false; say('browsing saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.browsingWake) {
      post('/browsing/wake', {}).then(function () { say('browsing reader woken; the card updates when the pass ends'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.saveReinsWork) {
      var kc = { enabled: !!view.querySelector('#reins-work input[name="enabled"]:checked'), auto_close: !!view.querySelector('#reins-work input[name="auto_close"]:checked'), model: field('#reins-work', 'model') };
      ['interval_minutes', 'max_daily'].forEach(function (k) { var n = parseInt(field('#reins-work', k), 10); if (!isNaN(n)) kc[k] = n; });
      say('saving coding work settings');
      post('/reins/work', kc, 'PUT').then(function () { dirty = false; say('coding work saved'); refresh(true); }).catch(oops);
    } else if (b.dataset.reinsWorkWake) {
      post('/reins/wake', {}).then(function () { say('coding work reader woken; the card updates when the pass ends'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.readWake) {
      post('/read/wake', {}).then(function () { say('reader woken'); setTimeout(refresh, 8000); }).catch(oops);
    } else if (b.dataset.mailWake) {
      post('/mail/wake', {}).then(function () { say('mail reader woken; the card updates when the pass ends'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.reviewWake) {
      post('/review/wake', {}).then(function () { say('review on its way; the card updates when it is made'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.briefWake) {
      post('/brief/wake', {}).then(function () { say('brief on its way; the card updates when it is made'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (b.dataset.webhook) {
      say('asking Telegram to send updates here');
      post('/telegram/webhook', {}).then(function (d) { say(d && d.ok ? 'webhook registered' : 'telegram said: ' + (d && d.description), !(d && d.ok)); }).catch(oops);
    } else if (b.dataset.wake) {
      post('/telegram/wake', {}).then(function () { say('reader woken; the card updates when it has read'); setTimeout(refresh, 20000); }).catch(oops);
    } else if (b.dataset.execWake) {
      // the pass follows within a second or two, so the card is read back soon after
      say('waking the executor');
      post('/exec/wake', {}).then(function () { say('executor woken; the card updates when the pass ends'); setTimeout(refresh, 5000); }).catch(oops);
    } else if (b.dataset.webhookInfo) {
      say('asking Telegram');
      api('/telegram/webhook').then(function (d) {
        var el = document.getElementById('webhook-info');
        if (!el) return;
        var when = d.last_error_date ? new Date(d.last_error_date * 1000).toISOString().replace('T', ' ').slice(0, 19) : '';
        el.textContent = 'Telegram holds url ' + (d.url || '(none: not registered)') + '; ' + (d.pending_update_count || 0) + ' updates waiting' +
          (d.last_error_message ? '; last delivery error ' + when + ': ' + d.last_error_message : '; no delivery error') + '.';
        say('');
      }).catch(oops);
    } else if (b.dataset.makeSecret) {
      // a fresh secret: 32 random bytes as hex, in the field until saved
      var bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      var hex = Array.prototype.map.call(bytes, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
      var secretEl = view.querySelector('#telegram input[name="secret"]');
      if (secretEl) { secretEl.value = hex; dirty = true; edits += 1; say('a secret is in the field; save telegram to keep it'); }
    } else if (b.dataset.saveReins) {
      var rcard = document.getElementById('reins-card');
      if (!rcard) return;
      var payload = {
        enabled: !!rcard.querySelector('input[name="enabled"]').checked,
        fallback_openrouter: !!rcard.querySelector('input[name="fallback_openrouter"]').checked,
        host: (rcard.querySelector('input[name="host"]').value || '').trim(),
        agent: (rcard.querySelector('input[name="agent"]').value || '').trim(),
        model: (rcard.querySelector('input[name="model"]').value || '').trim(),
        account: (rcard.querySelector('input[name="account"]').value || '').trim(),
      };
      post('/reins', payload, 'PUT').then(function () { dirty = false; say('Reins settings saved'); fillReins(true); }).catch(oops);
    } else if (b.dataset.testReins) {
      var outEl = document.getElementById('reins-test-out');
      b.disabled = true;
      if (outEl) outEl.textContent = 'testing Reins\u2026';
      post('/reins/test', {}).then(function (d) {
        b.disabled = false;
        if (outEl) outEl.textContent = d && d.ok ? ('OK (' + (d.secs || 0) + 's): ' + (d.text || '')) : ('Failed: ' + ((d && d.error) || 'error'));
        say(d && d.ok ? 'Reins test succeeded' : 'Reins test failed', !(d && d.ok));
      }).catch(function (e) { b.disabled = false; if (outEl) outEl.textContent = String(e.message || e); oops(e); });
    } else if (b.dataset.ownerDrop) {
      var dship = b.dataset.ownerDrop;
      if (!confirm('Revoke co-owner access for ' + dship + '?')) return;
      b.disabled = true;
      api('/owners/' + seg(dship), { method: 'DELETE' }).then(function () {
        say('revoked co-owner ' + dship); loadOwners().then(function () { refresh(true); });
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.ownerAccept) {
      var ahost = b.dataset.ownerAccept;
      var localBodies = lastState && Array.isArray(lastState.bodies) ? lastState.bodies.filter(function (x) { return x.id !== 'person/me'; }).length : 0;
      var localActs = lastState && Array.isArray(lastState.actions) ? lastState.actions.length : 0;
      var warn = (localBodies || localActs)
        ? ' This ship holds ' + localBodies + ' bodies and ' + localActs + ' open actions; local data will be hidden (not deleted) while connected, and any third-party shares here will pause.'
        : ' Any third-party shares on this ship will pause while connected.';
      if (!confirm('Connect this ship as a co-owner of ' + ahost + '?' + warn)) return;
      b.disabled = true;
      post('/owners/accept', { host: ahost }).then(function () {
        resetAfterModeChange();
        say('connected to ' + ahost);
        loadOwners().then(function () { refresh(true); });
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.ownerDecline) {
      var xhost = b.dataset.ownerDecline;
      b.disabled = true;
      post('/owners/decline', { host: xhost }).then(function () {
        say('declined co-owner offer from ' + xhost); loadOwners().then(function () { refresh(true); });
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.ownerLeave) {
      if (!confirm('Disconnect from the primary ship and return to this ship\'s local Orrery?')) return;
      b.disabled = true;
      post('/owners/leave', {}).then(function () {
        resetAfterModeChange();
        say('disconnected from primary ship');
        loadOwners().then(function () { refresh(true); });
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.ownerRetry) {
      loadOwners().then(function () { refresh(true); });
    } else if (b.dataset.dumpSend) {
      var df = document.getElementById('dump-form');
      if (!df) return;
      var txtEl = df.querySelector('#dump-text');
      var txt = (txtEl && txtEl.value || '').trim();
      if (!txt) { say('paste some text first', true); return; }
      var titleEl = df.querySelector('input[name="title"]');
      var kindEl = df.querySelector('select[name="kind"]');
      var tgtEl = df.querySelector('select[name="target"]');
      var spkEl = df.querySelector('select[name="speaker"]'), whenEl = df.querySelector('input[name="said_at"]'), srcEl = df.querySelector('input[name="source"]'), factsEl = df.querySelector('input[name="facts_only"]');
      var said = whenEl && whenEl.value ? new Date(whenEl.value) : null;
      b.disabled = true;
      say('submitting dump\u2026');
      post('/dump', {
        text: txt,
        title: titleEl ? titleEl.value.trim() : '',
        kind: kindEl ? kindEl.value : 'notes',
        target: tgtEl ? tgtEl.value : '',
        speaker: spkEl ? spkEl.value : '',
        said_at: said && !isNaN(said.getTime()) ? said.toISOString() : '',
        source: srcEl ? srcEl.value.trim() : '',
        facts_only: !!(factsEl && factsEl.checked),
      }).then(function () {
        b.disabled = false;
        if (txtEl) txtEl.value = '';
        if (titleEl) titleEl.value = '';
        if (srcEl) srcEl.value = '';
        if (whenEl) whenEl.value = '';
        dirty = false;
        say('processing pasted text\u2026');
        fillDumps(true);
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.dumpPickId) {
      var did = b.dataset.dumpPickId;
      var sel = view.querySelector('[data-dump-select="' + did + '"]');
      var val = sel ? sel.value : '';
      if (!val) { say('pick a body first', true); return; }
      b.disabled = true;
      post('/dumps/' + seg(did) + '/assign', { target: val })
        .then(function (d) { dirty = false; say('filed into ' + (d && d.target || val)); fillDumps(true); })
        .catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.dumpCreateId) {
      var cid = b.dataset.dumpCreateId;
      var nmEl = view.querySelector('[data-dump-new-name="' + cid + '"]');
      var spEl = view.querySelector('[data-dump-new-sphere="' + cid + '"]');
      var nm = nmEl ? nmEl.value.trim() : '';
      if (!nm) { say('give the new situation a name', true); return; }
      b.disabled = true;
      post('/dumps/' + seg(cid) + '/assign', { create_new: true, name: nm, sphere: spEl ? spEl.value : '' })
        .then(function (d) { dirty = false; say('Made ' + nm + ' and filed it.'); fillDumps(true); })
        .catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.dumpRetry) {
      b.disabled = true;
      post('/dumps/' + seg(b.dataset.dumpRetry) + '/retry', {})
        .then(function () { dirty = false; say('retrying dump\u2026'); fillDumps(true); })
        .catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.dumpView) {
      var vid = b.dataset.dumpView;
      var showText = function () { var box = document.getElementById('dump-raw-' + vid); if (box) { box.innerHTML = dumpText(vid); var fold = box.closest('details'); if (fold) fold.open = dumpOpen[vid] !== undefined; } };
      if (dumpOpen[vid] !== undefined) { delete dumpOpen[vid]; showText(); return; }
      api('/dumps/' + seg(vid)).then(function (d) { dumpOpen[vid] = (d && d.text) || ''; showText(); }).catch(oops);
    } else if (b.dataset.dumpDrop) {
      if (!confirm('Delete this dump and its text? What it already filed stays.')) return;
      api('/dumps/' + seg(b.dataset.dumpDrop), { method: 'DELETE' }).then(function () { dirty = false; say('dump removed'); fillDumps(true); }).catch(oops);
    } else if (b.dataset.export) {
      say('downloading snapshot');
      location.href = API + '/export';
    } else if (b.dataset.importCheck) {
      var fin = view.querySelector('#transfer input[name="bundle"]');
      var file = fin && fin.files && fin.files[0];
      if (!file) { say('pick a .jam snapshot file first', true); return; }
      var box = document.getElementById('import-preview');
      b.disabled = true;
      dirty = true;
      say('inspecting bundle');
      file.arrayBuffer().then(function (buf) {
        return api('/import?dry=1', {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream' },
          body: buf,
        }).then(function (summary) {
          pendingImport = { bytes: buf, confirm: summary.confirm, filename: file.name };
          if (box) box.innerHTML = importPreview(summary, file.name);
          say('bundle ready to import; review counts below');
          b.disabled = false;
        });
      }).catch(function (e) {
        pendingImport = null;
        if (box) box.innerHTML = '<p class="bad">' + esc(e.message) + '</p>';
        say(e.message, true);
        b.disabled = false;
      });
    } else if (b.dataset.importApply) {
      if (!pendingImport || !pendingImport.confirm) { say('inspect a bundle first', true); return; }
      b.disabled = true;
      say('importing snapshot');
      api('/import?confirm=' + encodeURIComponent(pendingImport.confirm), {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: pendingImport.bytes,
      }).then(function (d) {
        pendingImport = null;
        dirty = false;
        lastState = null; lastRev = null;
        seen = Object.create(null);
        extrasHeld = null; extrasAt = 0; factsHeld = null;
        tidyGone = Object.create(null); graphPos = Object.create(null); replied = Object.create(null);
        say('imported ' + (d.bodies || 0) + ' bodies, ' + (d.observations || 0) + ' observations, ' + (d.actions || 0) + ' actions from ' + (d.from_ship || ''));
        refresh(true);
      }).catch(function (e) {
        say(e.message, true);
        b.disabled = false;
      });
    } else if (b.dataset.importCancel) {
      pendingImport = null;
      dirty = false;
      var box2 = document.getElementById('import-preview');
      if (box2) box2.innerHTML = '';
      var fin2 = view.querySelector('#transfer input[name="bundle"]');
      if (fin2) fin2.value = '';
      say('');
    }
  });
  // the generator form as the API takes it; a blank key is left out so
  // the stored one stays; "off" reasoning is {"enabled": false}
  function field(scope, name) { var el = view.querySelector(scope + ' [name="' + name + '"]'); return el ? el.value.trim() : ''; }
  // a number left blank is sent as null, which clears the stored one so
  // the ship's default stands; a 0 there would stop the generator or hold
  // every message for good
  function numOrNull(v) { var n = parseInt(v, 10); return isNaN(n) ? null : n; }
  // the reins form sits inside the generator's wrapper, and has fields of the same names
  var GEN = '#generator [name="';
  function generatorForm() {
    var val = function (name) { var el = view.querySelector(GEN + name + '"]:not(#reins-card *)'); return el ? el.value.trim() : ''; };
    var effort = val('effort').toLowerCase();
    var g = { enabled: !!view.querySelector('#generator input[name="enabled"]:checked:not(#reins-card *)'), url: val('url'), model: val('model'),
      reasoning: effort === 'off' ? { enabled: false } : { effort: effort || 'high' },
      max_tokens: numOrNull(val('max_tokens')), max_actions: numOrNull(val('max_actions')),
      cooldown_minutes: numOrNull(val('cooldown_minutes')), max_daily: numOrNull(val('max_daily')),
      max_urgent: numOrNull(val('max_urgent')) };
    if (val('api_key')) g.api_key = val('api_key');
    return g;
  }
  // the telegram form as the API takes it; a blank token or secret is left
  // out so the stored one stays; people is JSON, and a parse error stops the
  // save with the message, so the form answers null
  function telegramForm() {
    var val = function (name) { return field('#telegram', name); };
    var people;
    try { people = JSON.parse(val('people') || '{}'); } catch (e) { say('people: ' + e.message, true); return null; }
    var t = { enabled: !!view.querySelector('#telegram input[name="enabled"]:checked'), public_url: val('public_url'), model: val('model'),
      chats: val('chats').split(',').map(function (c) { return c.trim(); }).filter(Boolean), people: people,
      gate: numOrNull(val('gate')), escalate: numOrNull(val('escalate')),
      max_daily_messages: numOrNull(val('max_daily_messages')) };
    if (val('token')) t.token = val('token');
    if (val('secret')) t.secret = val('secret');
    return t;
  }
  // the chat form as the API takes it: the typed lists plus the boxes
  // ticked beside them; people is JSON, and a parse error stops the save
  function chatForm() {
    var val = function (name) { return field('#chat', name); };
    function list(name) {
      return Array.prototype.map.call(view.querySelectorAll('#chat [data-picked="' + name + '"] li[data-id]'), function (li) { return li.dataset.id; });
    }
    var people;
    try { people = JSON.parse(val('people') || '{}'); } catch (e) { say('people: ' + e.message, true); return null; }
    var c = { enabled: !!view.querySelector('#chat input[name="enabled"]:checked'), dms: list('dms'), channels: list('channels'), people: people,
      read_own: !!view.querySelector('#chat input[name="read_own"]:checked'), send_dms: !!view.querySelector('#chat input[name="send_dms"]:checked'), model: val('model') };
    // a number left blank is sent as null, which clears the stored one
    // so the ship's default stands, never a zero that would hold every message
    ['poll_minutes', 'backfill_hours', 'gate', 'escalate', 'max_daily_messages'].forEach(function (k) {
      var n = parseInt(val(k), 10);
      c[k] = isNaN(n) ? null : n;
    });
    return c;
  }
  // the mint form as the API takes it; sensitive: write only rides with write
  function mintForm() {
    var val = function (name) { return field('#mint', name); };
    function picked(name) {
      return Array.prototype.map.call(view.querySelectorAll('#mint input[name="' + name + '"]:checked'), function (el) { return el.value; });
    }
    var write = picked('write').length > 0;
    var out = { name: val('name'), by: val('by'),
      scope: { kinds: picked('kinds'), actions: picked('actions'), write: write, sensitive: write && picked('sensitive').length ? 'write' : 'none' } };
    if (val('expires_days')) out.expires_days = Number(val('expires_days'));
    return out;
  }
  view.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.name || el.name.slice(-5) !== '-find') return;
    var kind = el.name.slice(0, -5);
    var box = view.querySelector('[data-matches="' + kind + '"]');
    if (box) box.innerHTML = matchesHtml(kind, el.value);
  });
  window.addEventListener('hashchange', function () { dirty = false; refresh(true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });

  // ---- the beacon stream, read raw (the initial event is named "old
  // /rev", which EventSource cannot subscribe to; it carries the current
  // rev, so a bump missed while nobody watched shows as a difference) ----
  var timer = null;
  // a re-render replaces every form on the page, so it waits while a
  // field has focus or while any field holds what has not been saved:
  // a token pasted into the telegram card was lost to a timed refresh
  // after a tab switch (2026-09-21). Saving clears the mark.
  var dirty = false;
  // every edit counted: a refresh whose fetches were out while one was
  // made does not draw over it
  var edits = 0;
  // Enter in a refine box presses its button.
  view.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key !== 'Enter' || !el || !el.dataset || !el.dataset.refineText) return;
    var btn = view.querySelector('[data-refine="' + el.dataset.refineText + '"]');
    // Focus leaves the box before the click, so a redraw is not held by it.
    if (btn) { e.preventDefault(); el.blur(); btn.focus(); btn.click(); }
  });
  function isFilterControl(el) {
    if (!el) return false;
    if (el.id === 'graph-find' || el.id === 'graph-past') return true;
    return !!(el.dataset && (el.dataset.explore !== undefined || el.dataset.facts !== undefined || el.dataset.kind !== undefined || el.dataset.search !== undefined || el.dataset.worldSphere !== undefined ||
      el.dataset.inboxSel !== undefined || el.dataset.inboxPick !== undefined || el.dataset.barMode !== undefined || el.dataset.barGo !== undefined || el.dataset.shFind !== undefined));
  }
  view.addEventListener('input', function (e) {
    var el = e.target;
    if (isFilterControl(el)) return;
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) { dirty = true; edits += 1; }
  });
  view.addEventListener('change', function (e) {
    var el = e.target;
    if (isFilterControl(el)) return;
    if (el && el.tagName === 'INPUT' && el.type === 'file' && el.name === 'bundle') {
      pendingImport = null;
      var box = document.getElementById('import-preview');
      if (box) box.innerHTML = '';
    }
    if (el && (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type === 'file'))) { dirty = true; edits += 1; }
  });
  ['input', 'change'].forEach(function (t) {
    view.addEventListener(t, function (e) {
      var el = e.target;
      if (el && el.dataset && el.dataset.facts !== undefined) factsFilter[el.dataset.facts] = el.value;
    });
  });
  function runSearch() {
    var inp = view.querySelector('[data-search="q"]'), slot = document.getElementById('search-results');
    if (!inp || !slot) return;
    var q = inp.value.trim();
    if (!q) { slot.innerHTML = ''; return; }
    slot.innerHTML = '<p class="muted">Searching\u2026</p>';
    api('/query?q=' + encodeURIComponent(q)).then(function (a) {
      var el = document.getElementById('search-results');
      if (el) el.innerHTML = searchResults(a);
    }).catch(function (e) {
      var el = document.getElementById('search-results');
      if (el) el.innerHTML = searchResults({ error: String(e.message || e) });
    });
  }
  view.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.facts !== undefined && e.target.tagName === 'INPUT') {
      e.preventDefault();
      factsFilter.offset = 0;
      fetchFacts();
    }
    if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.search === 'q') {
      e.preventDefault();
      runSearch();
    }
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-search-go]');
    if (!b) return;
    e.preventDefault();
    runSearch();
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-facts-show],[data-facts-page],[data-facts-source]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.factsPage !== undefined) factsFilter.offset = Math.max(0, (factsFilter.offset || 0) + 100 * Number(b.dataset.factsPage));
    else {
      factsFilter.offset = 0;
      if (b.dataset.factsSource !== undefined) {
        var kv = b.dataset.factsSource.split('|');
        factsFilter.source = kv[0]; factsFilter.source_id = kv.slice(1).join('|');
        var card = document.getElementById('facts-card');
        if (card) card.outerHTML = factsCard(lastState, null, factsFilter, worldSphere);
      }
    }
    fetchFacts();
  });
  ['input', 'change'].forEach(function (t) {
    view.addEventListener(t, function (e) {
      var el = e.target;
      if (!el || !el.dataset || el.dataset.explore === undefined) return;
      exploreFilter[el.dataset.explore] = el.value;
      redrawExplore(false);
    });
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-explore-kind],[data-explore-sort]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.exploreKind !== undefined) {
      exploreFilter.kind = b.dataset.exploreKind; exploreFilter.sort = ''; exploreFilter.desc = false; exploreFilter.attr = '';
      redrawExplore(true);
    } else {
      var col = b.dataset.exploreSort;
      exploreFilter.desc = exploreFilter.sort === col ? !exploreFilter.desc : false;
      exploreFilter.sort = col;
      redrawExplore(false);
    }
  });
  // a field has focus, or the hand is on the graph
  function fieldFocused() {
    if (graphView.touching) return true;
    var el = document.activeElement;
    return !!(el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && view.contains(el));
  }
  function editing() { return keepForm(dirty, fieldFocused(), true); }
  function bumped() {
    if (editing()) return;
    clearTimeout(timer);
    timer = setTimeout(function () { if (!editing()) refresh(); }, 300);
  }
  // A page left behind keeps its stream open in the browser's back and
  // forward store, and six of those leave no connection for the next page.
  var streamStop = null;
  window.addEventListener('pagehide', function () { if (streamStop) streamStop.abort(); });
  async function stream() {
    var streamDown = false;
    for (;;) {
      if (document.hidden) { await new Promise(function (r) { setTimeout(r, 1000); }); continue; }
      try {
        streamStop = new AbortController();
        var resp = await fetch(KEEP, { headers: { Accept: 'text/event-stream' }, signal: streamStop.signal });
        if (!resp.ok) {
          streamDown = true;
          say('live updates off', true);
          await new Promise(function (r) { setTimeout(r, 30000); });
          continue;
        }
        if (streamDown) { streamDown = false; say(''); }
        var rd = resp.body.getReader();
        var dec = new TextDecoder();
        var buf = '';
        for (;;) {
          var chunk = await rd.read();
          if (chunk.done) break;
          buf += dec.decode(chunk.value, { stream: true });
          var evs = buf.split(/\r?\n\r?\n/);
          buf = evs.pop();
          evs.forEach(function (ev) {
            if (document.hidden) return;
            var parsed = sseEvent(ev);
            var name = parsed.name, data = parsed.data;
            if (!name || name.slice(-4) !== '/rev') return;
            if (name.indexOf('old') === 0) { if (lastRev !== null && data && data !== lastRev) bumped(); if (data) lastRev = data; return; }
            if (data) lastRev = data;
            bumped();
          });
        }
      } catch (e) { /* the stream severed: reconnect below */ }
      await new Promise(function (r) { setTimeout(r, 3000); });
    }
  }
  function clipUtf8Bytes(txt, maxBytes) {
    if (typeof TextEncoder !== 'function') {
      var cut0 = txt.length > maxBytes;
      return { text: cut0 ? txt.slice(0, maxBytes) : txt, bytes: txt.length, cut: cut0 };
    }
    var enc = new TextEncoder();
    var raw = enc.encode(txt);
    if (raw.length <= maxBytes) return { text: txt, bytes: raw.length, cut: false };
    var end = maxBytes;
    while (end > 0 && (raw[end] & 0xc0) === 0x80) end -= 1;
    return { text: new TextDecoder().decode(raw.subarray(0, end)), bytes: raw.length, cut: true };
  }
  function loadDumpFile(f, ta) {
    f.text().then(function (txt) {
      var res = clipUtf8Bytes(txt, 262144);
      if (ta) { ta.value = res.text; dirty = true; edits += 1; }
      var titleEl = view.querySelector('#dump-form input[name="title"]');
      if (titleEl && !titleEl.value.trim()) titleEl.value = f.name.replace(/\.[^.]+$/, '');
      say('loaded ' + f.name + ' (' + res.bytes + ' B' + (res.cut ? '; trimmed to 256 KB' : '') + ')', res.cut);
    }).catch(oops);
  }
  view.addEventListener('change', function (ev) {
    var fin = ev.target;
    if (!fin || !fin.dataset || !fin.dataset.dumpFile) return;
    var f = fin.files && fin.files[0];
    if (!f) return;
    loadDumpFile(f, document.getElementById('dump-text'));
  });
  view.addEventListener('dragover', function (ev) {
    if (ev.target && ev.target.id === 'dump-text') ev.preventDefault();
  });
  view.addEventListener('drop', function (ev) {
    if (!ev.target || ev.target.id !== 'dump-text') return;
    var f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (!f) return;
    ev.preventDefault();
    loadDumpFile(f, ev.target);
  });
  if (ownerBannerEl) {
    ownerBannerEl.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (!b) return;
      if (b.dataset.ownerRetry) { loadOwners().then(function () { refresh(true); }); }
      else if (b.dataset.ownerLeave) {
        if (!confirm('Disconnect from the primary ship and return to this ship\'s local Orrery?')) return;
        b.disabled = true;
        post('/owners/leave', {}).then(function () {
          resetAfterModeChange();
          say('disconnected from primary ship');
          loadOwners().then(function () { refresh(true); });
        }).catch(function (err) { b.disabled = false; oops(err); });
      }
    });
  }
  // ==== the frame, app half ====
  // theme: follows the browser until the person picks one, then kept
  function themeNow() {
    return document.documentElement.getAttribute('data-theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  (function () {
    try { var t = localStorage.getItem('grubbery-theme'); if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
  })();
  Array.prototype.forEach.call(document.querySelectorAll('[data-icon]'), function (el) { el.innerHTML = icon(el.dataset.icon); });
  // the top bar and the phone bar mark the area on screen; the tab bar shows its
  // tabs. A page of its own, one sphere or one thing, has a way back instead
  var tabsEl = document.getElementById('tabs'), moreEl = document.getElementById('more'), dlgEl = document.getElementById('dlg');
  var tabsHtml = '';
  function drawChrome(r) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-area], [data-bar]'), function (a) {
      if ((a.dataset.area || a.dataset.bar) === r.area) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var list = tabList(r.area, lastState);
    var html = tabs(r.area, list, r.tab), at = tabsEl.contains(document.activeElement) ? document.activeElement : null;
    if (tabsHtml !== html) {
      tabsEl.innerHTML = tabsHtml = html;
      if (at) { at = twinOf(at, tabsEl.querySelectorAll('a')); if (at) at.focus({ preventScroll: true }); }
    }
    tabsEl.hidden = !list.length || !!r.id;
    var a = AREAS.filter(function (x) { return x.id === r.area; })[0];
    document.title = (a ? a.label + ' \u00b7 ' : '') + 'Orrery';
    if (moreEl) { moreEl.hidden = true; }
  }
  // the round button: who the page belongs to, by the name the ship has for them
  var shipName = '';
  // The ship answers one thing at a time, so the screen's own requests go first
  setTimeout(function () { fetch('/~/name', { credentials: 'include' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { shipName = /^~[a-z-]+$/.test(t) ? t : ''; drawAccount(); }, function () {}); }, 2500);
  function ownerName() { var me = lastState && index(lastState)[lastState.me || 'person/me']; return me && me.name && me.name !== 'me' ? me.name : ''; }
  function drawAccount() {
    var name = ownerName();
    document.getElementById('ava').textContent = (name || shipName.slice(1) || 'o').charAt(0).toUpperCase();
    document.getElementById('account-name').textContent = name || shipName || 'You';
    document.getElementById('account-ship').textContent = name ? shipName : '';
  }
  // find or do anything: names the page holds and what it can do, as typed.
  // Nothing here asks the ship; the last row hands the words to Today's bar
  function findList(words) {
    var q = words.trim().toLowerCase(), hit = function (s) { return String(s || '').toLowerCase().indexOf(q) >= 0; };
    var row = function (href, ic, name, sub) { return '<a class="row" href="' + href + '"><span class="mut">' + icon(ic) + '</span><span class="m"><b>' + esc(name) + '</b><div>' + esc(sub) + '</div></span></a>'; };
    var out = !q ? '' : ((lastState && lastState.bodies) || []).filter(function (b) { return hit(b.name) || (b.aliases || []).some(hit); })
      .sort(function (a, b) { return String(a.name).toLowerCase().indexOf(q) - String(b.name).toLowerCase().indexOf(q); })
      .slice(0, 7).map(function (b) { return row('#body/' + esc(b.id), ICONS[b.kind] ? b.kind : 'thing', b.name || b.id, b.kind); }).join('');
    AREAS.forEach(function (a) {
      if (!q || hit(a.label)) out += q ? row('#' + a.id, a.icon, a.label, 'Go there') : '';
      tabList(a.id, lastState).forEach(function (t) { if (q && hit(t[1])) out += row('#' + a.id + '/' + esc(t[0]), a.icon, t[1], 'In ' + a.label); });
    });
    return '<div class="rows">' + out + (q ? '<button type="button" class="row" data-find-all="1"><span class="mut">' + icon('search') + '</span><span class="m"><b>Search every fact and action</b><div>For ' + esc(words.trim()) + '</div></span></button>' : '') + '</div>' +
      (q ? '' : '<p class="hint">Type a name, a screen, or a few words.</p>');
  }
  function openFind() {
    openDialog('Find or do anything', '<div class="cmd">' + icon('search') + '<input type="text" id="find-in" aria-label="Find" autocomplete="off" placeholder="A person, a place, a plan or a screen"></div><div id="find-out" aria-live="polite">' + findList('') + '</div>', [{ label: 'New action', attr: 'data-find-new' }, { label: 'Close', attr: 'data-close' }]);
    document.getElementById('find-in').focus();
  }
  function findAll() {
    barMode = 'find'; barText = document.getElementById('find-in').value; closeDialog();
    if (route(location.hash).area === 'today') { var bi = document.getElementById('bar-text'); if (bi) bi.value = barText; } else location.hash = '#today';
    barGo();
  }
  dlgEl.addEventListener('input', function (e) { if (e.target.id === 'find-in') document.getElementById('find-out').innerHTML = findList(e.target.value); });
  dlgEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.id !== 'find-in' || !e.target.value.trim()) return;
    e.preventDefault();
    var first = document.querySelector('#find-out a.row');
    if (first) first.click(); else findAll();
  });
  dlgEl.addEventListener('click', function (e) {
    if (e.target.closest('a[href^="#"]')) closeDialog();
    else if (e.target.closest('[data-find-all]')) findAll();
    else if (e.target.closest('[data-find-new]')) newActionDialog();
  });
  document.getElementById('account').addEventListener('click', function (e) { if (e.target.closest('a')) this.hidePopover(); });
  // how old an answer is, in words
  function ageWords(ms) {
    var m = Math.round(ms / 60000);
    return m < 1 ? 'under a minute' : m === 1 ? 'a minute' : m < 90 ? m + ' minutes' : Math.round(m / 60) + ' hours';
  }
  // on a co-owner ship whose main ship is silent, every control that writes is off
  function applyWriteState() {
    if (mayWrite(ownerInfo)) return;
    Array.prototype.forEach.call(view.querySelectorAll('button'), function (b) { if (!isFilterControl(b)) b.disabled = true; });
  }
  // openDialog(title, body, buttons): the one native dialog; it holds focus and closes on Escape
  function openDialog(title, body, buttons) {
    if (!dlgEl.open) dlgFrom = document.activeElement;
    dlgEl.innerHTML = dialog(title, body, buttons);
    if (!dlgEl.open) dlgEl.showModal();
  }
  // the browser gives focus back to what opened the dialog, unless a redraw
  // behind it replaced that button: then its twin in the new drawing takes it
  var dlgFrom = null;
  function twinOf(el, all) { var key = function (x) { return x.tagName + (x.href || '') + JSON.stringify(x.dataset); }, k = key(el); return k === el.tagName + '{}' ? undefined : Array.prototype.filter.call(all, function (x) { return key(x) === k; })[0]; }
  function focusTwin(el) { var twin = el && !el.isConnected && twinOf(el, view.querySelectorAll('button, a')); if (twin) twin.focus({ preventScroll: true }); }
  dlgEl.addEventListener('close', function () { if (!dlgEl.open) focusTwin(dlgFrom); });
  function closeDialog() { if (dlgEl.open) dlgEl.close(); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button');
    if (t && t.dataset.themeToggle) {
      var next = themeNow() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('grubbery-theme', next); } catch (err) {}
    } else if (t && t.dataset.find) {
      openFind();
    } else if (t && t.dataset.more) {
      moreEl.hidden = !moreEl.hidden;
      t.setAttribute('aria-expanded', String(!moreEl.hidden));
    } else if (t && t.dataset.close && dlgEl.contains(t)) {
      closeDialog();
    } else if (moreEl && !moreEl.hidden && !(e.target.closest && e.target.closest('#more'))) {
      moreEl.hidden = true;
    }
  });

  // ==== areas, app half ====
  // One block for each area, with its DRAW entry (draws a screen from its
  // answers) and its click handlers. A click handler listens on view and checks its own
  // data attributes, as the handlers above do.

  // ---- area: today and inbox ----
  // Today's settings (the travel, weather, nudge and brief records) cost the
  // ship a read of many documents, so they are asked for at most every five
  // minutes, as the explorer's extras are; a failed read leaves the part out
  var todayHeld = null, todayAt = 0, todayP = null, todayMode = '';
  function todaySettings() {
    var mode = ownerInfo && ownerInfo.mode || '';
    if (todayHeld && mode === todayMode && Date.now() - todayAt < 300000) return Promise.resolve(todayHeld);
    if (todayP) return todayP;
    // the forecast and the location shares are read only when the settings say there is one, and a failed read leaves that card out
    todayP = api('/settings?lists=no').then(function (d) {
      var soft = function (path) { return api(path).catch(function () { return null; }); };
      return Promise.all([(d.weather_last || {}).forecast_at ? soft('/weather') : null, (d.travel || {}).position_at ? soft('/location') : null]).then(function (x) {
        todayP = null; todayHeld = Object.assign({}, d, { weather_doc: x[0], location_doc: x[1] }); todayAt = Date.now(); todayMode = mode; return todayHeld;
      });
    }, function (e) { todayP = null; return todayHeld || {}; });
   return todayP;
  }
  // Today is drawn from the state at once; the first read of the settings
  // takes the ship seconds, and its parts are drawn in when it answers
  function todaySoon() {
    var had = todayHeld, p = todaySettings();
    if (had) return p;
    p.then(function () { if (todayHeld && viewNow().name === 'today') refresh(); });
    return Promise.resolve({});
  }
  // the bar: its mode, what was typed, the wait in progress and the last answer
  var barMode = 'find', barText = '', barBusy = null, barResult = null, barTimer = 0, focusBar = false;
 DRAW.today = function (v, d, show) {
    var drew = show(today(d[0], openActions(d[0]), d[1] || {}, Date.now(), { mode: barMode, busy: barBusy, result: barResult }));
    if (drew) {
      var bi = document.getElementById('bar-text');
      if (bi) bi.value = barText;
    }
    return drew;
  };
  var inboxPick = '', inboxSel = { kind: '', about: '', by: '' };
  DRAW.inbox = function (v, d, show) {
    var hist = v.name === 'inbox:history', state = hist ? d[0] : d;
    var drew = show(inbox(hist ? d[1] : openActions(state), state, Date.now(), v.r.tab || 'waiting', { all: openActions(state), closed: hist ? d[1] : null, exec: todayHeld && todayHeld.exec_last, pick: inboxPick }));
    if (drew) {
      Array.prototype.forEach.call(view.querySelectorAll('[data-inbox-sel]'), function (s) { var k = s.dataset.inboxSel; s.value = inboxSel[k]; if (s.value !== inboxSel[k]) s.value = inboxSel[k] = ''; });
      inboxShow();
    }
    return drew;
  };
  // hides what the selects leave out, and shows the picked action beside the
  // list. It redraws nothing, so words typed under an action stay
  function inboxShow() {
    var rows = Array.prototype.slice.call(view.querySelectorAll('[data-inbox-pick]'));
    if (!rows.length) return;
    var items = Object.create(null);
    Array.prototype.forEach.call(view.querySelectorAll('.act[data-id]'), function (li) { items[li.dataset.id] = li; });
    var left = rows.filter(function (b) {
      var keep = (!inboxSel.kind || b.dataset.ofKind === inboxSel.kind) && (!inboxSel.by || b.dataset.ofBy === inboxSel.by) && (!inboxSel.about || b.dataset.ofAbout.split(' ').indexOf(inboxSel.about) >= 0);
      b.hidden = !keep; if (items[b.dataset.inboxPick]) items[b.dataset.inboxPick].hidden = !keep;
      return keep;
    });
    var on = left.filter(function (b) { return b.dataset.inboxPick === inboxPick; })[0] || left[0];
    // held from now on, so a newer action at the top does not take its place
    if (on) inboxPick = on.dataset.inboxPick;
    rows.forEach(function (b) {
      b.classList.toggle('on', b === on); b.setAttribute('aria-pressed', String(b === on));
      var li = items[b.dataset.inboxPick]; if (li) li.classList.toggle('off', b !== on);
    });
    view.querySelector('.cols.inbox').hidden = !on;
    view.querySelector('[data-none-left]').hidden = !!on;
  }
  // clicks: today and inbox
  function barOutDraw() {
    var el = document.getElementById('bar-out');
    if (el) el.innerHTML = barOut(barMode, barBusy, barResult);
    var go = view.querySelector('[data-bar-go]');
    if (go) go.disabled = !!barBusy;
  }
  function barGo() {
    if (barBusy) return;
    var inp = document.getElementById('bar-text');
    if (inp) barText = inp.value;
    var mode = barMode, req = barRequest(mode, barText, mayWrite(ownerInfo));
    if (req.error) { barResult = { error: req.error }; barOutDraw(); return; }
    var stage = { find: 'Searching', tell: 'Sending it to the ship', 'do': 'Waiting for the model' }[mode], t0 = Date.now();
    barBusy = { stage: stage, seconds: 0 }; barResult = null; barOutDraw();
    barTimer = setInterval(function () { if (barBusy) { barBusy.seconds = (Date.now() - t0) / 1000; barOutDraw(); } }, 1000);
    var opts = { method: req.method, cache: 'no-store', credentials: 'include' };
    if (req.body) { opts.headers = { 'content-type': 'application/json' }; opts.body = JSON.stringify(req.body); }
    fetch(API + req.path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { r: r, d: d && typeof d === 'object' ? d : {} }; });
    }).then(function (x) {
      barResult = x.r.ok ? Object.assign({ status: x.r.status }, x.d) : { status: x.r.status, error: x.d.error || x.d.description || 'The ship answered ' + x.r.status + '.' };
      if (x.r.ok && mode !== 'find') {
        barText = ''; dirty = false;
        var i2 = document.getElementById('bar-text'); if (i2) i2.value = '';
        if (mode === 'tell') api('/dumps').then(updateDumpBadge).catch(function () {}); else later();
      }
    }, function (e) { barResult = { error: 'The ship did not answer: ' + String(e.message || e) + '. Nothing was sent twice.' }; })
      .then(function () { clearInterval(barTimer); barBusy = null; barOutDraw(); });
  }
  function toLocalInput(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return '';
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + 'T' + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  // a status line that counts its seconds while something the ship does goes on
  function ticking(stage, seconds, then) {
    var t0 = Date.now(), n = 0;
    var iv = setInterval(function () {
      n = (Date.now() - t0) / 1000;
      if (n >= seconds) { clearInterval(iv); say(then); return; }
      say(stage + '. ' + Math.floor(n) + ' s');
      if (Math.floor(n) % 10 === 9) refresh();
    }, 1000);
    say(stage + '. 0 s');
  }
  var dueFor = '';
  function dueSave(due) {
    var err = document.getElementById('dlg-err');
    post('/actions/' + seg(dueFor) + '/due', { due: due }).then(function () { closeDialog(); say(due ? 'due date moved' : 'due date taken off'); later(); })
      .catch(function (e) { if (err) err.textContent = e.message; else oops(e); });
  }
  function newActionDialog() {
    var sits = (lastState && lastState.situations || []).map(function (id) { return index(lastState)[id]; }).filter(Boolean);
    openDialog('New action',
      '<div class="form"><label class="f">Kind<select class="i" id="new-kind"><option value="task">Task</option><option value="note">Note</option></select></label>' +
      '<label class="f">Title<input class="i" id="new-title" placeholder="Call the vet"></label>' +
      '<div class="f2"><label class="f">About<select class="i" id="new-about"><option value="">Nothing</option>' + sits.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.name || b.id) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">Due<input class="i" id="new-due" type="datetime-local"></label></div>' +
      '<label class="f">Note<textarea class="i" id="new-note"></textarea></label>' +
      '<label class="tog"><input type="checkbox" role="switch" id="new-high"><span>High priority, nag when late<small>Needs a due date.</small></span></label>' +
      '<p class="hint">You wrote it, so it is approved at once.</p><p class="bad" id="dlg-err" role="alert"></p></div>',
      [{ label: 'Add it', attr: 'data-new-save' }, { label: 'Cancel', attr: 'data-close' }]);
  }
  // addedSays(answer): what became of an action the owner typed
  function addedSays(d) {
    if (d && d.existing) return 'One like that is open already, so nothing was added';
    if (d && d.status && d.status !== 'proposed' && d.status !== 'approved') return 'Added. It is marked ' + d.status;
    return 'Added. It is under Approved in the Inbox';
  }
  function newActionSave() {
    var val = function (id) { return ((document.getElementById(id) || {}).value || '').trim(); }, err = document.getElementById('dlg-err');
    var title = val('new-title'), kind = val('new-kind'), due = val('new-due');
    if (!title) { err.textContent = 'Give it a title first.'; return; }
    var body = { kind: kind, title: title, by: 'owner' }, payload = {};
    if (val('new-about')) body.about = [val('new-about')];
    if (due) body.due = new Date(due).toISOString();
    if (val('new-note')) payload[kind === 'note' ? 'text' : 'notes'] = val('new-note');
    if (due && (document.getElementById('new-high') || {}).checked) payload.priority = 'high';
    if (Object.keys(payload).length) body.payload = payload;
    var btn = dlgEl.querySelector('[data-new-save]');
    if (btn) { if (btn.disabled) return; btn.disabled = true; }
    post('/act', body).then(function (d) {
      var made = addedSays(d);
      return (d && !d.existing && d.status === 'proposed' ? post('/actions/' + seg(d.id), { status: 'approved', by: 'page' }) : Promise.resolve()).then(function () { return made; });
    }).then(function (made) { closeDialog(); say(made); later(); }).catch(function (e) { if (btn) btn.disabled = false; err.textContent = e.message; });
  }
  dlgEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.dataset.dueSave !== undefined) { var v = (document.getElementById('due-in') || {}).value; if (!v) { var er = document.getElementById('dlg-err'); if (er) er.textContent = 'Pick a time, or choose No due date.'; return; } dueSave(new Date(v).toISOString()); }
    else if (b.dataset.dueNone !== undefined) dueSave(null);
    else if (b.dataset.newSave !== undefined) newActionSave();
  });
  view.addEventListener('input', function (e) { if (e.target && e.target.id === 'bar-text') barText = e.target.value; });
  view.addEventListener('change', function (e) {
    var k = e.target && e.target.dataset && e.target.dataset.inboxSel;
    if (k) { inboxSel[k] = e.target.value; inboxShow(); }
    if (e.target && e.target.dataset && e.target.dataset.shPush) {
      var all = e.target.checked;
      api('/policy').then(function (pol) { pol.peer_push = all ? 'all' : 'asks'; return post('/policy', pol, 'PUT'); }).then(function () { dirty = typedNote(); say(all ? 'every change is pushed' : 'only what asks something of you is pushed'); }).catch(function (er) { e.target.checked = !all; oops(er); });
    }
  });
  view.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'bar-text') { e.preventDefault(); barGo(); }
  });
  document.addEventListener('keydown', function (e) {
    if (!((e.ctrlKey || e.metaKey) && !e.altKey && e.key && e.key.toLowerCase() === 'k')) return;
    e.preventDefault();
    var bi = document.getElementById('bar-text');
    if (bi) { bi.focus(); bi.select(); } else if (!dlgEl.open) openFind();
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.dataset.barMode) {
      barMode = b.dataset.barMode; barResult = null;
      Array.prototype.forEach.call(view.querySelectorAll('[data-bar-mode]'), function (m) { m.setAttribute('aria-pressed', String(m === b)); });
      var bi = document.getElementById('bar-text'); if (bi) { bi.placeholder = b.dataset.ph || ''; bi.focus(); }
      barOutDraw();
    } else if (b.dataset.barGo) {
      barGo();
    } else if (b.dataset.answerOpen) {
      var abox = view.querySelector('[data-answer-box="' + b.dataset.answerOpen + '"]');
      if (abox) { abox.hidden = !abox.hidden; var at = abox.querySelector('textarea'); if (at && !abox.hidden) at.focus(); }
    } else if (b.dataset.inboxPick) {
      inboxPick = b.dataset.inboxPick; inboxShow();
    } else if (b.dataset.dueOpen) {
      dueFor = b.dataset.dueOpen;
      openDialog('Move the due date', '<label class="f">Due<input class="i" id="due-in" type="datetime-local" value="' + esc(toLocalInput(b.dataset.dueNow)) + '"></label>' +
        '<p class="hint">In your own clock. A late high action stops nagging once its due is ahead again.</p><p class="bad" id="dlg-err" role="alert"></p>',
        [{ label: 'Move it', attr: 'data-due-save' }, { label: 'No due date', attr: 'data-due-none' }, { label: 'Cancel', attr: 'data-close' }]);
    } else if (b.dataset.snoozeSet || b.dataset.snoozeClear) {
      var sid = b.dataset.snoozeSet || b.dataset.snoozeClear, pick = view.querySelector('[data-snooze-for="' + sid + '"]');
      var mins = b.dataset.snoozeClear ? 0 : Number(pick && pick.value) || 60;
      post('/actions/' + seg(sid) + '/snooze', { minutes: mins }).then(function () { say(mins ? 'snoozed' : 'awake again'); later(); }).catch(oops);
    } else if (b.dataset.newAction) {
      newActionDialog();
    } else if (b.dataset.catchUp) {
      post('/generate', {}).then(function () { ticking('Asked the ship for a pass', 60, 'The pass may still be running. New proposals appear here when it ends.'); }).catch(oops);
    } else if (b.dataset.lookLeave) {
      post('/travel/wake', {}).then(function () { todayHeld = null; ticking('Asked the ship to look at the drive', 12, 'Looked. The time to leave is updated if the ship could tell.'); setTimeout(refresh, 8000); }).catch(oops);
    } else if (b.dataset.lookNudge) {
      post('/nudge/wake', {}).then(function () { todayHeld = null; ticking('Looking for a good moment', 12, 'Looked. A nudge is sent only if one is worth it.'); setTimeout(refresh, 8000); }).catch(oops);
    } else if (b.dataset.makeBrief) {
      post('/brief/wake', {}).then(function () { todayHeld = null; ticking('Writing the brief', 30, 'The brief is written when the ship finishes.'); setTimeout(refresh, 15000); }).catch(oops);
    }
  });

  // ---- area: sharing ----
  // The one view, named sharing, draws every sharing screen; the keys page
  // is its own. What a screen draws is chosen by the address.
  // an old bookmark to the spheres page opens the new one
  if (location.hash === '#spheres') location.replace('#sharing/spheres');
  var shLast = { state: null, shares: null };
  // what a sphere's own tabs asked the ship for after they were drawn
  var shX = { id: '' };
  var shKeys = [];
  var shPollUntil = 0, shPollTimer = null, shTimer = null, shT0 = 0, shWaitFrom = Object.create(null), shThen = null;
  function shDrop() { shKeys.forEach(function (k) { tabCache.drop(k); }); shKeys = []; shX = { id: '' }; }
  // a press says what is under way, with the seconds, until the ship answers
  function shRun(stage, p) {
    var t0 = Date.now(), iv = setInterval(function () { say(stage + '. ' + Math.floor((Date.now() - t0) / 1000) + ' s'); }, 1000);
    say(stage + '. 0 s');
    var done = function () { clearInterval(iv); };
    p.then(done, done);
    return p;
  }
  // every wait on the page counts its seconds, once a second
  function shTicking() {
    if (shTimer) return;
    shT0 = Date.now();
    shTimer = setInterval(function () {
      var waits = view.querySelectorAll('.wait');
      if (!waits.length) { clearInterval(shTimer); shTimer = null; return; }
      var secs = (Date.now() - shT0) / 1000;
      Array.prototype.forEach.call(waits, function (el) { el.outerHTML = waitLine(el.textContent.replace(/\.\s*\d+\s*s\s*$/, '').trim(), secs); });
    }, 1000);
  }
  // a read that goes on without the page: look again every five seconds
  function shPoll() {
    if (shPollTimer) { clearTimeout(shPollTimer); shPollTimer = null; }
    var waiting = Array.prototype.some.call(view.querySelectorAll('.wait'), function (el) { return !el.closest('[data-poll="0"]'); });
    if (!waiting && Date.now() > shPollUntil) return;
    shPollTimer = setTimeout(function () { shPollTimer = null; if (viewNow().r.area === 'sharing') refresh(); }, 5000);
  }
  // a question before anything ends or changes: fn reads the dialog's fields and says false to keep it open
  function shAsk(title, body, label, danger, fn) {
    shThen = fn;
    openDialog(title, body, [{ label: label, attr: 'data-sh-go', danger: !!danger }, { label: 'Cancel', attr: 'data-close' }]);
  }
  function shNameOfHere(id) { return nameOfBody(id, lastState); }
  // what each sphere's tabs show of the ship's extra answers, from the last of them
  function shExtraFor(id, tab, d) {
    if (shX.id !== id) shX = { id: id };
    var f = shLast.shares && shLast.shares.sphere_follows && Object.keys(shLast.shares.sphere_follows).map(function (k) { return shLast.shares.sphere_follows[k]; }).filter(function (x) { return x.role === 'peer' && x.local === id; })[0];
    if (f && shFirstRead(f)) { shWaitFrom[id] = shWaitFrom[id] || Date.now(); shX.seconds = (Date.now() - shWaitFrom[id]) / 1000; } else { delete shWaitFrom[id]; shX.seconds = 0; }
    if (tab === 'contents') shX.priv = d[2] || shX.priv;
    if (tab === 'manage') shX.policy = d[2] || shX.policy;
    return shX;
  }
  // after a sphere's page is drawn: ask for what its tab shows from the ship, only now, and again only when the state moves
  function shGet(key, path, apply) {
    var held = tabCache.get(key, lastRev);
    if (held !== undefined) { apply(held, ''); return; }
    api(path).then(function (a) { tabCache.put(key, lastRev, a); if (shKeys.indexOf(key) < 0) shKeys.push(key); apply(a, ''); }).catch(function (e) { apply(null, String(e.message || e)); });
  }
  function shRepaint(id, tab) {
    var r = viewNow().r, slot = document.getElementById('sh-body');
    if (!slot || r.id !== id || r.tab !== tab) return;
    var t = document.createElement('div');
    t.innerHTML = spherePage(id, tab, shLast.state, shLast.shares, shX);
    var nb = t.querySelector('#sh-body');
    if (!nb) return;
    var box = document.activeElement, at = box && box.dataset && box.dataset.shFind !== undefined ? box.selectionStart : -1;
    slot.innerHTML = nb.innerHTML; shTicking(); applyWriteState();
    if (at >= 0 && (box = slot.querySelector('[data-sh-find]'))) { box.focus(); box.setSelectionRange(at, at); }
  }
  // an answer that comes back after the page went to another sphere is dropped
  function shFill(id, tab) {
    var x = shX, put = function (name) {
      return function (a, err) { if (x !== shX) return; x[name] = a || x[name]; x[name + 'Error'] = a ? '' : err; shRepaint(id, tab); };
    };
    if (tab === 'stays') {
      shGet('sh/preview/' + id, '/sphere-preview?sphere=' + encodeURIComponent(id), put('preview'));
      shGet('sh/private/' + id, '/private?rows=1', put('priv'));
    } else if (tab === 'changes') {
      var since = new Date(Date.now() - 14 * 86400000).toISOString();
      shGet('sh/found/' + id, '/rows?since=' + encodeURIComponent(since) + '&limit=500', put('found'));
    }
  }
  // the counts on the tab bar
  function shCounts(r, d) {
    var st = d[0], sh = r.tab === 'location' || r.tab === 'ships' || r.tab === 'pushes' || r.tab === 'private' ? shLast.shares : d[1], before = JSON.stringify(shCount);
    var m = shModel(st, sh);
    shCount.spheres = m.ok ? shNeeds(m).length : 0;
    shCount.matches = m.peers.reduce(function (n, f) { return n + (f.pending || []).length; }, 0);
    if (ownerInfo && Array.isArray(ownerInfo.offers)) shCount.ships = ownerInfo.offers.length;
    if (JSON.stringify(shCount) !== before) drawChrome(r);
  }
  // giving a sphere: where the three steps stand, kept while the page redraws
  var shareFlow = { n: 0, step: 1, sphere: '', personId: '', ship: '', mode: 'read', preview: null, result: null, person: null, t0: 0 };
  function shareFresh(sphere) { shareFlow = { n: shareFlow.n + 1, step: 1, sphere: sphere || '', personId: '', ship: '', mode: 'read', preview: null, result: null, person: null, t0: 0 }; }
  function shareForm() {
    var f = shareFlow, sp = ((lastState && lastState.bodies) || []).filter(function (b) { return b.id === f.sphere; })[0];
    return { sphere: f.sphere, personId: f.personId, ship: f.ship, mode: f.mode, person: f.person, sphereName: sp ? sp.name : (f.sphere === 'sphere/home' ? 'Home' : f.sphere),
      who: f.ship ? nameOfShip(f.ship, lastState) : f.person ? f.person.name : '', seconds: f.t0 ? (Date.now() - f.t0) / 1000 : 0 };
  }
  function shareHtml() { return shareStep(shareFlow.step, shareForm(), shareFlow.preview, shareFlow.result, lastState); }
  // a step the person pressed: its fields are read already, so no refresh guard is needed
  function shPaint(el, html) { el.innerHTML = html; }
  function shareRedraw() {
    if (viewNow().r.tab !== 'share') return;
    shPaint(view, shareHtml()); drawn = viewNow().here; dirty = false; shTicking();
  }
  function shareClick(a) {
    var f = shareFlow;
    if (a.shShareFor !== undefined) {
      shareFresh(a.shShareFor);
      if (location.hash === '#sharing/share') shareRedraw(); else location.hash = '#sharing/share';
    } else if (a.shCheck) {
      var root = document.getElementById('share-sphere-form') || view;
      f.sphere = shField(root, 'sphere'); f.personId = shField(root, 'ship');
      f.mode = (root.querySelector('input[name="mode"]:checked') || {}).value === 'edit' ? 'edit' : 'read';
      if (!f.sphere) { say('Choose a sphere first.', true); return; }
      if (!f.personId) { say('Choose who to share it with: type a name and pick one.', true); return; }
      var who = ((lastState && lastState.bodies) || []).filter(function (b) { return b.id === f.personId; })[0];
      f.person = who || null; f.ship = who && who.ship || '';
      if (!canGiveSphere(who)) { say('That person has no ship.', true); shareRedraw(); return; }
      f.step = 2; f.preview = null; f.result = null; f.t0 = Date.now();
      shareRedraw(); say('');
      var n = f.n;
      api('/sphere-preview?sphere=' + encodeURIComponent(f.sphere)).then(function (p) { return p; }, function (e) { return { error: String(e.message || e) }; }).then(function (p) {
        if (shareFlow.n !== n || shareFlow.step !== 2) return;
        shareFlow.preview = p; shareRedraw();
      });
    } else if (a.shBack) {
      f.step = 1; f.result = null; shareRedraw();
    } else if (a.shSend) {
      f.step = 3; f.result = null; f.t0 = Date.now(); shareRedraw();
      var m2 = f.n, ansKey = f.sphere + '|' + f.ship, ansWas = obj(obj(obj(shLast.shares).offer_answers)[ansKey]).at;
      shRun('Offering ' + shareForm().sphereName + ' to ' + shareForm().who, post('/sphere-share', { sphere: f.sphere, ship: f.ship, mode: f.mode })).then(function (r) { return r; }, function (e) { return { error: String(e.message || e) }; }).then(function (r) {
        shDrop();
        if (shareFlow.n !== m2) return;
        shareFlow.result = r && !r.error ? { ok: true, notified: !!r.notified } : { error: (r && r.error) || 'the ship did not say' };
        say(shareFlow.result.error ? shareFlow.result.error : 'Sent.', !!shareFlow.result.error); shareRedraw();
        if (shareFlow.result.notified) shHearBack(m2, ansKey, ansWas, 6);
      });
    } else return false;
    return true;
  }
  // their ship says a moment after the send whether it took the offer or refused it
  function shHearBack(n, key, was, left) {
    setTimeout(function () {
      if (shareFlow.n !== n || !shareFlow.result) return;
      api('/shares').then(function (s) {
        var a = obj(obj(s.offer_answers)[key]);
        if (shareFlow.n !== n || !shareFlow.result) return;
        if (!a.at || a.at === was) { if (left > 1) shHearBack(n, key, was, left - 1); return; }
        if (a.taken === false) { shareFlow.result.refused = a.why || 'no reason given'; shareRedraw(); }
      }, function () {});
    }, 1500);
  }
  DRAW.sharing = function (v, d, show) {
    if (v.name === 'keys') return show('<div class="sh">' + shTop('Keys') + keys(d[0], d[1], minted, ownerInfo) + '</div>');
    if (v.name === 'spheres') d = [d, shLast.shares];
    var r = v.r, st = d[0], second = d[1], own = r.tab === 'location' || r.tab === 'ships' || r.tab === 'pushes' || r.tab === 'private';
    if (!own) { shLast = { state: st, shares: second }; shCounts(r, d); }
    else { shLast.state = st || shLast.state; if (r.tab === 'location') shCount.location = ((second || {}).asks || []).length; }
    var html;
    if (r.id) html = spherePage(r.id, r.tab, st, second, shExtraFor(r.id, r.tab, d));
    else if (r.tab === 'share') html = shareHtml();
    else html = sharingTab(r.tab, { state: st, shares: second, loc: second, owners: own && r.tab === 'ships' ? second : ownerInfo, policy: second, priv: second, now: new Date().toISOString() });
    var drew = show(html);
    if (drew) { if (r.id) shFill(r.id, r.tab); shTicking(); shPoll(); }
    return drew;
  };
  // clicks: sharing. This listener runs before the older ones on the view
  // and takes the buttons inside the sharing screens, so each asks first
  // in the one dialog and says what stays.
  function shDone(msg, wait) { shDrop(); shared(msg, wait); }
  function shOffer(sphere, ship, mode, msg) {
    return shRun('Offering ' + shNameOfHere(sphere) + ' to ' + nameOfShip(ship, lastState), post('/sphere-share', { sphere: sphere, ship: ship, mode: mode }))
      .then(function (r) { shDone(r && r.notified ? msg + ' It reached their ship.' : msg + ' Their ship did not answer yet. It is offered when it does.'); }).catch(oops);
  }
  function shStopOne(sphere, ship) {
    return api('/sphere-share/' + sphere + '/' + encodeURIComponent(ship), { method: 'DELETE' });
  }
  function shAcceptSphere(host, sphere) {
    shRun('Accepting', post('/sphere-accept', { host: host, sphere: sphere })).then(function (r) {
      shDrop(); dirty = false;
      shPollUntil = Date.now() + 120000;
      say('Accepted. A sphere is made for it, and the first read begins.');
      if (r && r.local) location.hash = '#sharing/sphere/' + r.local + '/matches'; else refresh(true);
    }).catch(oops);
  }
  // file a thing: the new sphere is added before the old one is taken out, so it is never in Home for a moment on the way
  function shFile(id, to, from) {
    var b = ((lastState && lastState.bodies) || []).filter(function (x) { return x.id === id; })[0] || { id: id }, plan = shMovePlan(b, to, from);
    var p = plan.add ? post('/observe', { bodies: [], observations: [{ subject: id, attr: 'sphere', value: { ref: to }, at: shNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] }).then(allTaken) : Promise.resolve();
    plan.drop.forEach(function (o) { p = p.then(function () { return post('/retract', { id: o, note: 'moved to ' + to, by: 'page' }); }); });
    return p;
  }
  var shAdd = null, shSort = null;
  function shSortShow() {
    if (shSort.i >= shSort.ids.length) { closeDialog(); shDone('That was all of them.'); return; }
    openDialog('Filed nowhere, ' + (shSort.i + 1) + ' of ' + shSort.ids.length, shSortStep(lastState, shLast.shares, shSort.ids[shSort.i]), [{ label: 'Stop here', attr: 'data-sh-end' }]);
  }
  dlgEl.addEventListener('input', function (ev) {
    if (ev.target.name === 'sh-add-q' && shAdd) document.getElementById('sh-add-rows').innerHTML = shAddRows(lastState, shAdd.id, ev.target.value, shAdd.put);
  });
  view.addEventListener('input', function (ev) {
    var d = ev.target.dataset, slot = document.getElementById('sh-found');
    if (!d || d.shFind === undefined || !slot) return;
    shX.find = ev.target.value;
    slot.innerHTML = shFindRows(lastState, d.shFind, shX.find, shX.priv); applyWriteState();
  });
  function shSlug(name) { return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
  function shField(root, name) { var el = root.querySelector('[name="' + name + '"]'); return el ? el.value.trim() : ''; }
  function shNow() { return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }
  view.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button');
    if (!b || !b.closest('.sh')) return;
    var a = b.dataset, handled = true;
    if (shareClick(a) !== false) { ev.stopPropagation(); ev.preventDefault(); return; }
    if (a.shLook) {
      var offer = obj(obj(shLast.shares).sphere_offers)[a.host + '|' + a.sphere];
      if (!offer) { say('That offer is gone. The page is reading again.', true); refresh(true); }
      else {
        var fol = shModel(lastState, shLast.shares).peers.filter(function (f) { return f.host === offer.host && f.sphere === offer.sphere; })[0];
        openDialog('An offer from ' + nameOfShip(offer.host, lastState), acceptStep(1, Object.assign({ hostName: nameOfShip(offer.host, lastState), followed: !!fol, currentName: fol ? shNameOfHere(fol.local) : '' }, offer), {}, 0), [{ label: 'Close', attr: 'data-close' }]);
      }
    } else if (a.acceptSphere) {
      shAcceptSphere(a.host, a.sphere);
    } else if (a.declineSphere) {
      shAsk('Decline this offer?', '<p>The offer leaves your list. The other ship is not told, and nothing of it comes in.</p>', 'Decline', true, function () {
        post('/sphere-decline', { host: a.host, sphere: a.sphere }).then(function () { shDone('Declined.'); }).catch(oops);
      });
    } else if (a.acceptBody) {
      post('/accept', { host: a.host, id: a.id }).then(function () { shDone('Accepted.'); }).catch(oops);
    } else if (a.declineBody) {
      shAsk('Decline this offer?', '<p>The offer leaves your list and nothing of it comes in.</p>', 'Decline', true, function () {
        post('/decline', { host: a.host, id: a.id }).then(function () { shDone('Declined.'); }).catch(oops);
      });
    } else if (a.shFile) {
      var mt = shTargets(lastState, shLast.shares, a.sphere), fid = a.shFile, fs = a.sphere, fnm = shNameOfHere(fid);
      if (!mt.length) { say('There is no other sphere to move it to. Make one first.', true); return; }
      shAsk('Move ' + fnm, '<div class="form"><label class="f">Move to<select class="i" name="to">' + mt.map(function (t) { return '<option value="' + esc(t[0]) + '">' + esc(t[1]) + '</option>'; }).join('') + '</select></label>' +
        '<p class="hint">The people in the new sphere will see it. New changes stop reaching the people in the old one, and they keep what they already have.</p></div>', 'Move it', false, function (dlg) {
        var to = shField(dlg, 'to');
        shRun('Moving ' + fnm, shFile(fid, to, fs)).then(function () { shDone('Moved ' + fnm + ' to ' + shNameOfHere(to) + '.', true); }).catch(function (e) { shDone(''); oops(e); });
      });
    } else if (a.shAdd) {
      shAdd = { id: a.shAdd, put: {} };
      openDialog('Add things to ' + shNameOfHere(a.shAdd), '<label class="f">Find it<input class="i" name="sh-add-q" autocomplete="off" placeholder="Search people, places, plans"></label><div id="sh-add-rows" aria-live="polite"></div><p class="hint">Everyone in the sphere will see what you add.</p>', [{ label: 'Finished', attr: 'data-sh-end' }]);
    } else if (a.shSort) {
      shSort = { ids: shLoose(lastState).map(function (x) { return x.id; }), i: 0 };
      shSortShow();
    } else if (a.shGive) {
      var gf = document.getElementById('sh-give'), gt = shField(gf, 'sh-task'), gw = shField(gf, 'sh-who'), ga = shField(gf, 'sh-about');
      if (!gt) { say('Say what the task is first.', true); return; }
      if (!gw) { say('Choose who does it: type a name and pick one.', true); return; }
      shRun('Saving the task', post('/act', { kind: 'task', title: gt, about: [ga], by: 'owner', payload: { assignee: { ref: gw } } }).then(function (r) {
        if (r && r.existing) throw new Error('A task by that name is open already.');
        return r && r.status === 'proposed' ? post('/actions/' + seg(r.id), { status: 'approved', by: 'page' }) : r;
      })).then(function () { shDone('Saved for ' + shNameOfHere(gw) + '.', true); }).catch(oops);
    } else if (a.shNew) {
      shAsk('New sphere', '<div class="form"><label class="f">Name<input class="i" name="name" maxlength="60" placeholder="Garden, School, Band"></label><label class="f">What it is for<input class="i" name="summary" maxlength="200"></label><p class="hint">It starts with you alone. Nobody is told about it until you share it.</p></div>', 'Make it', false, function (dlg) {
        var name = shField(dlg, 'name'), slug = shSlug(name);
        if (!slug) { say('Give it a name first.', true); return false; }
        var id = 'sphere/' + slug, taken = ((lastState && lastState.bodies) || []).some(function (x) { return x.id === id; });
        if (taken) { say('There is a sphere of that name already.', true); return false; }
        var rows = shField(dlg, 'summary') ? [{ subject: id, attr: 'summary', value: shField(dlg, 'summary'), at: shNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] : [];
        shRun('Making ' + name, post('/observe', { bodies: [{ id: id, name: name }], observations: rows }).then(allTaken)).then(function () { shDone('Made ' + name + '.', id); }).catch(oops);
      });
    } else if (a.shGoneKeep) {
      var kn = shNameOfHere(a.shGoneKeep);
      shRun('Keeping ' + kn, post('/retract', { id: a.obs, note: 'the host stopped sharing it; kept as my own', by: 'owner' })).then(function () { shDone('Kept ' + kn + ' as your own sphere.', true); }).catch(oops);
    } else if (a.shGoneDel) {
      var gone = shNameOfHere(a.shGoneDel), kids = shCame(lastState, a.shGoneDel), from = shHost(lastState, a.shGoneDel), took = 0;
      var stay = shMembers(lastState, a.shGoneDel).filter(function (x) { return kids.indexOf(x) < 0; });
      shAsk('Delete ' + gone + ' and what came from it?', shGoneWords(gone, kids, stay.length), 'Delete', true, function () {
        var chain = Promise.resolve();
        // what stays leaves the sphere, so nothing points at one that is gone
        var letGo = function (x) {
          return rowsAt(x, 'sphere').filter(function (r) { return refIn(r) === a.shGoneDel; }).reduce(function (c, r) {
            return c.then(function () { return post('/retract', { id: r.obs, note: 'the sphere was deleted', by: 'owner' }); });
          }, Promise.resolve());
        };
        stay.forEach(function (x) { chain = chain.then(function () { return letGo(x); }); });
        // asked again now: a task or a mention may have come while the question was open
        var now = {};
        chain = chain.then(function () { return api('/state'); }).then(function (st) { shCame(st, a.shGoneDel).forEach(function (x) { now[x.id] = 1; }); });
        // the state holds only the winning facts, so each thing's whole history is read before it goes
        kids.forEach(function (x) {
          // one that is gone already went in an earlier try that stopped half way
          chain = chain.then(function () { return api('/body/' + seg(x.id)).catch(function (e) { if (e.status !== 404) throw e; }); }).then(function (full) {
            if (!full) return;
            if (!now[x.id] || !(full.observations || []).every(function (o) { return o.status === 'retracted' || shTheirs(o.attr, o, from); })) return letGo(x);
            took += 1;
            return api('/body/' + seg(x.id), { method: 'DELETE' });
          });
        });
        chain = chain.then(function () { return api('/body/' + seg(a.shGoneDel), { method: 'DELETE' }); });
        shRun('Deleting ' + gone, chain).then(function () { shDrop(); shDone('Deleted ' + gone + ' and ' + shPlural(took, 'thing') + '.', [a.shGoneDel]); }).catch(function (e) { shDone(''); oops(e); });
      });
    } else if (a.shAbout) {
      var ab = ((lastState && lastState.bodies) || []).filter(function (x) { return x.id === a.shAbout; })[0] || { id: a.shAbout, name: 'Home', attrs: {} };
      var aboutBox = b.closest('#sh-about'), nm = shField(aboutBox, 'sh-name'), sm = shField(aboutBox, 'sh-summary'), prior = rowsAt(ab, 'summary')[0];
      if (!nm) { say('Give it a name first.', true); return; }
      var ops = Promise.resolve();
      if (nm !== (ab.name || '')) ops = ops.then(function () { return post('/observe', { bodies: [{ id: ab.id, name: nm, aliases: ab.aliases || [] }], observations: [] }).then(allTaken); });
      if (sm !== (prior && typeof prior.value === 'string' ? prior.value : '')) {
        ops = ops.then(function () { return sm ? post('/observe', { bodies: [], observations: [{ subject: ab.id, attr: 'summary', value: sm, at: shNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] }).then(allTaken) : post('/retract', { id: prior.obs, note: 'cleared', by: 'owner' }); });
      }
      shRun('Saving ' + nm, ops).then(function () { dirty = false; shDone('Saved.', true); }).catch(oops);
    } else if (a.shDel) {
      var dn = shNameOfHere(a.shDel);
      shAsk('Delete ' + dn + '?', '<p>This removes the sphere from your ship and ends every share of it. Each ship it was shared with is told, and keeps what it already holds. There is no undo.</p>', 'Delete', true, function () {
        shRun('Deleting ' + dn, api('/body/' + seg(a.shDel), { method: 'DELETE' })).then(function () { shDrop(); location.hash = '#sharing/spheres'; say('Deleted ' + dn + '.'); }).catch(oops);
      });
    } else if (a.shStopAll) {
      var sid = a.shStopAll, ships = shPeople(shModel(lastState, shLast.shares), sid);
      shAsk('Stop sharing ' + shNameOfHere(sid) + ' with everyone?', '<p>' + esc(ships.map(function (p) { return p.name; }).join(', ')) + ' stop reading it at once, and their ships are told. They keep what they already have, and what you hold stays here. Nothing is deleted.</p>', 'Stop all sharing', true, function () {
        var chain = Promise.resolve();
        ships.forEach(function (p) { chain = chain.then(function () { return shStopOne(sid, p.ship); }); });
        shRun('Stopping', chain).then(function () { shDone('Stopped sharing with everyone.'); }).catch(function (e) { shDone(''); oops(e); });
      });
    } else if (a.unshareSphere) {
      var who = nameOfShip(a.ship, lastState), sn = shNameOfHere(a.unshareSphere);
      shAsk('Stop sharing ' + sn + ' with ' + who + '?', '<p>Reading stops both ways and their ship is told. ' + esc(who) + ' keeps what they already have, and what you hold stays here. Nothing is deleted.</p>', 'Stop sharing', true, function () {
        shRun('Stopping', shStopOne(a.unshareSphere, a.ship)).then(function () { shDone('Stopped sharing with ' + who + '.'); }).catch(oops);
      });
    } else if (a.shAgain) {
      shOffer(a.sphere, a.ship, a.mode, 'Offered again.');
    } else if (a.shAccess) {
      var wn = nameOfShip(a.ship, lastState);
      shAsk('Change what ' + wn + ' may do', '<div class="form"><label class="f">They may<select class="i" name="mode"><option value="edit"' + (a.mode === 'edit' ? ' selected' : '') + '>Read and add</option><option value="read"' + (a.mode === 'edit' ? '' : ' selected') + '>Read only</option></select></label><p class="hint">Less access applies at once. More access is a new offer, and they have to accept it.</p></div>', 'Send the change', false, function (dlg) {
        shOffer(a.sphere, a.ship, shField(dlg, 'mode') || a.mode, 'Change offered.');
      });
    } else if (a.sphereLeave) {
      var ln = a.name || 'this sphere', host = nameOfShip(a.host, lastState);
      shAsk('Leave ' + ln + '?', '<p>' + esc(host) + ' is told, and reading stops both ways. What you hold stays on this ship. Nothing more comes or goes.</p>', 'Leave', true, function () {
        shRun('Leaving', post('/sphere-leave', { host: a.host, sphere: a.sphere })).then(function () { shDrop(); location.hash = '#sharing/spheres'; say('Left ' + ln + '.'); }).catch(oops);
      });
    } else if (a.sync) {
      shRun('Asking their ships to read', post('/sync', {})).then(function () { shPollUntil = Date.now() + 45000; shDone('Reading now. What it brings shows here.'); }).catch(oops);
    } else if (a.pairThere) {
      var same = a.pairSame === '1';
      shRun(same ? 'Matching them' : 'Keeping them apart', post('/pairing', { key: a.pairKey, there: a.pairThere, same: same })).then(function (r) {
        shPollUntil = Date.now() + 45000;
        shDone((same ? 'Matched. ' : 'Kept apart. ') + (r && r.waiting ? r.waiting + ' left.' : 'Reading goes on.'));
      }).catch(oops);
    } else if (a.private) {
      post('/private', { id: a.private, private: a.keep === '1' }).then(function () { shDone(a.keep === '1' ? 'Kept to yourself.' : 'Shared again.'); }).catch(oops);
    } else if (a.ownerAdd) {
      var of = document.getElementById('owner-add-form'), nship = shField(of, 'ship'), nlabel = shField(of, 'label');
      if (!nship) { say('enter a ship name like ~work-ship', true); return; }
      shAsk('Give ' + nship + ' full access?', '<p>' + esc(nship) + ' may read and change everything in this orrery at once, the private and sensitive facts too, even before it accepts. Add only a ship you run yourself. You can revoke it here.</p>', 'Give full access', true, function () {
        shRun('Sending the offer', post('/owners', { ship: nship, label: nlabel })).then(function () { dirty = false; say('co-owner offer sent to ' + nship); loadOwners().then(function () { refresh(true); }); }).catch(oops);
      });
    } else if (a.ownerDrop) {
      var os = a.ownerDrop, waiting = a.waiting === '1';
      shAsk(waiting ? 'Cancel the offer to ' + os + '?' : 'Revoke ' + os + '?',
        waiting ? '<p>The offer is withdrawn. ' + esc(os) + ' has not answered, and nothing else changes on either ship.</p>'
          : '<p>' + esc(os) + ' loses its access to this orrery at once, and is told. Nothing on this ship is deleted. What ' + esc(os) + ' holds on its own ship stays there.</p>',
        waiting ? 'Cancel the offer' : 'Revoke', true, function () {
          shRun('Ending it', api('/owners/' + seg(os), { method: 'DELETE' })).then(function () { say(waiting ? 'Offer to ' + os + ' cancelled.' : 'Revoked ' + os + '.'); loadOwners().then(function () { refresh(true); }); }).catch(oops);
        });
    } else if (a.ownerAccept) {
      var ahost = a.ownerAccept, nb = lastState && Array.isArray(lastState.bodies) ? lastState.bodies.filter(function (x) { return x.id !== 'person/me'; }).length : 0, na = lastState && Array.isArray(lastState.actions) ? lastState.actions.length : 0;
      shAsk('Connect as a co-owner of ' + ahost + '?', '<p>This ship becomes a co-owner of ' + esc(ahost) + '. ' + (nb || na ? 'It holds ' + nb + ' bodies and ' + na + ' open actions. They are hidden, not deleted, while it is connected. ' : '') +
        'Any shares with other ships on this ship pause while it is connected. Disconnecting brings everything back.</p>', 'Connect', false, function () {
        shRun('Connecting', post('/owners/accept', { host: ahost })).then(function () { resetAfterModeChange(); say('Connected to ' + ahost + '.'); loadOwners().then(function () { refresh(true); }); }).catch(oops);
      });
    } else if (a.ownerDecline) {
      var xhost = a.ownerDecline;
      shAsk('Decline the offer from ' + xhost + '?', '<p>The offer is removed from this ship, and ' + esc(xhost) + ' is told and takes this ship off its list. Nothing else changes.</p>', 'Decline', true, function () {
        post('/owners/decline', { host: xhost }).then(function () { say('Declined the offer from ' + xhost + '.'); loadOwners().then(function () { refresh(true); }); }).catch(oops);
      });
    } else if (a.ownerLeave) {
      var pm = ownerInfo && ownerInfo.primary || 'the main ship';
      shAsk('Disconnect from ' + pm + '?', '<p>This ship goes back to its own orrery. Nothing is deleted: what this ship held shows again and its readers start again. ' + esc(pm) + ' is told, and stops treating this ship as a co-owner.</p>', 'Disconnect', true, function () {
        shRun('Disconnecting', post('/owners/leave', {})).then(function () { resetAfterModeChange(); say('Disconnected from ' + pm + '.'); loadOwners().then(function () { refresh(true); }); }).catch(oops);
      });
    } else if (a.shWho !== undefined) {
      shX.who = a.shWho;
      shRepaint(shX.id, 'changes');
    } else handled = false;
    if (handled) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  dlgEl.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button');
    if (!b) return;
    if (b.dataset.shEnd !== undefined) { closeDialog(); shDone(''); }
    else if (b.dataset.shPut && shAdd) {
      var add = shAdd, pid = b.dataset.shPut;
      b.disabled = true;
      shFile(pid, add.id, '').then(function () {
        add.put[pid] = true;
        var q = dlgEl.querySelector('[name="sh-add-q"]'), slot = document.getElementById('sh-add-rows');
        if (add === shAdd && q && slot) slot.innerHTML = shAddRows(lastState, add.id, q.value, add.put);
      }).catch(function (e) { b.disabled = false; b.closest('.row').querySelector('.m').insertAdjacentHTML('beforeend', '<div class="bad">' + esc(e.message) + '</div>'); });
    } else if (b.dataset.shSortTo !== undefined && shSort) {
      var to = b.dataset.shSortTo, line = shSort;
      if (!to) { line.i += 1; shSortShow(); return; }
      Array.prototype.forEach.call(dlgEl.querySelectorAll('button'), function (x) { x.disabled = true; });
      shFile(line.ids[line.i], to, '').then(function () { line.i += 1; if (dlgEl.open && line === shSort) shSortShow(); })
        .catch(function (e) { if (dlgEl.open) shSortShow(); dlgEl.querySelector('.hint').insertAdjacentHTML('beforebegin', '<p class="bad">' + esc(e.message) + '</p>'); });
    } else if (b.dataset.shGo) {
      var f = shThen;
      if (f && f(dlgEl) === false) return;
      shThen = null; closeDialog();
    } else if (b.dataset.acceptSphere) { closeDialog(); shAcceptSphere(b.dataset.host, b.dataset.sphere); }
    else if (b.dataset.declineSphere) {
      var h = b.dataset.host, sp = b.dataset.sphere;
      closeDialog();
      post('/sphere-decline', { host: h, sphere: sp }).then(function () { shDone('Declined.'); }).catch(oops);
    }
  });

  // ---- area: world ----
  // looking back: the state as of an earlier time, held while World is open
  var worldAsOf = null, mapKind = 'all', mapHeld = null;
  // the sphere World is narrowed to, '' for all; it filters in the page and is kept while World is open
  var worldSphere = '';
  function findState(d) {
    var l = Array.isArray(d) ? d : [d];
    for (var i = 0; i < l.length; i++) if (l[i] && Array.isArray(l[i].bodies)) return l[i];
    return null;
  }
  // the state the screen shows: the look back, or what this view was drawn from
  function drawnState() { return worldAsOf ? worldAsOf.state : findState(seen[viewNow().here]) || lastState; }
  // the screens of mine that carry the state, so the page's one copy of it follows them
  var STATE_VIEWS = { wsituations: 1, wgraph: 1, weverything: 1, wwatches: 1, wmap: 1, wfacts: 1, wlook: 1, wtidy: 1, cpages: 1, dump: 1 };
  function stateOfView(v, d) { return STATE_VIEWS[v.name] ? findState(d) : null; }
  // the whole of World: each tab drawn from its answers by worldTab, so the
  // tab on the bar and the screen are always the same
  function drawWorld(v, d, show) {
    if (v.name === 'body') {
      worldAsOf = null;
      var drewBody = show(thingPage('', d[0], d[1]));
      if (drewBody) { unmountGraph(); fillBodySharing(); fillBodyPrep(); }
      return drewBody;
    }
    var tab = worldTabFor(v.r), st = findState(d) || { bodies: [], actions: [] };
    if (!WASOF[tab]) worldAsOf = null;
    var data = { state: worldAsOf ? worldAsOf.state : st, asOf: worldAsOf ? worldAsOf.at : '', gone: tidyGone, sphere: worldSphere };
    if (tab === 'watches') data.watches = d[0];
    if (tab === 'map') { mapHeld = d[0]; data.map = d[0]; data.mapKind = mapKind; }
    if (tab === 'facts') data.facts = factsHeld;
    if (tab === 'graph') data.hidden = graphView.hidden;
    if (tab === 'graph' && worldSphere) data.state = sphereOnly(data.state, worldSphere);
    if (tab === 'look') { data.acts = d[1]; data.ex = d[2]; }
    // what the last clean-up did, from a record the page already holds
    if (tab === 'tidy') data.clean = (todayHeld && todayHeld.reconcile_last) || (extrasHeld && extrasHeld[1] && extrasHeld[1].records && extrasHeld[1].records.reconcile_last) || null;
    // the graph drawn already takes a new state in place: a redraw would
    // drop the hand on it and the find box's words
    if (tab === 'graph' && drawn === v.here && document.getElementById('graph') && !worldAsOf) { mountGraph(data.state); return true; }
    var drew = show(worldTab(tab, data));
    if (drew && tab === 'graph') mountGraph(data.state);
    if (drew && tab === 'look') fillRadar();
    return drew;
  }
  DRAW.world = drawWorld;
  // leaving World ends a look back
  window.addEventListener('hashchange', function () { if (worldAsOf && route(location.hash).area !== 'world') worldAsOf = null; });
  window.addEventListener('hashchange', function () { if (worldSphere && route(location.hash).area !== 'world') { worldSphere = ''; exploreFilter.sphere = ''; } });
  // the sphere choice narrows what is drawn, from the answers held
  view.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset || el.dataset.worldSphere === undefined) return;
    worldSphere = el.value; exploreFilter.sphere = worldSphere; dirty = false;
    redrawKept();
  });
  // the datetime-local value is the reader's clock; the ship wants UTC
  function asOfIso(local) { var t = new Date(local); return isNaN(t.getTime()) ? '' : t.toISOString().replace(/\.\d+Z$/, 'Z'); }
  // drawn again from the answer held, as when a move to a view seen before is made
  function redrawKept() {
    var v = viewNow();
    if (!v.cached || !seen[v.here]) { refresh(true); return; }
    drawn = '';
    drawSeen(v);
  }
  function dlgSay(msg) { var el = dlgEl.querySelector('#dlg-err'); if (el) { el.textContent = msg; el.hidden = !msg; } }
  function dlgVal(name) { var el = dlgEl.querySelector('[name="' + name + '"]'); return el ? el.value.trim() : ''; }
  function slugOf(t) { return String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }
  function isoNow() { return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }
  function knownAttrs(st) {
    var m = Object.create(null), kinds = (st && st.schema && st.schema.kinds) || {};
    ((st && st.bodies) || []).forEach(function (b) { Object.keys(b.attrs || {}).forEach(function (a) { m[a] = 1; }); });
    Object.keys(kinds).forEach(function (k) { ((kinds[k] && kinds[k].attrs) || []).forEach(function (a) { m[a] = 1; }); });
    return Object.keys(m).sort();
  }
  var DLG_ERR = '<p class="bad" id="dlg-err" role="alert" hidden></p>';
  // about, and an attribute or a value to start from: Edit and Fix the address open it so
  function factDialog(about, attr, value) {
    openDialog(value ? 'Edit a fact' : 'Record a fact', '<div class="form">' + wcField('About', wcInput('about', 'text', about || '', 'a name or an id', 'list="dlg-bodies" autocomplete="off"')) +
      '<div class="f2">' + wcField('Attribute', wcInput('attr', 'text', attr || '', 'needs, location, phone', 'list="dlg-attrs" autocomplete="off"')) + wcField('Value', wcInput('value', 'text', value || '', 'text, a date, or a person or place id')) + '</div>' +
      (value ? '<p class="hint">This files the new value. If the old one is wrong, strike it with Not true.</p>' : '') +
      '<div class="f2">' + wcField('True since', wcInput('since', 'date')) + wcField('How sure', wcSelect('conf', [['100', 'Certain'], ['80', 'Fairly sure'], ['50', 'A guess']], '100')) + '</div>' +
      wcDatalist('dlg-bodies', lastState) + '<datalist id="dlg-attrs">' + knownAttrs(lastState).map(function (a) { return '<option value="' + esc(a) + '"></option>'; }).join('') + '</datalist>' + DLG_ERR + '</div>',
      [{ label: 'Record it', attr: 'data-fact-save' }, { label: 'Cancel', attr: 'data-close' }]);
  }
  function ownerSays(id, attr, value) { return { subject: id, attr: attr, value: value, at: isoNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }; }
  // an end that was only recorded at the close goes with it, or the clock would still call it over
  function reopen(id, b) {
    var body = index(drawnState() || {})[id] || {};
    working(b, 'opening');
    var p = post('/observe', { bodies: [], observations: [ownerSays(id, 'status', 'open')] }).then(function (res) {
      var bad = ((res && res.observations) || []).filter(function (r) { return r && r.error; })[0];
      if (bad) throw new Error('the ship refused it: ' + bad.error);
    });
    rowsAt(body, 'ended').forEach(function (r) { if (r && r.obs) p = p.then(function () { return post('/retract', { id: r.obs, note: 'reopened', by: 'page' }); }); });
    var ends = timeOf(body, 'ends');
    p.then(function () { say(ends && ends <= isoNow() ? 'opened again, but its end time has passed, so it still shows as over' : 'opened again'); later(); }).catch(function (e) { unsettled(b); oops(e); });
  }
  function saveOutcome(btn) {
    var id = dlgVal('subject'), text = dlgVal('outcome');
    if (!text) { dlgSay('Say how it ended.'); return; }
    btn.disabled = true; dlgSay('');
    post('/observe', { bodies: [], observations: [ownerSays(id, 'outcome', text), ownerSays(id, 'status', 'closed')] }).then(function (res) {
      var bad = ((res && res.observations) || []).filter(function (r) { return r && r.error; })[0];
      if (bad) { btn.disabled = false; dlgSay('The ship refused it: ' + bad.error); return; }
      closeDialog(); say('closed'); later();
    }).catch(function (e) { btn.disabled = false; dlgSay('It was not saved: ' + e.message); });
  }
  function saveFact(btn) {
    var st = lastState || {}, about = dlgVal('about'), attr = dlgVal('attr'), value = dlgVal('value');
    var byName = (st.bodies || []).filter(function (b) { return String(b.name || '').toLowerCase() === about.toLowerCase(); });
    if (byName.length === 1) about = byName[0].id;
    if (!(st.bodies || []).some(function (b) { return b.id === about; })) { dlgSay('The ship does not know "' + about + '". Pick one of the names it offers, or add it first.'); return; }
    if (!attr || !value) { dlgSay('Say which attribute, and what its value is.'); return; }
    var since = dlgVal('since'), at = since ? asOfIso(since + 'T00:00:00') : isoNow();
    var val = (st.bodies || []).some(function (b) { return b.id === value; }) ? { ref: value } : value;
    btn.disabled = true; dlgSay('');
    post('/observe', { bodies: [], observations: [{ subject: about, attr: attr, value: val, at: at, by: 'owner', source: { kind: 'user', id: 'page' }, conf: parseInt(dlgVal('conf'), 10) || 100 }] }).then(function (res) {
      var r = res && res.observations && res.observations[0];
      if (r && r.error) { btn.disabled = false; dlgSay('The ship refused it: ' + r.error); return; }
      closeDialog(); say(r && r.existing ? 'the ship already held that' : 'recorded'); later();
    }).catch(function (e) { btn.disabled = false; dlgSay('It was not recorded: ' + e.message + '. What you typed is still here.'); });
  }
  function bodyDialog() {
    var kinds = ['situation', 'person', 'place', 'org', 'thing', 'activity', 'note'];
    openDialog('Add to the world', '<div class="form">' + wcField('What is it', wcSelect('kind', kinds.map(function (k) { return [k, k.replace(/^./, function (c) { return c.toUpperCase(); })]; }), 'situation')) +
      wcField('Name', wcInput('name', 'text', '', '', 'autocomplete="off"')) + wcField('Also known as', wcInput('aliases', 'text', '', 'email, phone, nickname, with commas')) +
      wcField('Or several at once', '<textarea class="i" name="many" rows="4" placeholder="One name a line. They are all made as the kind above."></textarea>', 'Sent fifty at a time.') +
      '<p class="hint">A name the ship already holds is left alone.</p><div id="file-progress"></div>' + DLG_ERR + '</div>', [{ label: 'Add it', attr: 'data-body-save' }, { label: 'Close', attr: 'data-close' }]);
  }
  // filing: batches of fifty to /observe, one after another. A stop says
  // how far it got; going on reads the state again first, so nothing is filed twice
  var filing = null;
  function makeBodies(kind, names, aliases, st) {
    var have = Object.create(null), out = [];
    ((st && st.bodies) || []).forEach(function (b) { have[b.id] = true; });
    var day = isoNow().slice(0, 10);
    names.forEach(function (nm) {
      var slug = slugOf(nm); if (!slug) return;
      var id = kind + '/' + (kind === 'situation' ? day + '-' : '') + slug;
      if (have[id]) return;
      have[id] = true;
      out.push({ id: id, kind: kind, name: nm.slice(0, 200), aliases: names.length === 1 ? aliases : [] });
    });
    return out;
  }
  function fileProgress() {
    var el = dlgEl.querySelector('#file-progress'); if (!el || !filing) return;
    el.innerHTML = filingWords(filing.done, filing.list.length, filing.error);
  }
  // the job is held here, so one still running never counts into the next
  function fileNext() {
    var job = filing;
    if (!job) return;
    var show = function () { if (job === filing) fileProgress(); };
    (function next() {
      var batch = batches(job.list.slice(job.done), 50)[0];
      job.error = ''; show();
      if (!batch) { if (job === filing) closeSoon(); return; }
      post('/observe', { bodies: batch, observations: [] }).then(function (res) {
        var bad = ((res && res.bodies) || []).filter(function (r) { return r && r.ok === false; })[0];
        job.done += batch.length;
        if (bad) { job.error = bad.error || 'the ship refused one'; show(); return; }
        next();
      }).catch(function (e) { job.error = e.message; show(); });
    })();
  }
  function closeSoon() { say('filed'); later(); }
  function saveBodies(btn) {
    var kind = dlgVal('kind'), many = dlgVal('many'), name = dlgVal('name');
    var names = (many ? many.split(/\r?\n/) : [name]).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!names.length) { dlgSay('Give it a name.'); return; }
    dlgSay('');
    var aliases = dlgVal('aliases').split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 32);
    var list = makeBodies(kind, names, aliases, lastState);
    if (!list.length) { dlgSay('The ship already holds all of those.'); return; }
    filing = { list: list, done: 0, error: '' };
    btn.disabled = true; fileNext();
  }
  function fileRest() {
    if (!filing) return;
    api('/state').then(function (s) {
      var have = Object.create(null); (s.bodies || []).forEach(function (b) { have[b.id] = true; });
      filing.list = filing.list.filter(function (b) { return !have[b.id]; }); filing.done = 0;
      lastState = s;
      if (!filing.list.length) { var pr = dlgEl.querySelector('#file-progress'); if (pr) pr.innerHTML = '<p role="status">All of it was filed already.</p>'; closeSoon(); return; }
      fileNext();
    }).catch(function (e) { filing.error = e.message; fileProgress(); });
  }
  dlgEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.dataset.outcomeSave) saveOutcome(b);
    else if (b.dataset.factSave) saveFact(b);
    else if (b.dataset.bodySave) saveBodies(b);
    else if (b.dataset.fileRest) fileRest();
    else if (b.dataset.pageSave) savePage(b);
    else if (b.dataset.pageLook) lookPage();
  });
  // a page filed under a plan by hand, or made the place for it
  function pageDialog(body) {
    var plans = pagePlans((lastState && lastState.bodies) || [], body);
    openDialog('File a page', '<div class="form">' + wcField('Web address', wcInput('url', 'url', '', 'https://')) +
      wcField('Under', wcSelect('plan', plans.opts, plans.cur)) +
      '<label class="tog" id="page-place"><input type="checkbox" name="place" role="switch"><span>This page is where it happens<small>Sets the location from the page.</small></span></label>' +
      '<div class="bar"><button type="button" class="btn s" data-page-look="1">What does it say now?</button></div><div id="page-look"></div>' + DLG_ERR + '</div>', [{ label: 'File it', attr: 'data-page-save' }, { label: 'Cancel', attr: 'data-close' }]);
    pagePlace();
  }
  // only a plan has a place a page can set
  function pagePlace() {
    var t = dlgEl.querySelector('#page-place'), can = /^(situation|activity)\//.test(dlgVal('plan'));
    if (!t) return;
    t.hidden = !can; t.style.display = can ? '' : 'none';
    if (!can) t.querySelector('input').checked = false;
  }
  dlgEl.addEventListener('change', function (e) { if (e.target.name === 'plan') pagePlace(); });
  function lookPage() {
    var url = dlgVal('url'), out = dlgEl.querySelector('#page-look');
    if (!/^https?:\/\//i.test(url)) { dlgSay('Type a web address first.'); return; }
    dlgSay(''); out.innerHTML = '<p class="muted">Looking\u2026</p>';
    api('/browsing/page?url=' + encodeURIComponent(url)).then(function (p) {
      var names = function (l) { return (l || []).map(function (x) { return esc(x.name || x.id); }).join(', ') || 'nothing'; };
      out.innerHTML = '<p class="sm">' + (p.skipped ? 'The ship never reads this site. ' : '') + 'Tied to: ' + names(p.tied) + '. Filed under: ' + names(p.filed) + '.</p>';
    }).catch(function (e) { out.innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; });
  }
  function savePage(btn) {
    var url = dlgVal('url'), plan = dlgVal('plan'), place = dlgEl.querySelector('[name="place"]');
    if (!/^https?:\/\//i.test(url) || !plan) { dlgSay('A web address and a plan are needed.'); return; }
    btn.disabled = true;
    (place && place.checked ? post('/browsing/place', { url: url, title: '', plan: plan }) : post('/browsing/file', { url: url, body: plan }))
      .then(function () { closeDialog(); say(place && place.checked ? 'made the place for it' : 'filed'); later(); })
      .catch(function (e) { btn.disabled = false; dlgSay('It was not filed: ' + e.message); });
  }

  // clicks: world
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var ds = b.dataset;
    if (ds.newFact) factDialog(ds.about, ds.attr, ds.value);
    else if (ds.chase) {
      working(b, 'drafting');
      post('/instruct', { text: 'Draft a short message chasing ' + ds.who + ' about ' + ds.name + '.', about: [ds.chase], apply: false }).then(function (d) {
        unsettled(b);
        var n = ((d && d.actions) || []).length;
        say(n ? 'proposed: see the inbox' : String((d && d.reply) || 'answered'));
        if (n) later();
      }).catch(function (e) { unsettled(b); oops(e); });
    } else if (ds.mapLookup) {
      // the ship has one route for its lookups and it runs them all; it cannot look up a single place
      working(b, 'asking');
      post('/geocode/wake', {}).then(function () { unsettled(b); say('the ship is running its place lookups for every place; the map updates when it finishes'); setTimeout(refresh, 15000); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (ds.undoStrike) {
      working(b, 'undoing');
      api('/corrections').then(function (list) {
        var c = (Array.isArray(list) ? list : []).filter(function (x) { return x.subject === ds.subject && x.attr === ds.attr && String(x.value) === ds.value; })[0];
        if (!c) throw new Error('the ship holds no strike on that value to take back');
        return api('/corrections/' + seg(c.id), { method: 'DELETE' });
      }).then(function () { say('taken back: the value may be written again'); later(); }).catch(function (e) { unsettled(b); oops(e); });
    } else if (ds.openPanel) {
      var panel = view.querySelector('[data-more-panel="' + ds.openPanel + '"]');
      if (panel) panel.hidden = !panel.hidden;
    } else if (ds.prepMe) {
      var slot = document.getElementById('body-prep');
      if (slot) { slot.innerHTML = '<p class="muted">Putting the dossier together\u2026</p>'; fillBodyPrep(true); }
    } else if (ds.tell) {
      var box = Array.prototype.filter.call(view.querySelectorAll('[data-instruct-text]'), function (t) { return t.dataset.instructText.indexOf(ds.tell + '|') === 0; })[0];
      if (box) { box.scrollIntoView({ block: 'center' }); box.focus(); }
    } else if (ds.graphKinds) {
      var only = ds.graphKinds;
      graphView.hidden = {};
      if (only !== 'all') Object.keys(KIND_COLORS).forEach(function (k) { if (k !== only) graphView.hidden[k] = true; });
      Array.prototype.forEach.call(view.querySelectorAll('[data-graph-kinds]'), function (c) { c.setAttribute('aria-pressed', String(graphChipOn(c.dataset.graphKinds, graphView.hidden))); });
      unmountGraph(); mountGraph(graphState);
    }
    else if (ds.newBody) bodyDialog();
    else if (ds.filePage) pageDialog(ds.body);
    else if (ds.reopen) reopen(ds.reopen, b);
    else if (ds.outcome) {
      openDialog('How it ended', '<div class="form"><input type="hidden" name="subject" value="' + esc(ds.outcome) + '"><p>' + esc(ds.name) + '</p>' + wcField('Outcome', wcInput('outcome', 'text', '', 'Repaired, 240 dollars', 'autocomplete="off"')) + '<p class="hint">It is closed when you save.</p>' + DLG_ERR + '</div>',
        [{ label: 'Close it', attr: 'data-outcome-save' }, { label: 'Cancel', attr: 'data-close' }]);
    }
    else if (ds.browsingUnrelate) {
      post('/browsing/unrelate', { url: ds.url, body: ds.body }).then(function () { say('taken back: it is not about that'); later(); setTimeout(function () { refresh(true); }, 800); }).catch(oops);
    } else if (ds.deleteBody && viewNow().name === 'body') {
      // the shared handler asks and deletes; once the body is gone its page has nothing to show
      [1500, 4000].forEach(function (ms) { setTimeout(function () { if (tidyGone[ds.deleteBody] && viewNow().name === 'body') location.hash = '#world'; }, ms); });
    }
    else if (ds.asofGo) {
      var inp = view.querySelector('[data-asof]'), iso = inp && inp.value ? asOfIso(inp.value) : '';
      if (!iso) { say('pick a date and time to look back to', true); return; }
      say('reading the world as of then\u2026');
      api('/state?at=' + encodeURIComponent(iso)).then(function (s) { worldAsOf = { at: inp.value, state: knownThen(s) }; dirty = false; say(''); redrawKept(); }).catch(oops);
    } else if (ds.asofNow) { worldAsOf = null; dirty = false; redrawKept(); }
    else if (ds.mapKind !== undefined) {
      mapKind = ds.mapKind;
      var all = document.getElementById('map-all');
      if (all && mapHeld) all.outerHTML = worldMap(mapHeld, lastState, mapKind);
    } else if (ds.mergeThis) {
      var into = (view.querySelector('[data-merge-into]') || {}).value;
      if (!into) { say('pick the one to fold this into', true); return; }
      if (!confirm('Merge ' + ds.mergeThis + ' into ' + into + '? Its facts move, what pointed at it points at ' + into + ', and ' + ds.mergeThis + ' goes. There is no undo.')) return;
      working(b, 'merging');
      post('/merge', { from: ds.mergeThis, into: into }).then(function () { tidyGone[ds.mergeThis] = true; say('merged'); location.hash = '#body/' + into; }).catch(function (er) { unsettled(b); oops(er); });
    } else if (ds.watchAdd) {
      var f = document.getElementById('watch-new'), kind = f.querySelector('[name="kind"]').value, w = { id: 'w' + Date.now().toString(36), type: kind };
      var lab = f.querySelector('[name="label"]').value.trim(); if (lab) w.label = lab;
      Array.prototype.forEach.call(f.querySelectorAll('[data-watch-for="' + kind + '"] [name]'), function (el) {
        var x = el.value.trim(); if (!x) return;
        w[el.name] = el.type === 'number' ? Number(x) : el.type === 'datetime-local' ? asOfIso(x) : x;
      });
      say('starting the watch');
      post('/watches', w).then(function () { dirty = false; say('watching ' + (w.label || kind)); refresh(true); }).catch(oops);
    } else if (ds.watchDrop) {
      if (!confirm('Stop watching this? Nothing else changes.')) return;
      api('/watches/' + encodeURIComponent(ds.watchDrop), { method: 'DELETE' }).then(function () { say('stopped'); refresh(true); }).catch(oops);
    } else if (ds.flightSave) {
      var fa = { url: field('#flight-api', 'fa-url') };
      var key = field('#flight-api', 'fa-key'); if (key) fa.key = key;
      post('/watches', { flight_api: fa }, 'PUT').then(function () { dirty = false; say('flight service saved'); refresh(true); }).catch(oops);
    }
  });
  view.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.watchKind) {
      Array.prototype.forEach.call(view.querySelectorAll('[data-watch-for]'), function (g) { g.hidden = g.dataset.watchFor !== el.value; });
    }
  });

  // ---- area: capture and journal ----
  // what each tab asked for, kept so a press can redraw it without asking again
  var readView = { reader: '', day: '' }, journalPick = null, weekPick = null;
  DRAW.capture = function (v, d, show) {
    var tab = captureTabFor(v.r), data;
    if (tab === 'dump') { data = { dumps: d[0], state: d[1] }; }
    else if (tab === 'read') data = { ex: d, reader: readView.reader, day: readView.day };
    else if (tab === 'browsing') data = { status: d[0], recent: d[1], state: lastState };
    else data = { follows: (d[0] || {}).follows || [], state: d[1] };
    var drew = show(captureTab(tab, data));
    if (drew && tab === 'dump') { updateDumpBadge(d[0]); scheduleDumpPoll(d[0]); }
    return drew;
  };
  DRAW.journal = function (v, d, show) {
    var tab = journalTabFor(v.r), data;
    if (tab === 'day') data = { brief_last: (d[0] || {}).brief_last, nudge: (d[0] || {}).nudge_last, briefs: d[1], picked: journalPick };
    else if (tab === 'week') data = { review_last: (d[0] || {}).review_last, reviews: d[1], picked: weekPick };
    else if (tab === 'body') data = { health_days: d[0], work_days: d[1] };
    else data = { world: d };
    var drew = show(journalTab(tab, data));
    if (drew && tab === 'day') fillDaySlots();
    return drew;
  };
  // the evening review and the weather are asked for after the brief is drawn, so the brief is never held up
  var slotHeld = {};
  function fillDaySlots() {
    [['/evening/last', 'evening-slot', eveningCard], ['/weather', 'weather-slot', weatherCard]].forEach(function (x) {
      var put = function (a) { var el = document.getElementById(x[1]); if (el) el.innerHTML = x[2](a); }, h = slotHeld[x[0]];
      if (h) put(h.a);
      if (h && Date.now() - h.at < EXTRAS_MS) return;
      api(x[0]).then(function (a) { slotHeld[x[0]] = { a: a, at: Date.now() }; put(a); }).catch(function (e) {
        var el = document.getElementById(x[1]); if (el && !h) el.innerHTML = '<p class="muted">' + esc(e.message) + '</p>';
      });
    });
  }
  var READER_WAKE = { telegram: '/telegram/wake', chat: '/chat/wake', mail: '/mail/wake', web: '/read/wake', browsing: '/browsing/wake' };
  // clicks: capture and journal
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var ds = b.dataset;
    if (ds.readReader !== undefined) { readView.reader = ds.readReader; redrawKept(); }
    else if (ds.wakeReader) {
      say('waking the reader\u2026');
      post(READER_WAKE[ds.wakeReader] || '/read/wake', {}).then(function () { say('reader woken; what it makes of new messages shows here within a minute'); setTimeout(refresh, 15000); }).catch(oops);
    } else if (ds.chatPeek) {
      var out = document.getElementById('peek-out');
      if (out) out.innerHTML = '<p class="muted">Counting\u2026</p>';
      api('/chat/peek').then(function (p) { var o = document.getElementById('peek-out'); if (o) o.innerHTML = peekWords(p); }).catch(function (er) { var o = document.getElementById('peek-out'); if (o) o.innerHTML = '<p class="bad">' + esc(er.message) + '</p>'; });
    } else if (ds.followStop) {
      post('/follow/stop', { path: ds.followStop }).then(function () { say('stopped following ' + ds.followStop); later(); }).catch(oops);
    } else if (ds.followWake) {
      post('/follow/wake', {}).then(function () { say('looking at every followed page; the list updates in a moment'); setTimeout(function () { refresh(true); }, 8000); }).catch(oops);
    } else if (ds.browsingPlace) {
      post('/browsing/place', { url: ds.url, title: '', plan: ds.body }).then(function () { say('made the place for it'); later(); setTimeout(function () { refresh(true); }, 800); }).catch(oops);
    } else if (ds.formTask) {
      post('/actions/' + seg(ds.formTask), { status: 'approved', by: 'page' }).then(function () { say('it is a task now'); later(); setTimeout(function () { refresh(true); }, 800); }).catch(oops);
    } else if (ds.formDrop) {
      post('/actions/' + seg(ds.formDrop), { status: 'dismissed', by: 'page', note: 'a half-finished form the owner dropped' }).then(function () { say('dropped'); later(); setTimeout(function () { refresh(true); }, 800); }).catch(oops);
    } else if (ds.journalDay !== undefined) { pickJournal('/briefs/', ds.journalDay, function (r) { journalPick = r; }); }
    else if (ds.journalWeek !== undefined) { pickJournal('/reviews/', ds.journalWeek, function (r) { weekPick = r; }); }
    else if (ds.copyDigest) {
      var pre = view.querySelector('pre');
      if (pre && navigator.clipboard) navigator.clipboard.writeText(pre.textContent).then(function () { say('copied'); }, function () { say('the browser would not copy it', true); });
    }
  });
  // an earlier day or week: asked for once, then drawn in place of the latest; an empty day goes back to the latest
  function pickJournal(path, day, set) {
    if (!day) { set(null); redrawKept(); return; }
    say('reading ' + day + '\u2026');
    api(path + encodeURIComponent(day)).then(function (r) { set(r); dirty = false; say(''); redrawKept(); }).catch(function (er) { dirty = false; redrawKept(); say(er.message === 'http 404' ? 'nothing is kept for that day' : er.message, true); });
  }
  view.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.readDay !== undefined) { readView.day = el.value; redrawKept(); }
    else if (el.dataset.journalDate !== undefined) { dirty = false; pickJournal('/briefs/', el.value, function (r) { journalPick = r; }); }
  });

  // ---- area: settings ----
  DRAW.settings = function (v, d, show) {
    var tab = tabList('settings').some(function (t) { return t[0] === v.r.tab; }) ? v.r.tab : 'assistant';
    var root = settingsRoot(), wasTab = root ? root.dataset.settingsTab : '';
    var drew = show(settingsTab(tab, d, ownerInfo, lastState));
    if (drew) {
      if (savedForm && Date.now() - savedForm.at < 300000 && !statusEl.classList.contains('bad')) settingsDrafts[savedForm.tab] = draftsDrop(settingsDrafts[savedForm.tab], savedForm.saved);
      savedForm = null;
      fillCalendars(); fillTemplates(); fillReins(); fillLog(wasTab !== tab);
      applyDrafts(); paintPeople();
    }
    return drew;
  };
  // What was typed and not saved is kept for each group as it is typed, so
  // opening another group, or a refresh, puts it back. What a save sent is
  // not put back: the ship holds it now.
  var settingsDrafts = {}, savedForm = null, logHeld = null, logWord = '';
  function settingsRoot() { return view.querySelector('[data-settings-tab]'); }
  function settingsFields() {
    var root = settingsRoot(), out = [];
    if (!root) return out;
    Array.prototype.forEach.call(root.querySelectorAll('input, textarea, select'), function (el) {
      var name = el.name || '';
      // a file, a filter, the calendar lists (filled later from the calendar) and the pause length are not forms
      if (el.type === 'file' || !(name || el.id) || el.dataset.search || el.closest('.picker') || /-find$/.test(name) || el.id === 'todo-cal' || el.id === 'event-cal') return;
      var host = el.id ? null : el.closest('[id]'), was, now;
      if (el.type === 'checkbox' || el.type === 'radio') { now = el.checked; was = el.defaultChecked; }
      else if (el.tagName === 'SELECT') { var dflt = Array.prototype.filter.call(el.options, function (o) { return o.defaultSelected; })[0] || el.options[0]; now = el.value; was = dflt ? dflt.value : ''; }
      // a hidden input's defaultValue follows its value, so the drawn one is kept beside it
      else { now = el.value; was = el.dataset.was !== undefined ? el.dataset.was : el.defaultValue; }
      out.push({ key: el.id ? '#' + el.id : '#' + (host ? host.id : '') + '/' + name, el: el, now: now, was: was });
    });
    var chat = document.getElementById('chat');
    ['dms', 'channels'].forEach(function (kind) {
      var ul = root.querySelector('[data-picked="' + kind + '"]');
      if (!ul || !chat) return;
      out.push({ key: '#chat/picked-' + kind, kind: kind, ul: ul, was: chat.dataset[kind === 'dms' ? 'wasDms' : 'wasChannels'] || '',
        now: Array.prototype.map.call(ul.querySelectorAll('li[data-id]'), function (li) { return li.dataset.id; }).join(',') });
    });
    return out;
  }
  // the drafts of the group on screen: what differs now, and what was kept for a field not drawn yet
  function noteDrafts() {
    var root = settingsRoot();
    if (!root) return;
    var tab = root.dataset.settingsTab, fields = settingsFields(), here = {}, next = draftsOf(fields), old = settingsDrafts[tab] || {};
    fields.forEach(function (f) { here[f.key] = true; });
    Object.keys(old).forEach(function (k) { if (!here[k] && !(k in next)) next[k] = old[k]; });
    settingsDrafts[tab] = next;
  }
  function applyDrafts() {
    var root = settingsRoot();
    if (!root) return;
    var tab = root.dataset.settingsTab, drafts = settingsDrafts[tab] || {}, fields = settingsFields(), byKey = {};
    fields.forEach(function (f) { byKey[f.key] = f; });
    var todo = draftsApply(drafts, fields.map(function (f) { return { key: f.key, was: f.was }; }));
    todo.forEach(function (t) {
      var f = byKey[t.key];
      if (f.kind) {
        f.ul.outerHTML = pickedList(f.kind, t.value ? t.value.split(',') : []);
        var find = view.querySelector('#chat input[name="' + f.kind + '-find"]'), box = view.querySelector('[data-matches="' + f.kind + '"]');
        if (box) box.innerHTML = matchesHtml(f.kind, find ? find.value : '');
      } else if (f.el.type === 'checkbox' || f.el.type === 'radio') f.el.checked = !!t.value;
      else f.el.value = t.value;
    });
    if (todo.length) { dirty = true; edits += 1; }
    prefPaint(); paintPeople(); chatChips();
    noteDrafts();
  }
  view.addEventListener('input', noteDrafts);
  view.addEventListener('change', noteDrafts);
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (b && settingsRoot() && Object.keys(b.dataset).some(function (k) { return k.indexOf('save') === 0; })) {
      var host = b.closest('#reins-card, #generator, #telegram, #chat, #mail, #read, #browsing, #travel, #rhythm, #outdoors, #search, #reins-work, #prefs, #approve-form, #push-form');
      var skip = b.dataset.save ? '#' + b.dataset.save : host ? (host.id === 'prefs' ? '#pref' : host.id === 'reins-card' ? '#reins-card/' : '#' + host.id + '/') : '', saved = {};
      noteDrafts();
      var tab = settingsRoot().dataset.settingsTab, held = settingsDrafts[tab];
      if (skip) Object.keys(held).forEach(function (k) { if (k.indexOf(skip) === 0) saved[k] = held[k]; });
      savedForm = { at: Date.now(), tab: tab, saved: saved };
    }
    setTimeout(noteDrafts, 0);
  });
  // the Assistant's model tabs, the schema's kind chips, the text editors, the copy of the agents' address
  function showOnly(attr, name) {
    Array.prototype.forEach.call(view.querySelectorAll('[' + attr + ']'), function (p) { p.hidden = p.getAttribute(attr) !== name; });
  }
  function prefLines() { var box = document.getElementById('pref-list'); return box ? box.value.split('\n').map(function (t) { return t.trim(); }).filter(Boolean) : []; }
  function prefPaint() {
    var box = document.getElementById('pref-list'), slot = document.getElementById('pref-rows');
    if (box && slot) slot.innerHTML = prefRows(prefLines());
  }
  function prefSet(lines) { var box = document.getElementById('pref-list'); if (box) { box.value = lines.join('\n'); dirty = true; edits += 1; prefPaint(); noteDrafts(); } }
  function prefAdd(text) { var t = String(text || '').trim(); if (t) prefSet(prefLines().concat(t)); }
  // the people rows are drawn again from the hidden box that holds the saved shape, and from the state's names
  function peopleMapOf(host) {
    var box = host.querySelector('input[name="people"]');
    try { var m = JSON.parse(box ? box.value || '{}' : '{}'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch (e) { return {}; }
  }
  function paintPeople() {
    Array.prototype.forEach.call(view.querySelectorAll('[data-people]'), function (host) {
      var slot = host.querySelector('[data-people-rows]'), more = [];
      try { more = JSON.parse(slot.dataset.accounts || '[]'); } catch (e) {}
      var map = peopleMapOf(host);
      slot.innerHTML = peopleRows(host.dataset.people, map, personAccounts(map, more), lastState);
    });
    chatChips();
  }
  function chatChips() {
    var chat = document.getElementById('chat');
    if (!chat) return;
    ['dms', 'channels'].forEach(function (k) {
      var chip = chat.querySelector('[data-chat-open="' + k + '"]');
      if (chip) chip.textContent = chatChipText(k, chat.querySelectorAll('[data-picked="' + k + '"] li[data-id]').length);
    });
    var pc = chat.querySelector('[data-chat-open="people"]'), rows = chat.querySelectorAll('[data-people-rows] .row');
    if (pc) pc.textContent = chatChipText('people', rows.length);
  }
  // the habits and anything else the state fills in once it is here
  function fillStateSlots(cold) {
    var slot = view.querySelector('[data-state-slot="habits"]');
    if (slot && !slot.firstChild && lastState) slot.innerHTML = habitsCard(lastState);
    // Settings, Rules opened first is drawn with ids: the names come with the first state,
    // and only then: a later one would bring back a fact just taken back
    var struck = cold && view.querySelector('[data-state-slot="struck"]'), doc = seen[viewNow().here];
    if (struck) fillRules();
    if (struck && doc) struck.innerHTML = setStruck(doc.corrections, lastState);
    if (view.querySelector('[data-people]')) paintPeople();
  }
  function personPeople() {
    return ((lastState && lastState.bodies) || []).filter(function (b) { return b.kind === 'person'; });
  }
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button, a');
    if (!b || !b.dataset) return;
    if (b.dataset.modelTab) {
      modelTab = b.dataset.modelTab; showOnly('data-model-panel', modelTab);
      Array.prototype.forEach.call(view.querySelectorAll('[data-model-tab]'), function (t) { if (t.closest('.seg')) t.setAttribute('aria-pressed', String(t.dataset.modelTab === modelTab)); });
    } else if (b.dataset.schemaKind) {
      showOnly('data-schema-panel', b.dataset.schemaKind);
      Array.prototype.forEach.call(view.querySelectorAll('[data-schema-kind]'), function (t) { t.setAttribute('aria-pressed', String(t === b)); });
    } else if (b.dataset.editText) {
      var box = view.querySelector('[data-edit-box="' + b.dataset.editText + '"]'), shown = box && box.hidden;
      if (box) box.hidden = !shown;
      var vw = view.querySelector('[data-edit-view="' + b.dataset.editText + '"]'); if (vw) vw.hidden = !!shown;
    } else if (b.dataset.copyAddress) {
      var addr = (window.location ? window.location.origin : '') + AGENT_PATH;
      if (!navigator.clipboard) { say('copy by hand: ' + addr, true); return; }
      navigator.clipboard.writeText(addr).then(function () { say('copied the address'); }, function () { say('copy failed: ' + addr, true); });
    } else if (b.dataset.prefDrop !== undefined) {
      var lines = prefLines(); lines.splice(Number(b.dataset.prefDrop), 1); prefSet(lines);
    } else if (b.dataset.chatOpen) {
      var open = b.getAttribute('aria-pressed') !== 'true';
      Array.prototype.forEach.call(view.querySelectorAll('[data-chat-open]'), function (c) { c.setAttribute('aria-pressed', String(open && c === b)); });
      Array.prototype.forEach.call(view.querySelectorAll('[data-chat-panel]'), function (p) { p.hidden = !(open && p.dataset.chatPanel === b.dataset.chatOpen); });
    } else if (b.dataset.personEdit !== undefined) {
      var row = b.closest('.row'), host = b.closest('[data-people]'), map = peopleMapOf(host);
      var end = row.querySelector('.e');
      end.innerHTML = personPicker('person_pick', personPeople(), { blank: 'Nobody', current: map[b.dataset.personEdit] || '', placeholder: 'Type a name' }) +
        setBtn('Set', 'data-person-set="' + esc(b.dataset.personEdit) + '"', 's p') + setBtn('Cancel', 'data-person-cancel="1"', 's q');
      end.querySelector('.picker-q').focus();
    } else if (b.dataset.personSet !== undefined) {
      var h2 = b.closest('[data-people]'), m2 = peopleMapOf(h2), pick = b.closest('.row').querySelector('input[name="person_pick"]');
      if (pick && pick.value) m2[b.dataset.personSet] = pick.value; else if (pick && pick.value === '' && b.closest('.row').querySelector('.picker-q').value.trim() === 'Nobody') delete m2[b.dataset.personSet];
      else { say('pick a person from the list, or Nobody', true); return; }
      h2.querySelector('input[name="people"]').value = JSON.stringify(m2); dirty = true; edits += 1; paintPeople(); noteDrafts();
    } else if (b.dataset.personCancel) {
      paintPeople();
    } else if (b.dataset.personNew) {
      var h3 = b.closest('[data-people]'), inp = h3.querySelector('input[name="people_add"]'), acct = inp.value.trim();
      if (!acct) { say('type the account first', true); return; }
      var slot = h3.querySelector('[data-people-rows]'), more = [];
      try { more = JSON.parse(slot.dataset.accounts || '[]'); } catch (x) {}
      if (more.indexOf(acct) < 0) more.push(acct);
      slot.dataset.accounts = JSON.stringify(more); inp.value = ''; paintPeople();
      Array.prototype.forEach.call(slot.querySelectorAll('[data-person-edit]'), function (btn2) { if (btn2.dataset.personEdit === acct) btn2.click(); });
    }
    setTimeout(chatChips, 0);
  });
  view.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Enter' && el && el.name === 'pref_add') { e.preventDefault(); prefAdd(el.value); el.value = ''; }
  });
  // the write log is asked for when Advanced opens, drawn from what is held
  // on a refresh, and narrowed where it is
  function drawLog() { var slot = document.getElementById('log-rows'); if (slot) slot.innerHTML = logTable(logHeld, logWord); }
  function fillLog(opened) {
    if (!document.getElementById('log-rows')) return;
    if (opened) logWord = '';
    var q = view.querySelector('[data-search="log"]');
    if (q) q.value = logWord;
    if (logHeld) drawLog();
    if (logHeld && !opened) return;
    api('/log').then(function (list) { logHeld = list; drawLog(); }).catch(function (e) {
      var now = document.getElementById('log-rows');
      if (now) now.innerHTML = '<p class="bad">The log could not be read: ' + esc(String(e.message || e)) + '. The rest of Settings still works.</p>';
    });
  }
  view.addEventListener('input', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.search === 'log') { logWord = el.value; if (logHeld) drawLog(); }
  });
  // the rules group: the policy is read again before a save, so only what the form shows changes
  function savePolicy(b, change) {
    working(b, 'saving');
    api('/policy').then(function (pol) {
      if (!pol || typeof pol !== 'object') throw new Error('the policy could not be read');
      return post('/policy', policyWith(pol, change), 'PUT');
    }).then(function () { unsettled(b); dirty = false; say('rules saved'); refresh(true); }).catch(function (e) { unsettled(b); oops(e); });
  }
  var ruleBodies = [], tmplEdit = null;
  function formError(text) { var el = dlgEl.querySelector('[data-form-error]'); if (el) el.textContent = text; }
  function drawTemplate(focus) {
    openDialog(tmplEdit.id ? 'Edit a template' : 'New template', templateForm(tmplEdit.name, tmplEdit.rows), [{ label: 'Cancel' }, { label: 'Save it', attr: 'data-template-save' }]);
    var all = dlgEl.querySelectorAll(focus);
    if (all.length) all[all.length - 1].focus();
  }
  function readTemplate() {
    tmplEdit.name = dlgEl.querySelector('[name="template_name"]').value;
    var titles = dlgEl.querySelectorAll('[name="step_title"]'), afters = dlgEl.querySelectorAll('[name="step_after"]');
    tmplEdit.rows = tmplEdit.rows.map(function (r, i) { return Object.assign({}, r, { title: titles[i].value, after: afters[i].value }); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.saveAuto) {
      var boxes = Array.prototype.slice.call(view.querySelectorAll('[data-auto-kind]')), kind = function (x) { return x.dataset.autoKind; };
      savePolicy(b, { shown: boxes.map(kind), on: boxes.filter(function (x) { return x.checked; }).map(kind) });
    } else if (b.dataset.savePush) {
      var val = function (n) { return view.querySelector('#push-form [name="' + n + '"]').value.trim(); };
      if (!/^[1-9]\d*$/.test(val('retention_days'))) { say('keep old facts for: give a number of days, 1 or more', true); return; }
      savePolicy(b, { push: val('push'), retention_days: val('retention_days'), sensitive: val('sensitive') });
    } else if (b.dataset.newRule) {
      (lastState ? Promise.resolve(lastState) : api('/state')).then(function (s) {
        ruleBodies = s.bodies || [];
        openDialog('New rule', ruleForm(ruleBodies), [{ label: 'Cancel' }, { label: 'Keep the rule', attr: 'data-rule-save' }]);
      }).catch(oops);
    } else if (b.dataset.ruleSave) {
      var f = function (n) { return dlgEl.querySelector('[name="rule_' + n + '"]'); };
      var made = ruleFrom({ effect: f('effect').value, kind: f('kind').value, about: f('about').value, until: f('until').value, closes: f('closes').checked }, ruleBodies);
      if (made.error) { formError(made.error); return; }
      b.disabled = true;
      post('/rules', made.rule).then(function () { closeDialog(); say('rule kept'); fillRules(); }).catch(function (err) { b.disabled = false; formError(String(err.message || err)); });
    } else if (b.dataset.editTemplate !== undefined) {
      var id = b.dataset.editTemplate;
      api('/templates').then(function (all) {
        var doc = id ? obj(obj(all)[id]) : {};
        tmplEdit = { id: id, held: obj(all), doc: doc, name: doc.name || '', rows: id ? templateRows(doc) : [{ step: {}, title: '', after: '' }] };
        drawTemplate('[name="template_name"]');
      }).catch(oops);
    } else if (b.dataset.stepAdd) {
      readTemplate();
      tmplEdit.rows.push({ step: {}, title: '', after: tmplEdit.rows.length ? String(tmplEdit.rows.length - 1) : '' });
      drawTemplate('[name="step_title"]');
    } else if (b.dataset.stepOut !== undefined) {
      readTemplate();
      tmplEdit.rows = stepOut(tmplEdit.rows, Number(b.dataset.stepOut));
      drawTemplate('[data-step-add]');
    } else if (b.dataset.templateSave) {
      readTemplate();
      if (!tmplEdit.name.trim()) { formError('Give it a name.'); return; }
      var tmpl = templateFrom(tmplEdit.doc, tmplEdit.name, tmplEdit.rows);
      if (!tmpl.steps.length) { formError('Give it at least one step.'); return; }
      b.disabled = true;
      post('/templates/' + seg(tmplEdit.id || templateId(tmplEdit.name, tmplEdit.held)), tmpl, 'PUT').then(function () { closeDialog(); say('template saved'); fillTemplates(); }).catch(function (err) { b.disabled = false; formError(String(err.message || err)); });
    }
  });
  // the ship answers one request at a time: the menu's count waits behind the screen
  loadOwners().then(function () { refresh(true); api('/dumps').then(updateDumpBadge).catch(function () {}); });
  stream();
  setInterval(function () { if (!document.hidden) refresh(); }, 60000);
})();
