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
  // a stamp as the reader's own clock shows it, in local time; the ship
  // speaks UTC and a stamp it cannot parse is shown as it came
  function fmtTime(t) {
    if (!t) return '';
    var d = new Date(String(t));
    if (isNaN(d.getTime())) return esc(String(t).replace('T', ' ').replace('Z', ''));
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds());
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
  function phase(b, now) {
    var st = timeOf(b, 'status');
    if (st === 'closed' || st === 'cancelled') return st;
    var end = timeOf(b, 'ended') || timeOf(b, 'ends');
    var start = timeOf(b, 'started') || timeOf(b, 'starts');
    now = now || new Date().toISOString();
    if (end && end <= now) return 'over';
    if (start && start <= now) return 'under way';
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
  function situationCards(ids, state, limit) {
    var byId = index(state);
    var pending = Object.create(null);
    ((state && state.actions) || []).forEach(function (a) { (a.about || []).forEach(function (id) { pending[id] = (pending[id] || 0) + 1; }); });
    function startOf(b) { return timeOf(b, 'started') || timeOf(b, 'starts'); }
    var open = (ids || []).map(function (id) { return byId[id] || { id: id, name: id, attrs: {} }; });
    open.sort(function (a, b) {
      var sa = startOf(a), sb = startOf(b);
      if (sa !== sb) { if (!sa) return 1; if (!sb) return -1; return sa < sb ? -1 : 1; }
      var na = pending[a.id] || 0, nb = pending[b.id] || 0;
      if (na !== nb) return nb - na;
      return (a.name || a.id).toLowerCase() < (b.name || b.id).toLowerCase() ? -1 : 1;
    });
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
  function bodies(state, gone) {
    var n = (state.bodies || []).length;
    var out = '<h1>Bodies <span class="muted">' + n + '</span></h1>' +
      '<div class="graph-bar"><input id="graph-find" placeholder="find a body by name" aria-label="find a body">' +
      Object.keys(KIND_COLORS).map(function (k) {
        return '<label class="box"><input type="checkbox" data-kind="' + k + '"' + (DEFAULT_HIDDEN[k] ? '' : ' checked') + '> <i class="dot" style="background:' + KIND_COLORS[k] + '"></i>' + esc(k) + '</label>';
      }).join('') +
      '<label class="box"><input type="checkbox" id="graph-past"> past situations</label>' +
      '<span class="muted">tap a body to centre on it; drag to move, pinch or wheel to zoom</span>' +
      '<span class="muted" id="graph-alone"></span></div>' +
      '<div class="graph"><canvas id="graph" aria-label="the bodies and their connections"></canvas>' +
      '<aside id="graph-pane" class="card">' + emptyPane() + '</aside></div>' + tidyCard(state, false, gone);
    if (!n) out += '<p class="muted">Nothing observed yet.</p>';
    return out;
  }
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
      var n = String(b.name || '').trim().toLowerCase();
      if (n && n.charAt(0) !== '~') put(b.kind + '|name|' + n + (b.kind === 'situation' ? '|' + dayOf(b) : ''), b, b.kind === 'situation' ? 'the same name, the same day' : 'the same name', false);
    });
    function rank(b) { return (b.id === me ? 1e9 : 0) + (b.ship ? 1e6 : 0) + Object.keys(b.attrs || {}).length; }
    Object.keys(groups).forEach(function (k) {
      var g = groups[k], strong = g.some(function (x) { return x.strong; });
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        var a = g[i].b, b = g[j].b;
        if (a.id === b.id) continue;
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
  // each body with no connection at all with a delete
  function tidyCard(state, open, gone) {
    // what the owner merged or deleted from this page is gone from the
    // list at once, whatever a refresh caught mid-way brings back
    gone = gone || {};
    var dupes = dupesOf(state).filter(function (d) { return !gone[d.from.id] && !gone[d.into.id]; }), g = graphOf(state, true, true);
    var linked = Object.create(null);
    g.nodes.forEach(function (n) { linked[n.id] = true; });
    var loose = g.all.filter(function (n) { return !linked[n.id] && !gone[n.id] && n.id !== (state.me || 'person/me'); });
    if (!dupes.length && !loose.length) return '<div id="tidy"></div>';
    var out = '<details class="card" id="tidy"' + (open ? ' open' : '') + '><summary>Tidy: ' + dupes.length + ' possible duplicate' + (dupes.length === 1 ? '' : 's') +
      ', ' + loose.length + ' with no connection</summary>';
    if (dupes.length) {
      out += '<h3>Possible duplicates</h3><ul class="links">' + dupes.map(function (d) {
        return '<li><a href="#body/' + esc(d.from.id) + '">' + esc(d.from.name || d.from.id) + '</a> into <a href="#body/' + esc(d.into.id) + '">' + esc(d.into.name || d.into.id) + '</a> ' +
          '<span class="muted">' + esc(d.into.kind) + ', ' + esc(d.why) + '</span> <button class="small" data-merge="' + esc(d.from.id) + '" data-into="' + esc(d.into.id) + '">merge</button></li>';
      }).join('') + '</ul>';
    }
    if (loose.length) {
      out += '<h3>No connection</h3><p class="muted">Nothing links these to anything else. Some are worth keeping for what they say; the rest can go.</p><ul class="links">' + loose.map(function (n) {
        var facts = Object.keys(n.body.attrs || {}).length;
        return '<li><a href="#body/' + esc(n.id) + '">' + esc(n.name) + '</a> <span class="muted">' + esc(n.kind) + ' &middot; ' + facts + (facts === 1 ? ' fact' : ' facts') + '</span> ' +
          '<button class="small danger" data-delete-body="' + esc(n.id) + '" data-name="' + esc(n.name) + '">delete</button></li>';
      }).join('') + '</ul>';
    }
    return out + '</details>';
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
  function body(v, state) {
    var out = '<h1>' + esc(v.name || v.id) + ' <span class="muted">' + esc(v.id) + '</span></h1>';
    if (v.kind === 'situation') {
      var ph = phase(v), start = timeOf(v, 'started') || timeOf(v, 'starts'), end = timeOf(v, 'ended') || timeOf(v, 'ends');
      out += '<p class="phase">' + esc(ph) +
        (start ? ' <span class="muted">' + (timeOf(v, 'started') ? 'started ' : 'starts ') + fmtTime(start) + '</span>' : '') +
        (end ? ' <span class="muted">' + (timeOf(v, 'ended') ? 'ended ' : 'ends ') + fmtTime(end) + '</span>' : '') + '</p>';
    }
    // the map lattice mirrors from map.json (version 151)
    out += '<p class="muted">' + esc(v.kind) + (v.ship ? ' &middot; ' + esc(v.ship) : '') +
      (v.kind === 'place' || v.kind === 'situation' ? ' &middot; <a href="/apps/lattice/app?name=orrery/map">Map</a>' : '') +
      (v.aliases && v.aliases.length ? ' &middot; also ' + v.aliases.map(function (a) {
        return '<span class="alias">' + esc(a) + '<button class="small" data-unalias="' + esc(a) + '" data-id="' + esc(v.id) + '" aria-label="remove the alias ' + esc(a) + '">&times;</button></span>';
      }).join(' ') : '') + '</p>';
    out += instructBox(v.id, '', 'Tell the ship what is wrong or what to do about ' + (v.name || v.id));
    var attrs = Object.keys(v.attrs || {}).sort();
    out += '<div class="card"><h2>Now</h2>';
    if (!attrs.length) out += '<p class="muted">No current attributes.</p>';
    else {
      out += thead(['attribute', 'value', 'since', 'by', 'source']);
      attrs.forEach(function (a) {
        var rows = v.attrs[a];
        (Array.isArray(rows) ? rows : [rows]).forEach(function (r) {
          if (!r) return;
          out += '<tr>' + cell('attribute', esc(a)) + cell('value', fmtValue(r.value) + notTrue(v.id, a, r.value)) + cell('since', fmtTime(r.at)) +
            cell('by', byWho(r.by, state)) + cell('source', source(r.source)) + '</tr>';
        });
      });
      out += '</tbody></table>';
    }
    out += '</div>';
    if (v.kind === 'situation' && phase(v) !== 'closed' && phase(v) !== 'cancelled') {
      out += '<div id="body-prep" data-id="' + esc(v.id) + '"></div>';
    }
    if (v.involved && v.involved.length) out += '<div class="card"><h2>Involved in</h2>' + situationCards(v.involved, state) + '</div>';
    out += '<div class="card" id="body-sharing" data-id="' + esc(v.id) + '"><h2>Sharing</h2><p class="muted">Loading who this is shared with.</p></div>';
    if (v.actions && v.actions.length) {
      out += '<div class="card"><h2>Open actions</h2><ul class="actions">';
      var named = index(state);
      v.actions.forEach(function (a) { out += '<li>' + badge(a.status) + ' ' + namedText(a.title, named) + ' <span class="muted">' + esc(a.kind) + '</span></li>'; });
      out += '</ul></div>';
    }
    out += '<div class="card"><h2>Timeline</h2>';
    if (!v.observations || !v.observations.length) out += '<p class="muted">No observations.</p>';
    else {
      out += thead(['at', 'attribute', 'value', 'status', 'by', 'source', '']);
      v.observations.forEach(function (o) {
        out += '<tr class="' + esc(o.status) + '">' + cell('at', fmtTime(o.at)) + cell('attribute', esc(o.attr)) + cell('value', fmtValue(o.value)) +
          cell('status', badge(o.status) + (o.note ? ' <span class="muted">' + esc(o.note) + '</span>' : '')) +
          cell('by', esc(o.by || '')) + cell('source', source(o.source)) +
          cell('', o.status === 'live' ? '<button class="danger" data-retract="' + esc(o.id) + '">retract</button>' : '') + '</tr>';
      });
      out += '</tbody></table>';
    }
    out += '</div>';
    return out;
  }

  // a value struck as wrong goes from every source and the writer
  // refuses it after; a correction names a string or a ref, nothing else
  function notTrue(id, attr, value) {
    var named = typeof value === 'string' ? value : (value && typeof value === 'object' && typeof value.ref === 'string' ? value.ref : '');
    if (!named) return '';
    return ' <button class="small" data-correct="' + esc(id) + '" data-attr="' + esc(attr) + '" data-value="' + esc(named) + '" aria-label="not true">not true</button>';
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
    return '<p class="assign"><label class="field">who does it ' + personPicker('assign-who', shown, { blank: 'me', current: cur }) +
      '</label> <button class="small" data-assign="' + esc(a.id) + '">assign</button></p>';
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
  function moveButtons(a) {
    return (MOVES[a.status] || []).map(function (s) {
      return '<button type="button" class="btn s' + (s === 'approved' ? ' p' : s === 'dismissed' || s === 'failed' ? ' d' : '') + '" data-move="' + esc(a.id) + ':' + s + '">' + MOVE_LABEL[s] + '</button>';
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
        'High priority, so it nags every 15 minutes.</div></span><span class="e">' + moveButtons(a) +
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
      inboxChips(opts.all || actions, filter, now) +
      instructBox('', '', 'Tell the ship anything: "Dana was not in Barcelona", "Sam and Samuel are one person", "never propose calls"') +
      inboxList(actions, state, filter, now, opts);
  }

  // the generator card: every setting but the key, which is written and
  // never read back; a run-now button; what the last pass did
  // following Armillary (version 96): which settings run on the AI this
  // ship's Armillary vendor gives it, and a way back for each the owner
  // picked by hand. Nothing shows on a ship without Armillary.
  var ARM_NAMES = { generator: 'Generator', mail: 'Mail reader', chat: 'Chat reader', telegram: 'Telegram reader', read: 'Read channel', search: 'Place lookups', browsing: 'Browsing reader' };
  function armillaryCard(a) {
    if (!a || !a.offered) return '';
    var st = a.settings || {}, own = 0;
    var rows = Object.keys(ARM_NAMES).map(function (k) {
      var x = st[k] || {};
      var what = k === 'search' ? 'search through your vendor' : (x.model ? '<code>' + esc(x.model) + '</code>' : 'nothing yet');
      // the generator's model and its address and key follow apart (version 106)
      if (k === 'generator' && (x.following === false || x.own_key)) {
        own++;
        return '<li>' + ARM_NAMES[k] + ': ' + (x.following === false ? 'your own model' : 'your vendor\'s model') + (x.model ? ' <code>' + esc(x.model) + '</code>' : '') +
          ', ' + (x.own_key ? 'your own address and key' : 'your vendor\'s address and key') + ' <button data-follow-armillary="generator">use your vendor\'s</button></li>';
      }
      if (x.following === false) own++;
      return '<li>' + ARM_NAMES[k] + ': ' + (x.following === false
        ? 'your own pick <button data-follow-armillary="' + esc(k) + '">use your vendor\'s</button>'
        : (x.applied ? 'your vendor\'s, ' + what : 'your vendor\'s, once it offers one')) + '</li>';
    }).join('');
    return '<div class="card"><h2>Armillary</h2><p class="muted">Your Armillary vendor runs your AI (revision ' + esc(a.rev || 0) + ', ' + esc(a.mode || '') + ' mode). Changing a setting\'s model below makes that model your own; the generator keeps your vendor\'s address and key until you give your own.</p>' +
      '<ul>' + rows + '</ul>' +
      (own ? '<p><button data-follow-armillary="">Use Armillary AI defaults for everything</button></p>' : '') + '</div>';
  }
  function generatorCard(g, last) {
    g = g || {}; last = last || {};
    var effort = g.reasoning && g.reasoning.enabled === false ? 'off' : (g.reasoning && g.reasoning.effort) || '';
    // the home zone every time is read in: without one, all of them are
    // UTC, and an all-day event or a late evening lands on the wrong day
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var home = g.home_zone === undefined ? '' : (g.home_zone
      ? '<p class="muted">Home time zone: ' + esc(g.home_zone) + '.</p>'
      : '<p class="bad">No home time zone is set, so orrery reads and shows every time in UTC: an all-day event or a late evening can land on the wrong day. ' +
        (zone ? '<button data-home-zone="' + esc(zone) + '">use ' + esc(zone) + '</button>' : 'Set one with PUT /api/generator {"timezone": "America/New_York"}.') + '</p>');
    var out = '<div class="card"><h2>Generator</h2>' + home + '<div id="generator">' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (g.enabled ? ' checked' : '') + '> on: a pass runs when the state changes</label></p>' +
      '<p><label class="field">API base <input name="url" value="' + esc(g.url || '') + '" placeholder="https://openrouter.ai/api/v1"></label> ' +
      '<label class="field">model <input name="model" value="' + esc(g.model || '') + '" placeholder="moonshotai/kimi-k3"></label></p>' +
      '<p><label class="field">API key <input name="api_key" type="password" placeholder="' + (g.api_key_set ? 'a key is set; leave blank to keep it' : 'no key set') + '"></label> ' +
      '<label class="field">reasoning effort <input name="effort" value="' + esc(effort) + '" placeholder="high, medium, low, or off"></label></p>' +
      '<p><label class="field">max tokens <input name="max_tokens" value="' + esc(g.max_tokens || '') + '"></label> ' +
      '<label class="field">max actions <input name="max_actions" value="' + esc(g.max_actions || '') + '"></label></p>' +
      '<p><label class="field">minutes between model calls <input name="cooldown_minutes" value="' + esc(g.cooldown_minutes != null ? g.cooldown_minutes : '') + '"></label> ' +
      '<label class="field">calls per day at most <input name="max_daily" value="' + esc(g.max_daily != null ? g.max_daily : '') + '"></label> ' +
      '<label class="field">urgent passes per day <input name="max_urgent" value="' + esc(g.max_urgent != null ? g.max_urgent : '') + '"></label></p>' +
      '<p><button data-save-generator="1">save generator</button><button data-generate="1">run a pass now</button></p></div>';
    if (last.at) {
      var u = last.usage || {};
      var calls = last.calls_today != null ? ' Model calls today: ' + last.calls_today + (last.urgent_today ? ' (' + last.urgent_today + ' urgent)' : '') + '.' : '';
      if (last.spend_month_micro != null) calls += ' This month: $' + (last.spend_month_micro / 1e6).toFixed(2) + '.';
      out += '<p class="muted">Last pass ' + fmtTime(last.at) + ': ' + (last.skipped ? 'skipped' :
        (last.error ? 'failed: ' + esc(last.error) : (last.filed || 0) + ' filed, ' + (last.dropped || 0) + ' dropped' +
        (u.cost != null ? ', $' + Number(u.cost).toFixed(4) : '') + (last.seconds != null ? ', ' + last.seconds + ' s' : ''))) + calls + '</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    return out + '</div>';
  }
  // the reconcile card: what the last run of the on-ship passes did, and
  // a run-now button; the settings themselves live in policy.reconcile
  function reconcileCard(last) {
    last = last || {};
    var out = '<div class="card"><h2>Reconcile</h2><p class="muted">Twice a day the ship turns repeated situations into activities, ' +
      'reads people out of titles, proposes merges of bodies that name one person, runs the merges you approved, ' +
      'moves future facts to the schedule and closes what is over. Settings: <code>reconcile</code> in policy.json ' +
      '(min_occurrences, stale_days, prune_days).</p><p><button data-reconcile="1">run now</button></p>';
    if (last.at) {
      var acts = last.activities || [];
      out += '<p class="muted">Last run ' + fmtTime(last.at) + ': ' + (last.times || 0) + ' time rows fixed, ' +
        acts.length + ' activit' + (acts.length === 1 ? 'y' : 'ies') + (acts.length ? ' (' + esc(acts.join(', ')) + ')' : '') + ', ' +
        (last.people_made || 0) + ' people made, ' + (last.participants || 0) + ' participants added, ' +
        (last.proposed || 0) + ' merges proposed, ' + (last.merged || 0) + ' merged, ' +
        (last.retired || 0) + ' retired, ' + (last.pruned || 0) + ' pruned.</p>';
    }
    return out + '</div>';
  }
  // the executor card: what the ship's last pass did (messages sent,
  // events and todos placed, the todo list kept in step), the failures
  // with their notes, the desks link could not find, and a wake button;
  // there are no settings, since the executor uses the reader's token and
  // the desks the owner consented to on the permits page
  function executorCard(last, cal, policy) {
    last = last || {}; cal = cal || {}; policy = policy || {};
    var out = '<div class="card"><h2>Executor</h2><p class="muted">The ship carries out approved actions itself: a message via telegram through the bot, ' +
      'via mail through auspex to the person\'s ship, a calendar action onto the calendar, a task into its todo list; and it keeps the todo list and the tasks ' +
      'in step both ways. A message via chat is left for the client that sends chat.</p><p><button data-exec-wake="1">wake the executor</button></p>' +
      // which of the calendar's lists they land in; filled from the
      // calendar once the page is drawn
      '<p><label class="field">todos go to <select id="todo-cal" data-now="' + esc(policy.todo_calendar || '') + '"><option value="">the calendar\'s default</option></select></label> ' +
      '<label class="field">calendar events go to <select id="event-cal" data-now="' + esc(policy.event_calendar || '') + '"><option value="">the calendar\'s default</option></select></label> ' +
      '<button data-save-cals="1">save</button></p><p class="muted">Todos stay on your ship: Google Calendar and most CalDAV servers (iCloud among them) do not show them.</p>';
    if (last.at) {
      out += '<p class="muted">Last looked ' + fmtTime(last.at) + '.' + (last.acted_at ? ' Last acted ' + fmtTime(last.acted_at) + ': ' +
        (last.claimed || 0) + ' claimed, ' + (last.sent || 0) + ' sent, ' + (last.placed || 0) + ' placed, ' +
        (last.ticked || 0) + ' todos ticked, ' + (last.deleted || 0) + ' deleted, ' + (last.moved || 0) + ' moved, ' +
        (last.closed || 0) + ' tasks closed from the calendar, ' + (last.adopted || 0) + ' todos adopted.' : ' Nothing done yet.') + '</p>';
      (last.failed || []).forEach(function (f) { out += '<p class="bad">failed: ' + esc(f.title || f.id || '') + ' <span class="muted">' + esc(f.note || '') + '</span></p>'; });
      (last.missing || []).forEach(function (d) { out += '<p class="bad">The ' + esc(d) + ' desk is not installed: what it would carry out stays approved for another executor.</p>'; });
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    if (cal.at) {
      out += '<p class="muted">Calendar events read ' + fmtTime(cal.at) + ': ' + (cal.events || 0) + ' on the calendar.' + (cal.acted_at ? ' Last written ' + fmtTime(cal.acted_at) + ': ' +
        (cal.made || 0) + ' bodies made, ' + (cal.rows || 0) + ' facts, ' + (cal.cancelled || 0) + ' cancelled.' : ' Nothing written yet.') + '</p>';
    }
    return out + '</div>';
  }
  // the telegram card: the reader's settings, the token and secret written
  // and never read back, the webhook registered from here, the last update
  function telegramCard(t, last) {
    t = t || {}; last = last || {};
    var people = t.people ? JSON.stringify(t.people, null, 2) : '{}';
    var out = '<div class="card"><h2>Telegram</h2><div id="telegram">' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (t.enabled ? ' checked' : '') + '> on: the ship reads the chats below through its webhook</label></p>' +
      '<p><label class="field">bot token <input name="token" type="password" placeholder="' + (t.token_set ? 'a token is set; leave blank to keep it' : 'no token set') + '"></label> ' +
      '<label class="field">webhook secret <input name="secret" type="password" placeholder="' + (t.secret_set ? 'a secret is set; leave blank to keep it' : 'no secret set') + '"></label>' +
      '<button data-make-secret="1" title="fill the secret with 32 random bytes; it is saved with the form">make one</button></p>' +
      '<p><label class="field">public URL of this ship <input name="public_url" value="' + esc(t.public_url || '') + '" placeholder="https://your.ship"></label> ' +
      '<label class="field">reader model <input name="model" value="' + esc(t.model || '') + '"></label></p>' +
      '<p><label class="field">chats (ids, comma separated) <input name="chats" value="' + esc((t.chats || []).join(',')) + '"></label></p>' +
      '<p><label class="field wide">people (Telegram user id to body id, JSON) <textarea name="people" rows="3">' + esc(people) + '</textarea></label></p>' +
      '<p><label class="field">gate (hundredths) <input name="gate" value="' + esc(t.gate != null ? t.gate : '') + '"></label> ' +
      '<label class="field">escalate (hundredths) <input name="escalate" value="' + esc(t.escalate != null ? t.escalate : '') + '"></label> ' +
      '<label class="field">messages per day at most <input name="max_daily_messages" value="' + esc(t.max_daily_messages != null ? t.max_daily_messages : '') + '"></label></p>' +
      '<p><button data-save-telegram="1">save telegram</button><button data-webhook="1">register the webhook</button><button data-webhook-info="1">what Telegram holds</button></p><p class="muted" id="webhook-info"></p></div>';
    if (last.at) {
      out += '<p class="muted">Last update ' + esc(String(last.update_id)) + ' at ' + fmtTime(last.at) + ' from ' + esc(last.from || '') + ' in ' + esc(last.chat || '') + ': ' + esc(last.outcome || '') + '. Read today: ' + (last.read_today || 0) + '.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    if (last.down && last.down.update_id) {
      out += '<p class="bad">Update ' + esc(String(last.down.update_id)) + ' is waiting since ' + fmtTime(last.down.at) + ': the model could not be read. It retries every five minutes; fix the model or the key and press wake.</p>';
      (last.down.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
      out += '<p><button data-wake="1">wake the reader</button></p>';
    }
    return out + '</div>';
  }
  // the chat card: the Tlon reader's settings, the DMs and channels the
  // ship holds offered as boxes beside the lists, the people map, the last pass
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
  // the picker: a search box and the matches under it, filtered as the
  // owner types, by name or id; a click on one adds it to the list
  function picker(kind, what) {
    return '<p><label class="field wide">add a ' + what + ' <input name="' + kind + '-find" placeholder="type a name or id to filter" autocomplete="off"></label></p>' +
      '<ul class="matches" data-matches="' + kind + '"></ul>';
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
    return '<p class="bad">Your DM and channel lists are empty, but on ' + fmtTime(seen.at) + ' they held ' + (seen.dms || 0) + ' DM' + (seen.dms === 1 ? '' : 's') + ' and ' + (seen.channels || 0) + ' channel' + (seen.channels === 1 ? '' : 's') +
      '. Until you pick them again the reader reads every DM and no channel. If you emptied them on purpose, save them empty here and this goes.</p>';
  }
  function chatCard(c, last, dms, channels) {
    c = c || {}; last = last || {}; dms = dms || {}; channels = channels || {};
    chatLists = { dms: dms.items || [], channels: channels.items || [] };
    var people = c.people ? JSON.stringify(c.people, null, 2) : '{}';
    var out = '<div class="card"><h2>Chat</h2><div id="chat">' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (c.enabled ? ' checked' : '') + '> on: the ship reads the Tlon DMs and channels below every few minutes</label></p>' +
      listsGone(c, last.lists_seen) +
      '<h3>DMs and group DMs <span class="muted">(none picked: every DM)</span></h3>' + pickedList('dms', c.dms || []) + (dms.note ? '<p class="muted">' + esc(dms.note) + '</p>' : picker('dms', 'DM')) +
      '<h3>Channels</h3>' + pickedList('channels', c.channels || []) + (channels.note ? '<p class="muted">' + esc(channels.note) + '</p>' : picker('channels', 'channel')) +
      '<p><label class="field wide">people (ship to body id, JSON; a person body with a ship needs no row) <textarea name="people" rows="3">' + esc(people) + '</textarea></label></p>' +
      '<p><label class="box"><input type="checkbox" name="read_own"' + (c.read_own ? ' checked' : '') + '> read my own messages too</label> ' +
      '<label class="box"><input type="checkbox" name="send_dms"' + (c.send_dms ? ' checked' : '') + '> send approved chat messages as DMs (needs the kernel\'s DM marc; off, the client sends them)</label> ' +
      '<label class="field">every (minutes) <input name="poll_minutes" value="' + esc(c.poll_minutes != null ? c.poll_minutes : '') + '"></label> ' +
      '<label class="field">first look back (hours) <input name="backfill_hours" value="' + esc(c.backfill_hours != null ? c.backfill_hours : '') + '"></label></p>' +
      '<p><label class="field">gate (hundredths) <input name="gate" value="' + esc(c.gate != null ? c.gate : '') + '"></label> ' +
      '<label class="field">escalate (hundredths) <input name="escalate" value="' + esc(c.escalate != null ? c.escalate : '') + '"></label> ' +
      '<label class="field">messages per day at most <input name="max_daily_messages" value="' + esc(c.max_daily_messages != null ? c.max_daily_messages : '') + '"></label> ' +
      '<label class="field">reader model <input name="model" value="' + esc(c.model || '') + '"></label></p>' +
      '<p><button data-save-chat="1">save chat</button><button data-chat-wake="1">read now</button></p></div>';
    if (last.at) {
      out += '<p class="muted">Last pass at ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' conversations changed' + (last.unpicked ? ' (' + last.unpicked + ' not picked)' : '') + ', ' + (last.changed || 0) + ' messages' + (last.own ? ' (' + last.own + ' of your own left unread)' : '') + '; read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    if (last.down && last.down.at) {
      out += '<p class="bad">The model could not be read at ' + fmtTime(last.down.at) + '; the pass stopped there and retries on the next tick. Fix the model or the key and press read now.</p>';
      (last.down.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    return out + '</div>';
  }
  // the mail card: the reader's settings and its last pass; the brief
  // card: the last one made and a button that makes one now
  function mailCard(c, last) {
    c = c || {}; last = last || {};
    var out = '<div class="card"><h2>Mail</h2><div id="mail">' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (c.enabled ? ' checked' : '') + '> on: the ship reads the mail auspex holds every few minutes</label></p>' +
      '<p><label class="field">every (minutes) <input name="poll_minutes" value="' + esc(c.poll_minutes != null ? c.poll_minutes : '') + '"></label> ' +
      '<label class="field">first look back (hours) <input name="backfill_hours" value="' + esc(c.backfill_hours != null ? c.backfill_hours : '') + '"></label> ' +
      '<label class="field">gate (hundredths) <input name="gate" value="' + esc(c.gate != null ? c.gate : '') + '"></label> ' +
      '<label class="field">escalate (hundredths) <input name="escalate" value="' + esc(c.escalate != null ? c.escalate : '') + '"></label> ' +
      '<label class="field">messages per day at most <input name="max_daily_messages" value="' + esc(c.max_daily_messages != null ? c.max_daily_messages : '') + '"></label> ' +
      '<label class="field">reader model <input name="model" value="' + esc(c.model || '') + '"></label></p>' +
      '<p><button data-save-mail="1">save mail</button><button data-mail-wake="1">read now</button></p></div>';
    if (last.at) {
      out += '<p class="muted">Last pass at ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' threads, ' + (last.changed || 0) + ' messages; read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    if (last.down && last.down.at) {
      out += '<p class="bad">The model could not be read at ' + fmtTime(last.down.at) + '; the pass stopped there and retries on the next tick.</p>';
      (last.down.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    return out + '</div>';
  }
  // the browsing reader (version 98): what the browser extension sends
  // of what the owner reads, kept on the ship; only pages tied to a plan,
  // a todo, a person or a place go to a ZDR model. The model follows
  // Armillary's; with none, pages wait.
  function browsingCard(c, last, interests) {
    c = c || {}; last = last || {}; interests = interests || {};
    var out = '<div class="card"><h2>Browsing</h2><div id="browsing"><p class="muted">The browser extension sends the pages you read. The ship keeps them, ties each to a plan, a todo, a person or a place it knows, and asks a zero-data-retention model only about those. ' +
      'Banking and medical sites and Claude artifacts are never read; add any other site below.</p>' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (c.enabled !== false ? ' checked' : '') + '> on</label> ' +
      '<label class="field">hours between passes <input name="interval_hours" value="' + esc(c.interval_hours != null ? c.interval_hours : '') + '"></label> ' +
      '<label class="field">model (ZDR only) <input name="model" value="' + esc(c.model || '') + '"></label></p>' +
      '<p><label class="field">never read these sites, one per line <textarea name="exclude" class="short" rows="3">' + esc((c.exclude || []).join('\n')) + '</textarea></label></p>' +
      '<p><button data-save-browsing="1">save browsing</button><button data-browsing-wake="1">read now</button></p></div>';
    if (!c.model) out += '<p class="bad">No ZDR model yet: your Armillary vendor names one for the browsing reader, or set one above. Until then pages wait on the ship, read by no model.</p>';
    if (last.pass_at) {
      out += '<p class="muted">Last pass ' + fmtTime(last.pass_at) + ': ' + (last.unread || 0) + ' new pages, ' + (last.tied || 0) + ' tied to something, ' + (last.sent || 0) + ' read by the model, ' + (last.filed || 0) + ' filed' + (last.trimmed ? ', ' + last.trimmed + ' old texts trimmed' : '') + '.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    var topics = (interests.topics || []).map(function (t) { return t.topic; }).filter(Boolean);
    if (topics.length) out += '<p>Lately you have been into ' + topics.map(esc).join(', ') + ' <span class="muted">(the week to ' + fmtTime(interests.at) + ')</span>.</p>';
    return out + '</div>';
  }
  function readCard(c, last) {
    c = c || {}; last = last || {};
    var out = '<div class="card"><h2>Read</h2><div id="read"><p class="muted">What a client hands the ship to read (a page from the browser extension, a note) goes through the reader like a message: ' +
      'facts with the page as their source, proposals to approve. A key with write posts it to /api/read.</p>' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (c.enabled ? ' checked' : '') + '> on</label> ' +
      '<label class="field">gate (hundredths) <input name="gate" value="' + esc(c.gate != null ? c.gate : '') + '"></label> ' +
      '<label class="field">escalate (hundredths) <input name="escalate" value="' + esc(c.escalate != null ? c.escalate : '') + '"></label> ' +
      '<label class="field">texts per day at most <input name="max_daily_messages" value="' + esc(c.max_daily_messages != null ? c.max_daily_messages : '') + '"></label> ' +
      '<label class="field">reader model <input name="model" value="' + esc(c.model || '') + '"></label></p>' +
      '<p><button data-save-read="1">save read</button><button data-read-wake="1">read now</button></p></div>';
    if (last.at) {
      out += '<p class="muted">Last read at ' + fmtTime(last.at) + ': read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    if (last.down && last.down.at) {
      out += '<p class="bad">The model could not be read at ' + fmtTime(last.down.at) + '; the text waits and is tried again in five minutes.</p>';
      (last.down.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
    }
    return out + '</div>';
  }
  function briefCard(last) {
    last = last || {};
    var out = '<div class="card"><h2>Daily brief</h2><p class="muted">When you turn it on under Your day, at the time set there (07:00 unless you set another) the ship writes the day: the calendar, the actions waiting on you under tags, and the analyst\'s few lines. ' +
      'Your phone\'s assistant reads it to you, and each day\'s brief is kept for your journal. Make one now works either way.</p>' +
      '<p><button data-brief-wake="1">make one now</button></p>';
    if (last.at) {
      out += '<p class="muted">Last brief for ' + esc(last.day || '') + ' at ' + fmtTime(last.at) + '; ' + Object.keys(last.tags || {}).length + ' actions tagged.</p>';
      (last.notes || []).forEach(function (n) { out += '<p class="muted">' + esc(n) + '</p>'; });
      // the stops on a map, fetched by the ship from Mapbox as it is shown (version 73)
      if (last.map) out += '<p><img class="brief-map" alt="Today\'s stops on a map" src="' + API + '/brief/map?at=' + encodeURIComponent(last.at) + '"></p>';
    }
    return out + '</div>';
  }
  // the owner's style and standing preferences, which every prompt reads,
  // and the reasons they gave for dismissing, each offered as one
  function prefsCard(schema, reasons) {
    schema = schema || {};
    var prefs = Array.isArray(schema.preferences) ? schema.preferences.filter(function (p) { return typeof p === 'string'; }) : [];
    var have = Object.create(null);
    prefs.forEach(function (p) { have[p.trim().toLowerCase()] = true; });
    var out = '<div class="card" id="prefs"><h2>Style and preferences</h2><p class="muted">Every prompt reads these: how anything written in your voice should read, and what you want proposed and what not.</p>' +
      '<label class="block">style<textarea class="short" id="pref-style" rows="3" aria-label="style">' + esc(typeof schema.style === 'string' ? schema.style : '') + '</textarea></label>' +
      '<label class="block">preferences, one a line<textarea class="short" id="pref-list" rows="5" aria-label="preferences">' + esc(prefs.join('\n')) + '</textarea></label>' +
      '<p><button data-save-prefs="1">save style and preferences</button></p>';
    var fresh = (reasons || []).filter(function (r) { return r && r.reason && !have[String(r.reason).trim().toLowerCase()]; });
    if (fresh.length) {
      out += '<h3>Reasons you gave for dismissing</h3><p class="muted">A reason you give again and again is taste: keep it as a preference and every prompt reads it.</p><ul class="links">' +
        fresh.map(function (r) {
          return '<li>' + esc(r.reason) + ' <span class="muted">' + (r.count > 1 ? r.count + ' times' : 'once') + '</span> <button class="small" data-prefer="' + esc(r.reason) + '">keep as a preference</button></li>';
        }).join('') + '</ul>';
    }
    return out + '</div>';
  }
  // how each proposer's actions fared, by kind: what the owner kept,
  // dismissed (and gave a reason for), what waits and what failed
  function qualityCard(tally) {
    if (!tally || !tally.length) return '';
    return '<div class="card"><h2>How proposals fared</h2><table><thead><tr><th>from</th><th>kind</th><th>kept</th><th>dismissed</th><th>waiting</th><th>failed</th><th>kept of decided</th></tr></thead><tbody>' +
      tally.map(function (t) {
        var decided = (t.kept || 0) + (t.dismissed || 0);
        return '<tr><td data-label="from">' + esc(t.by) + '</td><td data-label="kind">' + esc(t.kind) + '</td><td data-label="kept">' + (t.kept || 0) + '</td>' +
          '<td data-label="dismissed">' + (t.dismissed || 0) + (t.reasoned ? ' <span class="muted">(' + t.reasoned + ' with a reason)</span>' : '') + '</td>' +
          '<td data-label="waiting">' + (t.waiting || 0) + '</td><td data-label="failed">' + (t.failed || 0) + '</td>' +
          '<td data-label="kept of decided">' + (decided ? Math.round(100 * (t.kept || 0) / decided) + '%' : '&ndash;') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  // the facts the owner struck, which the writer refuses and every
  // prompt is told of; undo lets the value be written again
  function correctionsCard(cs) {
    if (!cs || !cs.length) return '';
    return '<div class="card"><h2>Struck as wrong</h2><p class="muted">The writer refuses these and every prompt is told of them.</p><ul class="links">' +
      cs.map(function (c) {
        return '<li><a href="#body/' + esc(c.subject) + '">' + esc(c.subject) + '</a> ' + esc(c.attr) + ' = ' + esc(c.value) +
          (c.why ? ' <span class="muted">' + esc(c.why) + '</span>' : '') + ' <span class="muted">' + fmtTime(c.at) + '</span>' +
          ' <button class="small" data-uncorrect="' + esc(c.id) + '">undo</button></li>';
      }).join('') + '</ul></div>';
  }
  // the time-to-leave card (version 69): on or off, the Mapbox token
  // (never shown back), the lead and the minutes to park, when the phone
  // last said where the owner is (when, never where), and the last plan
  function travelCard(t, last) {
    t = t || {}; last = last || {};
    var out = '<div class="card"><h2>Time to leave</h2><div id="travel">' +
      '<p class="muted">The ship tells you when to leave for an appointment you go to, from where your phone last was, with Mapbox\'s live traffic. ' +
      'Your phone sends its position to the ship; the ship keeps only the latest and sends it to Mapbox with the appointment\'s address.</p>' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (t.enabled ? ' checked' : '') + '> on</label></p>' +
      '<p><label class="field">Mapbox token <input name="token" type="password" placeholder="' + (t.token_set ? 'a token is set; leave blank to keep it' : 'no token set') + '"></label></p>' +
      '<p><label class="field">minutes of warning <input name="lead_min" value="' + esc(t.lead_min != null ? t.lead_min : '') + '" placeholder="10"></label> ' +
      '<label class="field">minutes to park and walk in <input name="buffer_min" value="' + esc(t.buffer_min != null ? t.buffer_min : '') + '" placeholder="5"></label></p>' +
      '<p><button data-save-travel="1">save</button><button data-travel-wake="1">look now</button></p></div>' +
      '<p class="muted">' + (t.position_at ? 'Your phone last said where you are ' + fmtTime(t.position_at) + '.' : 'Your phone has not said where you are.') + '</p>';
    var n = last.next;
    if (n && n.name) {
      // why the drive is what it is, and what arrivals there taught (version 73)
      var usual = n.typical_minutes != null && n.minutes >= n.typical_minutes + 3 ? ' (' + n.typical_minutes + ' usual)' : '';
      out += '<p class="muted">Next: ' + esc(n.name) + ' at ' + fmtTime(n.starts) + ', ' + esc(String(n.minutes)) + ' min with traffic' + esc(usual) +
        (n.via ? ' via ' + esc(n.via) : '') + ', leave by ' + fmtTime(n.leave_by) + '.' +
        (n.learned_min ? ' Your arrivals there add ' + esc(String(n.learned_min)) + ' min to park.' : '') + '</p>';
      if (n.incident) out += '<p class="muted">On the way: ' + esc(n.incident) + '</p>';
    }
    (last.notes || []).forEach(function (x) { out += '<p class="muted">' + esc(x) + '</p>'; });
    return out + '</div>';
  }
  // the week (version 74): what the phone and the computer reported, the
  // baseline's progress, and the last Sunday review with a button to send one
  function weekCard(w) {
    w = w || {};
    var h = w.health || {}, k = w.work || {}, r = w.review || {};
    var out = '<div class="card"><h2>The week</h2><p class="muted">Your phone sends a day of health (steps, workouts, sleep) and your computer a day of work; ' +
      'the ship keeps sixty days, never as facts, and when you turn it on under Your day, on Sunday at six it writes up the week for your journal: work, health, time with each child, and the week ahead.</p>';
    var days = w.healthDays || 0;
    out += '<p class="muted">' + (days ? 'Health: ' + days + ' day' + (days === 1 ? '' : 's') + ' kept' + (days < 14 ? '; the baseline needs 14' : '') + '.' : 'Health: nothing from your phone yet.') +
      (h.day ? ' Last, ' + esc(h.day) + ': ' + (h.steps != null ? esc(String(h.steps)) + ' steps' : 'no steps') + ', ' + (h.workouts || []).length + ' workout' + ((h.workouts || []).length === 1 ? '' : 's') + '.' : '') + '</p>';
    out += '<p class="muted">' + (k.day ? 'Work, ' + esc(k.day) + ': ' + Math.floor((k.active_minutes || 0) / 60) + ' h ' + ((k.active_minutes || 0) % 60) + ' min at the computer.' : 'Work: nothing from your computer yet.') + '</p>';
    // the day's nudges (version 75): three at most, none from nine at night to seven
    var sent = (w.nudge && w.nudge.sent) || [];
    out += '<p class="muted">Nudges ' + (w.nudge && w.nudge.day ? 'on ' + esc(w.nudge.day) + ': ' + sent.length + ' of 3' : 'today: none yet') +
      (sent.length ? '. Last: ' + esc(sent[sent.length - 1].title || '') + ' (' + fmtTime(sent[sent.length - 1].at) + ')' : '') + '.</p>';
    // your day (version 75): the times the nudges and the habit slots keep to
    var rh = w.rhythm || {};
    var fld = function (name, label, ph) { return '<label class="field">' + label + ' <input name="' + name + '" value="' + esc(rh[name] != null ? String(rh[name]) : '') + '" placeholder="' + ph + '"></label> '; };
    out += '<div id="rhythm"><p class="muted">Your day: times as HH:MM on your clock. Leave family time blank if you have none.</p>' +
      '<p>' + fld('quiet_from', 'quiet from', '21:00') + fld('quiet_to', 'to', '07:00') + '</p>' +
      '<p>' + fld('family_from', 'family time from', '') + fld('family_to', 'to', '') + '</p>' +
      '<p>' + fld('evening_from', 'habits in the evening from', '18:00') + fld('evening_to', 'to', '21:00') + '</p>' +
      '<p>' + fld('weekend_from', 'and weekend mornings from', '09:00') + fld('weekend_to', 'to', '12:00') + '</p>' +
      '<p>' + fld('per_window', 'habits a window', '2') + fld('young_age', 'children under', '0') + fld('young_share', 'get this share of your time, %', '100') + '</p>' +
      '<p>' + fld('review_at', 'evening review reminder at', 'blank for none') + '</p>' +
      // off unless turned on, since each one lands in lattice's journal (version 138)
      '<p><label class="box"><input type="checkbox" name="brief"' + (rh.brief ? ' checked' : '') + '> write the daily brief</label> ' + fld('brief_at', 'at', '07:00') +
      '<label class="box"><input type="checkbox" name="week_review"' + (rh.week_review ? ' checked' : '') + '> write up the week on Sunday at six</label></p>' +
      '<p class="muted">Each brief and each week\'s write-up is kept for your journal, which lattice shows under journal/.</p>' +
      '<p><button data-save-rhythm="1">save your day</button> ' +
      '<button data-pause-toggle="' + (rh.paused ? '0' : '1') + '">' + (rh.paused ? 'resume proactive work' : 'pause proactive work') + '</button>' +
      '<span id="pause-status" class="muted">' +
      (rh.paused ? ' Proactive briefs, nudges and generator passes are paused.' : (rh.paused_until ? ' Paused until ' + fmtTime(rh.paused_until) + '.' : '')) +
      '</span></p></div>';
    // outdoors (version 76): the weather from the National Weather Service, and Parks on the Air parks near you
    var od = w.outdoors || {}, wl = w.weather || {}, pl = w.parks || {};
    out += '<div id="outdoors"><p class="muted">Outdoors: the weather for home (or your phone\'s last place) adds minutes to the time to leave in rain or storms, and the brief names the days an outing\'s weather comes ' +
      '(set wind-mph, rain-max, temp-f on the activity). ' + (wl.forecast_at ? 'Forecast ' + fmtTime(wl.forecast_at) + (wl.alerts ? ', ' + wl.alerts + ' alert' + (wl.alerts === 1 ? '' : 's') : '') + '.' : esc(weatherSays(wl.note) || 'No forecast yet.')) +
      (pl.at ? ' Parks ' + fmtTime(pl.at) + ': ' + (pl.near || 0) + ' near, ' + (pl.added || 0) + ' new' + (pl.note ? ' (' + esc(pl.note) + ')' : '') + '.' : '') + '</p>' +
      '<p><label class="field"><input type="checkbox" name="weather"' + (od.weather !== false ? ' checked' : '') + '> weather</label> ' +
      '<label class="field"><input type="checkbox" name="pota"' + (od.pota ? ' checked' : '') + '> POTA parks</label> ' +
      '<label class="field">location <input name="pota_location" value="' + esc(od.pota_location || '') + '" placeholder="US-CO"></label> ' +
      '<label class="field">within, km <input name="pota_radius_km" value="' + esc(od.pota_radius_km != null ? String(od.pota_radius_km) : '') + '" placeholder="40"></label></p>' +
      '<p><button data-save-outdoors="1">save outdoors</button></p></div>';
    // place lookups (version 87): Brave Search fills in a place's address, phone, hours and website
    var sc = w.search || {}, sl = w.searchLast || {};
    out += '<div id="search"><p class="muted">Place lookups: Brave Search fills in what a place is missing (address, phone, hours, website), ten at most twice a day, never over your facts. ' +
      'Each lookup sends Brave the place\'s name and your home\'s area; never a person. ' + (sl.at ? 'Last ' + fmtTime(sl.at) + ': ' + (sl.looked || 0) + ' looked up, ' + (sl.filled || 0) + ' facts, ' + (sl.used || 0) + ' this month' + (sl.note ? ' (' + esc(sl.note) + ')' : '') + '.' : '') + '</p>' +
      '<p><label class="field"><input type="checkbox" name="enabled"' + (sc.enabled ? ' checked' : '') + '> on</label> ' +
      '<label class="field">Brave Search API key <input name="api_key" type="password" placeholder="' + (sc.api_key_set ? 'set; blank keeps it' : 'not set') + '"></label> ' +
      '<label class="field">a month at most <input name="monthly_cap" value="' + esc(sc.monthly_cap != null ? String(sc.monthly_cap) : '') + '" placeholder="500"></label></p>' +
      '<p><button data-save-search="1">save place lookups</button></p></div>';
    out += '<div class="card"><h2>Location</h2><p class="muted">Sharing where you are is on the <a href="#sharing">Sharing</a> page now.</p></div>';
    out += '<p><button data-review-wake="1">make the review now</button></p>';
    if (r.at) out += '<p class="muted">Last review ' + fmtTime(r.at) + '.</p><pre class="review">' + esc(r.text || '') + '</pre>';
    return out + '</div>';
  }
  function transferCard(owners) {
    if (owners && owners.mode === 'delegate') {
      return '<div class="card" id="transfer"><h2>Backup &amp; transfer</h2>' +
        '<p class="muted">Export and import run only on the primary ship (<code>' + esc(owners.primary || '') + '</code>).</p></div>';
    }
    return '<div class="card" id="transfer"><h2>Backup &amp; transfer</h2>' +
      '<p class="muted">Export downloads a lossless <code>.jam</code> snapshot of this ship\'s state (bodies, full observation history, actions, settings, keys, journals and browsing), omitting active peer shares. Import replaces this ship\'s state from a snapshot and rewrites <code>person/me</code> to this ship.</p>' +
      '<p><button data-export="1">export snapshot (.jam)</button></p>' +
      '<p><input type="file" name="bundle" accept=".jam,application/octet-stream" aria-label="snapshot bundle"> ' +
      '<button data-import-check="1">inspect bundle</button></p>' +
      '<div id="import-preview"></div></div>';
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
      return card('Co-owner ships', out, { id: 'co-owners', icon: 'key' });
    }
    var offers = Array.isArray(ow.offers) ? ow.offers : [], ships = Array.isArray(ow.ships) ? ow.ships : [];
    out = '<p class="sec">Pair other ships you control, such as a work or social ship, so they act on this ship\'s orrery with the full say you have. The readers and the executor keep running only here.</p>';
    if (offers.length && !ships.length) {
      out += '<div class="kick">Offered to this ship</div><div class="rows">' + offers.map(function (o) {
        return row('a', '<code>' + esc(o.host || '') + '</code>' + (o.label ? ' ' + esc(o.label) : ''), 'Offers full co-owner access to its orrery. Accepting makes this ship a co-owner of it.',
          btn('Accept', 's p', 'data-owner-accept="' + esc(o.host || '') + '"') + btn('Decline', 's', 'data-owner-decline="' + esc(o.host || '') + '"'));
      }).join('') + '</div>';
    }
    if (!ships.length) out += '<p class="sec">No co-owner ships are paired yet.</p>';
    else out += '<div class="rows">' + ships.map(function (x) {
      // the ship keeps an old last seen, so only an answer since the invite counts
      var waiting = !(Date.parse(x.last_seen) >= Date.parse(x.added));
      return row(waiting ? 'w' : 'g', '<code>' + esc(x.ship || '') + '</code>' + (x.label ? ' ' + esc(x.label) : ''),
        'Added ' + fmtTime(x.added) + (waiting ? '. Not answered yet.' : '. Last seen ' + fmtTime(x.last_seen) + '.'),
        '<span class="pill ' + (waiting ? 'w' : 'g') + '">' + (waiting ? 'Not answered yet' : 'Connected') + '</span>' +
        btn(waiting ? 'Cancel' : 'Revoke', 's d', 'data-owner-drop="' + esc(x.ship || '') + '"' + (waiting ? ' data-waiting="1"' : '')));
    }).join('') + '</div>';
    out += '<div id="owner-add-form" class="form"><div class="f2"><label class="f">Ship<input class="i" name="ship" placeholder="~work-ship"></label>' +
      '<label class="f">Label<input class="i" name="label" maxlength="64" placeholder="work"></label></div>' + btn('Add co-owner', 'p', 'data-owner-add="1"') + '</div>';
    return card('Co-owner ships', out, { id: 'co-owners', icon: 'key' });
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
  function rulesCard(policy) {
    var rules = (policy && Array.isArray(policy.rules)) ? policy.rules : [];
    var out = '<div class="card" id="rules-card"><h2>Standing rules</h2>' +
      '<p class="muted">Conditional rules that approve or hold proposed actions automatically. Merge and delete always wait for you.</p>';
    if (!rules.length) return out + '<p class="muted">No standing rules yet. Use "always allow" in the Inbox to create one.</p></div>';
    return out + '<ul>' + rules.map(function (r) {
      var conds = ['kind', 'sphere', 'about', 'to', 'channel', 'by'].filter(function (k) { return r[k]; }).map(function (k) { return k + '=' + r[k]; }).join(', ');
      var end = r.until === 'when-closed' ? ' (until ' + (r.situation || 'closed') + ' closes)' : (r.until ? ' (until ' + fmtTime(r.until) + ')' : '');
      return '<li>' + badge(r.effect || 'approve') + ' <code>' + esc(conds) + '</code>' + esc(end) +
        ' <button class="small danger" data-drop-rule="' + esc(r.id || '') + '">remove</button></li>';
    }).join('') + '</ul></div>';
  }
  function templatesCard(tmpls) {
    tmpls = (tmpls && typeof tmpls === 'object') ? tmpls : {};
    var ids = Object.keys(tmpls).sort();
    var out = '<div class="card" id="templates-card"><h2>Templates</h2>' +
      '<p class="muted">Reusable situation templates with pre-wired attributes and chained checklist steps.</p>';
    if (!ids.length) return out + '<p class="muted">No templates yet. Add one via <code>PUT /api/templates/&lt;id&gt;</code>.</p></div>';
    return out + '<ul>' + ids.map(function (id) {
      var t = tmpls[id] || {};
      var steps = Array.isArray(t.steps) ? t.steps.length : 0;
      return '<li><strong>' + esc(t.name || id) + '</strong> <span class="muted">(' + steps + ' step' + (steps === 1 ? '' : 's') + ')</span> ' +
        '<button class="small" data-apply-template="' + esc(id) + '">start</button> ' +
        '<button class="small danger" data-drop-template="' + esc(id) + '">delete</button></li>';
    }).join('') + '</ul></div>';
  }
  function reinsCard(r) {
    if (!r) return '<div class="card" id="reins-card"><h2>Reins (subscriptions)</h2><p class="muted">Checking %reins on this ship\u2026</p></div>';
    var cfg = r.config || {};
    var hosts = Array.isArray(r.hosts) ? r.hosts : [];
    var hostSummary = !r.available
      ? 'Not installed on this ship.'
      : (!hosts.length ? 'Installed, no online hosts reported.' : hosts.map(function (h) {
          var ags = Array.isArray(h.agents) && h.agents.length ? ' (' + h.agents.join(', ') + ')' : '';
          return h.ship + ' [' + (h.harness || 'unknown') + ']' + ags;
        }).join('; '));
    var targetLine = r.active_target
      ? 'Active target: <code>' + esc(r.active_target.host) + '</code> / <code>' + esc(r.active_target.agent) + '</code>.'
      : (r.note ? esc(r.note) : '');
    return '<div class="card" id="reins-card"><h2>Reins (subscriptions)</h2>' +
      '<p class="muted">Route Orrery AI calls (generator, text dumps, instruct, refine, readers, brief) through your ship\'s <code>%reins</code> harnesses to use your Claude/agent subscriptions instead of OpenRouter credits.</p>' +
      '<p class="muted">' + esc(hostSummary) + (targetLine ? ' ' + targetLine : '') + '</p>' +
      '<p><label class="box"><input type="checkbox" name="enabled"' + (cfg.enabled ? ' checked' : '') + '> use Reins for Orrery AI</label> ' +
      '<label class="box"><input type="checkbox" name="fallback_openrouter"' + (cfg.fallback_openrouter !== false ? ' checked' : '') + '> fall back to OpenRouter / Armillary if offline</label></p>' +
      '<p><label class="field">host <input name="host" value="' + esc(cfg.host || '') + '" placeholder="auto from dispatch"></label> ' +
      '<label class="field">agent <input name="agent" value="' + esc(cfg.agent || '') + '" placeholder="auto (claude-code)"></label></p>' +
      '<p><label class="field">model <input name="model" value="' + esc(cfg.model || '') + '" placeholder="default"></label> ' +
      '<label class="field">account <input name="account" value="' + esc(cfg.account || '') + '" placeholder="auto"></label></p>' +
      '<p><button data-save-reins="1">save Reins</button> <button class="small" data-test-reins="1">test Reins</button> <span id="reins-test-out" class="muted"></span></p></div>';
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
      out += '<div class="card" id="dump-needs"><h2>Needs your input (' + need.length + ')</h2>' +
        '<p class="muted">It found facts and actions in these. Say where they belong and it files them.</p>';
      out += need.map(function (d) {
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
        var truncNote = d.truncated ? ' &middot; <span class="bad">clipped to 28 KB for extraction</span>' : '';
        var h = '<div class="dump-item" data-dump-box="' + esc(d.id) + '">' +
          '<div>' + dumpSays('needs_target') + ' <strong>' + esc(d.title || d.kind || 'Pasted text') + '</strong> <span class="muted">' + fmtTime(d.created) + ' &middot; ' + esc(String(d.text_len || 0)) + ' B' + truncNote + '</span></div>' +
          (d.summary ? '<p>' + esc(d.summary) + '</p>' : '') +
          '<p class="bad">' + esc(d.question || 'Where should this go?') + '</p>' +
          (d.preview ? '<pre class="dump-preview">' + esc(d.preview) + '</pre>' : '');
        if (cands.length) {
          h += '<div class="dump-cands">' + cands.map(function (c) {
            var label = (c.name || (byId[c.id] && byId[c.id].name) || c.id);
            return '<button type="button" class="btn s" data-dump-assign-id="' + esc(d.id) + '" data-dump-target="' + esc(c.id) + '" title="' + esc(c.reason || '') + '">Put it under ' + esc(label) + '</button>';
          }).join('') + '</div>';
        }
        h += '<p><label class="field">Or pick where <select data-dump-select="' + esc(d.id) + '">' + targetOpts + '</select></label> ' +
          '<button type="button" class="btn s" data-dump-pick-id="' + esc(d.id) + '">Put it here</button></p>' +
          '<p><label class="field">Or a new situation <input data-dump-new-name="' + esc(d.id) + '" value="' + esc(sugName) + '"></label> ' +
          '<label class="field">Sphere <select data-dump-new-sphere="' + esc(d.id) + '">' + itemSphereOpts + '</select></label> ' +
          '<button type="button" class="btn s p" data-dump-create-id="' + esc(d.id) + '">Make it and file</button> ' +
          '<button type="button" class="btn s d" data-dump-drop="' + esc(d.id) + '">Discard</button></p></div>';
        return h;
      }).join('') + '</div>';
    }
    out += '<div class="card" id="dump-recent"><h2>Handed in lately</h2>';
    if (!rest.length) {
      out += '<p class="muted">Nothing handed in yet.</p>';
    } else {
      out += rest.map(function (d) {
        var tgtLink = d.target ? '<a href="#body/' + esc(d.target) + '">' + esc((byId[d.target] && byId[d.target].name) || d.target) + '</a>' : '';
        var counts = d.status === 'filed' ? ' &middot; ' + plural2(d.filed_obs || 0, 'fact', 'facts') + ', ' + plural2(d.filed_acts || 0, 'action', 'actions') : '';
        var truncNote = d.truncated ? ' &middot; <span class="bad">clipped to 28 KB for extraction</span>' : '';
        var retryBtn = d.status === 'error' ? '<button type="button" class="btn s" data-dump-retry="' + esc(d.id) + '">Try again</button>' : '';
        return '<div class="dump-item">' +
          '<div>' + dumpSays(d.status) + ' <strong>' + esc(d.title || d.kind || 'Pasted text') + '</strong>' +
          (tgtLink ? ' &rarr; ' + tgtLink + (d.created_situation ? ' <span class="muted">(new situation)</span>' : '') : '') +
          ' <span class="muted">' + fmtTime(d.created) + counts + truncNote + '</span></div>' +
          (d.summary || d.preview ? '<p>' + esc(d.summary || clip(d.preview, 160)) + '</p>' : '') +
          (d.error ? '<p class="bad">' + dumpError(d.error) + '</p>' : '') +
          '<div class="bar">' + retryBtn + '<button type="button" class="btn s" data-dump-view="' + esc(d.id) + '">See the text</button>' +
          '<button type="button" class="btn s d" data-dump-drop="' + esc(d.id) + '">Delete</button></div>' +
          '<div id="dump-raw-' + esc(d.id) + '">' + dumpText(d.id) + '</div></div>';
      }).join('');
    }
    return out + '</div>';
  }
  function dumpView(dumps, state) {
    var bodies = (state && Array.isArray(state.bodies)) ? state.bodies : [];
    var sits = bodies.filter(function (b) { return b.kind === 'situation' || b.kind === 'activity'; })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    var optHtml = '<option value="">Auto-detect (or create new situation)</option>' + sits.map(function (b) {
      return '<option value="' + esc(b.id) + '">' + esc((b.name || b.id) + ' (' + b.id + ')') + '</option>';
    }).join('');
    return '<h1>Dump text</h1>' +
      '<div class="card" id="dump-form"><h2>Paste transcript, chat log, or notes</h2>' +
      '<p class="muted">Drop raw text (up to 256 KB) here. Orrery routes it to the right situation, creates a new one if needed, or prompts you below when it is not sure.</p>' +
      '<p><label class="field">kind <select name="kind"><option value="transcript">Meeting transcript</option><option value="chat-log">Chat log</option><option value="notes">Notes</option><option value="email">Email thread</option></select></label> ' +
      '<label class="field">title <input name="title" placeholder="optional"></label> ' +
      '<label class="field">target <select name="target">' + optHtml + '</select></label></p>' +
      '<p><textarea id="dump-text" name="text" rows="10" placeholder="Paste text here, or drop a .txt / .md / .vtt file\u2026"></textarea></p>' +
      '<p><button data-dump-send="1">process text</button> <input type="file" data-dump-file="1" accept=".txt,.md,.vtt,.srt,.log,text/plain" aria-label="load text file"></p></div>' +
      '<div id="dump-lists">' + dumpLists(dumps, state) + '</div>';
  }
  function settings(schema, policy, generator, last, reconcile, telegram, telegramLast, execLast, chat, chatLast, dms, channels, calLast, mail, mailLast, briefLast, read, readLast, reasons, tally, corrections, travel, travelLast, week) {
    var ow = week && week.owners;
    var coLink = '<div class="card"><h2>Co-owner ships</h2><p class="muted">' +
      (ow && ow.mode === 'delegate'
        ? 'This ship is connected as a co-owner to <code>' + esc(ow.primary || '') + '</code>. '
        : 'Give other ships you control full owner access to this Orrery. ') +
      '<a href="#sharing">Manage co-owner ships on Sharing</a>.</p></div>';
    return '<h1>Settings</h1>' + coLink + prefsCard(schema, reasons) + correctionsCard(corrections) + '<div id="rules-slot">' + rulesCard(policy) + '</div><div id="templates-slot">' + templatesCard(week && week.templates) + '</div><div id="reins-slot">' + reinsCard(week && week.reins) + '</div>' + armillaryCard(week && week.armillary) + generatorCard(generator, last) + qualityCard(tally) + reconcileCard(reconcile) + executorCard(execLast, calLast, policy) + travelCard(travel, travelLast) + weekCard(week) + telegramCard(telegram, telegramLast) + chatCard(chat, chatLast, dms, channels) + mailCard(mail, mailLast) + readCard(read, readLast) + browsingCard(week && week.browsing, week && week.browsingLast, week && week.browsingInterests) + briefCard(briefLast) + transferCard(ow) +
      '<div class="card"><h2>schema.json</h2><textarea id="schema" aria-label="schema.json">' + esc(JSON.stringify(schema, null, 2)) + '</textarea>' +
      '<p><button data-save="schema">save schema</button></p></div>' +
      '<div class="card"><h2>policy.json</h2><textarea id="policy" aria-label="policy.json">' + esc(JSON.stringify(policy, null, 2)) + '</textarea>' +
      '<p><button data-save="policy">save policy</button></p></div>';
  }

  // a key's scope in words: what it sees, what it may propose, whether it
  // writes, and whether it may file the sensitive attributes it never reads
  function scopeText(sc) {
    sc = sc || {};
    var parts = [sc.kinds && sc.kinds.length ? sc.kinds.join(', ') : 'no kinds',
      sc.actions && sc.actions.length ? 'actions ' + sc.actions.join(', ') : 'no actions',
      sc.write ? 'writes' : 'read-only'];
    if (sc.sensitive === 'write') parts.push('writes sensitive');
    return parts.join(' \u00b7 ');
  }
  // the keys: each with its identity, scope, when it was made and last
  // used (the ship records use to the hour), and a revoke; a mint form
  // built from the schema's kinds and action kinds; a token just minted
  // shown once, until dismissed or the view is left, and never again
  function keys(clients, schema, minted, owners) {
    var isDel = !!(owners && owners.mode === 'delegate');
    var out = '<h1>Keys</h1>';
    if (isDel) {
      out += '<p class="muted">Minting and revoking keys stay on the primary ship (<code>' + esc(owners.primary || '') + '</code>). Keys minted there also work when sent to this ship.</p>';
    }
    if (minted) {
      out += '<div class="card token"><h2>New key</h2><p>' + esc(minted.name || '') + ' <span class="muted">' + esc(minted.id || '') +
        ' \u00b7 writes as ' + esc(minted.by || '') + '</span></p>' +
        '<p>Its token, shown once. The ship keeps only a hash: put it in the client now.</p>' +
        '<p><code id="token">' + esc(minted.token || '') + '</code></p>' +
        '<p><button data-copy="token">copy</button><button data-dismiss-token="1">dismiss</button></p></div>';
    }
    out += '<div class="card"><h2>Minted keys</h2>';
    if (!clients || !clients.length) out += '<p class="muted">No keys yet.</p>';
    else {
      var rows = clients.slice().sort(function (a, b) { return (a.made || '') < (b.made || '') ? 1 : -1; });
      out += thead(['name', 'writes as', 'scope', 'made', 'last used', '']);
      rows.forEach(function (c) {
        out += '<tr>' + cell('name', esc(c.name || '') + '<span class="id">' + esc(c.id || '') + '</span>') + cell('writes as', esc(c.by || '')) +
          cell('scope', esc(scopeText(c.scope))) + cell('made', fmtTime(c.made)) +
          cell('last used', (c.used ? fmtTime(c.used) : '<span class="muted">never</span>') + (c.expires ? '<span class="id">expires ' + fmtTime(c.expires) + '</span>' : '')) +
          cell('', isDel ? '' : '<button class="danger" data-revoke="' + esc(c.id || '') + '" data-name="' + esc(c.name || c.id || '') + '">revoke</button>') + '</tr>';
      });
      out += '</tbody></table><p class="muted">Use is recorded to the hour. A revoked key is refused within a second.</p>';
    }
    out += '</div>';
    if (isDel) return out;
    var kinds = Object.keys((schema && schema.kinds) || {}).sort();
    var actions = schema && Array.isArray(schema.actions) && schema.actions.length ? schema.actions : ['task', 'note', 'message', 'home', 'calendar'];
    function boxes(name, list, on) {
      return list.map(function (k) {
        return '<label class="box"><input type="checkbox" name="' + name + '" value="' + esc(k) + '"' + (on ? ' checked' : '') + '> ' + esc(k) + '</label>';
      }).join(' ');
    }
    out += '<div class="card"><h2>Mint a key</h2><div id="mint">' +
      '<p><label class="field">name <input name="name" maxlength="200" placeholder="Talon on the phone"></label> ' +
      '<label class="field">writes as <input name="by" maxlength="64" placeholder="the name, if blank"></label> ' +
      '<label class="field">expires after <input name="expires_days" type="number" min="1" max="3650" placeholder="never"> days</label></p>' +
      '<p><span class="muted">sees</span> ' + boxes('kinds', kinds, true) + '</p>' +
      '<p><span class="muted">may propose</span> ' + boxes('actions', actions, false) + '</p>' +
      '<p><label class="box"><input type="checkbox" name="write"> may write</label> ' +
      '<label class="box wide"><input type="checkbox" name="sensitive"> may file the sensitive attributes it never reads (needs write)</label></p>' +
      '<p><button data-mint="1">mint</button></p></div></div>';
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
  function kindCounts(list) {
    var n = Object.create(null);
    list.forEach(function (b) { n[b.kind] = (n[b.kind] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).map(function (k) {
      return n[k] + ' ' + plural(k, n[k]);
    }).join(', ');
  }
  function spheres(state) {
    state = state || {};
    var all = state.bodies || [], byId = {};
    all.forEach(function (b) { byId[b.id] = b; });
    var rowsOf = function (b) { var v = b.attrs && b.attrs.sphere; return !v ? [] : Array.isArray(v) ? v : [v]; };
    var refOf = function (r) { return r && r.value && typeof r.value === 'object' ? String(r.value.ref || '') : ''; };
    var list = all.filter(function (b) { return b.kind === 'sphere'; });
    if (!byId['sphere/home']) list.unshift({ id: 'sphere/home', kind: 'sphere', name: 'Home', attrs: {} });
    list.sort(function (a, b) { return a.id === 'sphere/home' ? -1 : b.id === 'sphere/home' ? 1 : String(a.name).localeCompare(String(b.name)); });
    var waiting = (state.actions || []).filter(function (a) { return a.kind === 'fact' && a.status === 'proposed' && a.payload && a.payload.attr === 'sphere'; });
    var unfiled = all.filter(function (b) { return b.kind !== 'sphere' && b.kind !== 'note' && b.id !== 'person/me' && !rowsOf(b).length; }).length;
    var live = all.filter(function (b) { var p = b.kind === 'situation' && phase(b); return p && p !== 'over' && p !== 'closed' && p !== 'cancelled'; });
    var out = '<h1>Spheres</h1><p class="muted">The parts of your life. Whatever is filed under none is home\'s. ' +
      'What a model files under a sphere waits for you in the Inbox until you have confirmed three there.</p>' +
      '<div id="pairing-card"></div>';
    list.forEach(function (s) {
      var members = all.filter(function (b) { return rowsOf(b).some(function (r) { return refOf(r) === s.id; }); });
      var asks = waiting.filter(function (a) { return a.payload.value && a.payload.value.ref === s.id; });
      var summary = s.attrs && s.attrs.summary && s.attrs.summary.value;
      var sits = live.filter(function (b) { return situationSpheres(b, byId).indexOf(s.id) >= 0; }).map(function (b) { return b.id; });
      var others = members.filter(function (b) { return b.kind !== 'situation'; });
      out += '<div class="card"><h2>' + esc(s.name || s.id) + '</h2>' + (summary ? '<p>' + esc(summary) + '</p>' : '');
      if (sits.length) out += situationCards(sits, state, 12);
      else if (!others.length) out += '<p class="muted">' + (s.id === 'sphere/home' ? 'Nothing filed here by name.' : 'Nothing filed here yet.') + '</p>';
      else out += '<p class="muted">No open situations.</p>';
      if (others.length) {
        out += '<details><summary class="muted">' + esc(kindCounts(others)) + ' filed here</summary><ul>' + others.map(function (b) {
          var r = rowsOf(b).filter(function (x) { return refOf(x) === s.id; })[0] || {};
          return '<li><a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a> <span class="muted">' + esc(b.kind) + ' &middot; filed by ' + esc(r.by || '') + '</span></li>';
        }).join('') + '</ul></details>';
      }
      if (s.id === 'sphere/home' && unfiled) out += '<p class="muted">And ' + unfiled + ' more under no sphere.</p>';
      if (asks.length) out += '<p><a href="#inbox">' + asks.length + ' waiting for you</a>: ' + asks.map(function (a) { return namedText(a.title, byId); }).join('; ') + '</p>';
      out += '<p><a href="#body/' + esc(s.id) + '">share or stop sharing it</a> &middot; <a href="#sharing">all sharing</a></p>';
      out += '</div>';
    });
    return out;
  }

  function seg(id) { return String(id).split('/').map(encodeURIComponent).join('/'); }

  // ==== the frame ====
  // The shared pieces every area uses. Each is finished here and one line
  // says what it is for. The areas below add to their own block and leave
  // these alone.

  // the seven areas in the order the sidebar and the phone bar show them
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
  // route(hash) -> { area, tab, name, id }. name is the old view name, for
  // the screens not yet redone. An address nobody knows opens Today.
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
  // tabs(area, list, current): the tab bar, one link a row of [slug, label, count]
  function tabs(area, list, current) {
    return (list || []).map(function (t) {
      return '<a href="#' + esc(area) + '/' + esc(t[0]) + '"' + (t[0] === current ? ' aria-current="page"' : '') + '>' + esc(t[1]) +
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
  // mainOnly(owners, html): on a co-owner ship, turns every control in html
  // off and says that the main ship does it; the main ship's html is left
  function mainOnly(ow, h) {
    if (!ow || ow.mode !== 'delegate') return h;
    return String(h).replace(/<(button|input|select|textarea)(?=[\s>])/g, '<$1 disabled') +
      '<p class="muted">Only the main ship <code>' + esc(ow.primary || '') + '</code> can do this.</p>';
  }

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
  function clip(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function lines(xs) { return [].concat(xs || []).map(String).filter(Boolean); }

  // what needs a look: each check a line that opens to its items, and a
  // check with nothing to say says nothing. The page alone shows it: it
  // never pushes (the owner's choice, 2026-10-30)
  function needsLook(state, acts, rec, verdicts, now) {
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
    return out.length ? out.join('') : '<p class="muted">Nothing needs a look.</p>';
  }

  // the table, a kind at a time: one row per body, the columns the
  // attributes most of its kind carry, each value's source on hover;
  // filters and sorting redraw it from the state held
  var exploreFilter = { kind: 'situation', find: '', phase: 'open', sphere: '', source: '', by: '', conf: '', since: '', attr: '', has: 'has', sort: '', desc: false };
  function exploreKind(state, f) {
    var kinds = Object.create(null);
    (state.bodies || []).forEach(function (b) { kinds[b.kind] = (kinds[b.kind] || 0) + 1; });
    var kind = kinds[f.kind] ? f.kind : kinds.situation ? 'situation' : Object.keys(kinds).sort()[0] || '';
    return { kinds: kinds, kind: kind, mine: (state.bodies || []).filter(function (b) { return b.kind === kind; }) };
  }
  function exploreCols(k) {
    var counts = Object.create(null);
    k.mine.forEach(function (b) { Object.keys(b.attrs || {}).forEach(function (a) { counts[a] = (counts[a] || 0) + 1; }); });
    var attrs = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || (a < b ? -1 : 1); });
    return { attrs: attrs, cols: (k.kind === 'situation' ? ['phase'] : []).concat(attrs.slice(0, k.kind === 'situation' ? 8 : 7)) };
  }
  function exploreRows(state, f, now) {
    state = state || {}; f = f || exploreFilter; now = now || new Date().toISOString();
    var byId = index(state), k = exploreKind(state, f), c = exploreCols(k);
    var since = f.since ? new Date(Date.parse(now) - Number(f.since) * 86400000).toISOString() : '';
    var rows = k.mine.filter(function (b) {
      if (f.find && String(b.name || b.id).toLowerCase().indexOf(String(f.find).toLowerCase()) < 0) return false;
      if (k.kind === 'situation' && f.phase !== 'all' && !!PAST[phase(b, now)] !== (f.phase === 'past')) return false;
      var xs = allRows(b);
      if (f.source && !xs.some(function (x) { return srcOf(x.r) === f.source; })) return false;
      if (f.by && !xs.some(function (x) { return x.r.by === f.by; })) return false;
      if (f.conf && !xs.some(function (x) { return typeof x.r.conf === 'number' && x.r.conf < Number(f.conf); })) return false;
      if (since && !xs.some(function (x) { return x.r.at && x.r.at >= since; })) return false;
      if (f.attr && (rowsAt(b, f.attr).length > 0) !== (f.has !== 'lacks')) return false;
      if (f.sphere) {
        var sp = k.kind === 'situation' ? situationSpheres(b, byId) : sphereRefs(b).length ? sphereRefs(b) : ['sphere/home'];
        if (sp.indexOf(f.sphere) < 0) return false;
      }
      return true;
    });
    var text = function (b, col) { return col === '@name' ? String(b.name || b.id) : col === 'phase' ? phase(b, now) : rowsAt(b, col).map(function (r) { return plain(r.value, byId); }).join(', '); };
    var key = f.sort || (k.kind === 'situation' ? 'starts' : ''), dir = f.desc ? -1 : 1;
    rows.sort(function (a, b) {
      var x = key ? text(a, key) : '', y = key ? text(b, key) : '';
      if (x !== y) { if (!x) return 1; if (!y) return -1; return (x < y ? -1 : 1) * dir; }
      return String(a.name || a.id).localeCompare(String(b.name || b.id));
    });
    var head = function (col, label) { return '<th scope="col"><button class="link" data-explore-sort="' + esc(col) + '">' + esc(label) + (key === col && f.sort ? (f.desc ? ' ↓' : ' ↑') : '') + '</button></th>'; };
    var out = '<div id="explore-rows"><p class="muted">' + rows.length + ' of ' + k.mine.length + ' ' + esc(plural(k.kind, k.mine.length)) + (rows.length > 200 ? ', the first 200 shown' : '') + '</p>';
    if (!rows.length) return out + '</div>';
    out += '<table class="explore"><thead><tr>' + head('@name', 'name') + c.cols.map(function (col) { return head(col, col); }).join('') + '</tr></thead><tbody>';
    rows.slice(0, 200).forEach(function (b) {
      out += '<tr>' + cell('name', '<a href="#body/' + esc(b.id) + '">' + esc(b.name || b.id) + '</a>') + c.cols.map(function (col) {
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
    var byId = index(state), k = exploreKind(state, f), c = exploreCols(k);
    var seenSrc = Object.create(null), seenBy = Object.create(null);
    k.mine.forEach(function (b) { allRows(b).forEach(function (x) { var s = srcOf(x.r); if (s) seenSrc[s] = true; if (x.r.by) seenBy[x.r.by] = true; }); });
    var spheresHere = [['sphere/home', 'Home']].concat((state.bodies || []).filter(function (b) { return b.kind === 'sphere' && b.id !== 'sphere/home'; }).map(function (b) { return [b.id, b.name || b.id]; }));
    var pick = function (name, label, values, cur, none) {
      return '<label class="field">' + label + ' <select data-explore="' + name + '">' + (none === false ? '' : '<option value="">' + (none || 'any') + '</option>') +
        values.map(function (v) { var val = Array.isArray(v) ? v[0] : v, txt = Array.isArray(v) ? v[1] : v; return '<option value="' + esc(val) + '"' + (String(val) === String(cur) ? ' selected' : '') + '>' + esc(txt) + '</option>'; }).join('') + '</select></label> ';
    };
    var out = '<div id="explore-table"><p class="kinds">' + Object.keys(k.kinds).sort(function (a, b) { return k.kinds[b] - k.kinds[a]; }).map(function (kd) {
      return '<button data-explore-kind="' + esc(kd) + '"' + (kd === k.kind ? ' class="on"' : '') + '>' + esc(plural(kd, k.kinds[kd])) + ' ' + k.kinds[kd] + '</button>';
    }).join(' ') + '</p><p>' +
      '<label class="field">name <input data-explore="find" value="' + esc(f.find || '') + '" placeholder="any"></label> ' +
      (k.kind === 'situation' ? pick('phase', 'phase', [['open', 'open'], ['past', 'past'], ['all', 'all']], f.phase || 'open', false) : '') +
      pick('sphere', 'sphere', spheresHere, f.sphere) +
      pick('source', 'a value from', Object.keys(seenSrc).sort(), f.source) +
      pick('by', 'said by', Object.keys(seenBy).sort(), f.by) +
      pick('conf', 'a value under', [['95', '95 confidence'], ['80', '80 confidence']], f.conf) +
      pick('since', 'a value since', [['1', 'a day ago'], ['7', 'a week ago'], ['30', 'a month ago']], f.since) +
      pick('has', '', [['has', 'has'], ['lacks', 'lacks']], f.has || 'has', false) + pick('attr', '', c.attrs, f.attr, 'any attribute') +
      '</p>' + exploreRows(state, f, now) + '</div>';
    return out;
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
  var factsFilter = { source: '', source_id: '', by: '', attr: '', kind: '', status: '', since: '', offset: 0 };
  // struck: a retraction the owner made, apart from the ship's own
  // housekeeping, which on ricsul was most of what was taken back
  // (version 134)
  var STATUSES = ['live', 'superseded', 'expired', 'retracted', 'struck', 'future'];
  function factsQuery(f, now) {
    now = now || new Date().toISOString();
    return Object.keys(f).filter(function (k) { return k !== 'offset' && f[k]; }).map(function (k) {
      var v = k === 'since' ? new Date(Date.parse(now) - Number(f[k]) * 86400000).toISOString() : f[k];
      return encodeURIComponent(k) + '=' + encodeURIComponent(v);
    }).concat(['offset=' + (f.offset || 0), 'limit=100']).join('&');
  }
  function factsRows(ans, state) {
    if (!ans) return '<p class="muted">Pick what to see and press show.</p>';
    if (ans.error) return '<p class="bad">' + esc(ans.error) + '</p>';
    var byId = index(state), out = '';
    var src = ans.by_source || {}, total = function (k) { return Object.keys(src[k]).reduce(function (n, x) { return n + src[k][x]; }, 0); };
    var kinds = Object.keys(src).sort(function (a, b) { return total(b) - total(a); });
    if (kinds.length) {
      out += thead(['source'].concat(STATUSES.map(function (x) { return x === 'retracted' ? 'retired by the ship' : x === 'struck' ? 'struck by you' : x; }), ['you struck'])) + kinds.map(function (k) {
        var c = src[k], all = total(k);
        return '<tr>' + cell('source', esc(k || '(none)')) + STATUSES.map(function (x) { return cell(x, String(c[x] || 0)); }).join('') +
          cell('you struck', all ? Math.round(100 * (c.struck || 0) / all) + '%' : '') + '</tr>';
      }).join('') + '</tbody></table>';
    }
    var who = ans.by || {}, ws = Object.keys(who).sort(function (a, b) { return who[b] - who[a]; });
    if (ws.length) out += '<p class="muted">by ' + ws.map(function (w) { return esc(w) + ' ' + who[w]; }).join(' \u00b7 ') + '</p>';
    var rows = ans.rows || [], from = ans.offset || 0;
    out += '<p class="muted">' + (rows.length ? (from + 1) + ' to ' + (from + rows.length) + ' of ' : '') + (ans.total || 0) + ' facts, newest recorded first</p>';
    if (rows.length) {
      out += thead(['recorded', 'body', 'attribute', 'value', 'status', 'source', 'by', 'conf']) + rows.map(function (r) {
        var s = r.source || {};
        return '<tr>' + cell('recorded', fmtTime(r.seen)) + cell('body', '<a href="#body/' + esc(r.subject) + '">' + esc(r.name || r.subject) + '</a>') +
          cell('attribute', esc(r.attr)) + cell('value', esc(clip(plain(r.value, byId), 80))) + cell('status', badge(r.class || r.status)) +
          cell('source', '<button class="link" data-facts-source="' + esc((s.kind || '') + '|' + (s.id || '')) + '" title="everything from this source">' + esc(clip((s.kind || '') + (s.id ? ' ' + s.id : ''), 60)) + '</button>') +
          cell('by', esc(r.by || '')) + cell('conf', String(r.conf)) + '</tr>';
      }).join('') + '</tbody></table>';
      out += '<p>' + (from > 0 ? '<button data-facts-page="-1">newer</button>' : '') + (from + rows.length < (ans.total || 0) ? '<button data-facts-page="1">older</button>' : '') + '</p>';
    }
    return out;
  }
  function factsCard(state, ans, f) {
    state = state || {}; f = f || factsFilter;
    var kinds = Object.keys((state.bodies || []).reduce(function (m, b) { m[b.kind] = true; return m; }, {})).sort();
    var sel = function (name, label, values, cur) {
      return '<label class="field">' + label + ' <select data-facts="' + name + '"><option value="">any</option>' + values.map(function (v) {
        var val = Array.isArray(v) ? v[0] : v, txt = Array.isArray(v) ? v[1] : v;
        return '<option value="' + esc(val) + '"' + (String(val) === String(cur) ? ' selected' : '') + '>' + esc(txt) + '</option>';
      }).join('') + '</select></label> ';
    };
    var box = function (name, label) { return '<label class="field">' + label + ' <input data-facts="' + name + '" value="' + esc(f[name] || '') + '" placeholder="any"></label> '; };
    return '<div id="facts-card"><p>' + box('source', 'source') + box('source_id', 'source id') + box('by', 'said by') + box('attr', 'attribute') +
      sel('kind', 'of a', kinds, f.kind) + sel('status', 'status', STATUSES, f.status) + sel('since', 'recorded since', [['1', 'a day ago'], ['7', 'a week ago'], ['30', 'a month ago']], f.since) +
      '<button data-facts-show="1">show</button></p><div id="facts-rows">' + factsRows(ans, state) + '</div></div>';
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
  function searchCard(ans, q) {
    return '<div id="explore-search"><p><input data-search="q" value="' + esc(q || '') + '" placeholder="search bodies, facts, actions\u2026" aria-label="search orrery"> ' +
      '<button data-search-go="1">search</button></p><div id="search-results">' + searchResults(ans) + '</div></div>';
  }
  function prepCard(p) {
    if (!p) return '';
    var parts = p.participants || [], wait = p.waiting_on_them || [], owe = p.owe_them || [];
    if (!parts.length && !wait.length && !owe.length) return '';
    var out = '<div class="card" id="body-prep"><h2>Prep dossier</h2>';
    if (parts.length) {
      out += '<h3>People</h3><ul>' + parts.map(function (x) {
        var meta = [x.relationship, x.employer, x.status].filter(Boolean).join(' \u00b7 ');
        return '<li><a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>' + (meta ? ' <span class="muted">' + esc(meta) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    if (owe.length) {
      out += '<h3>You owe / open</h3><ul>' + owe.map(function (x) { return '<li>' + esc(x.title || '') + '</li>'; }).join('') + '</ul>';
    }
    if (wait.length) {
      out += '<h3>Waiting on them</h3><ul>' + wait.map(function (x) { return '<li>' + fmtValue(x.value) + ' <span class="muted">since ' + fmtTime(x.since) + '</span></li>'; }).join('') + '</ul>';
    }
    return out + '</div>';
  }
  function radarCard(r) {
    if (!r) return '';
    var sw = r.stale_waiting || [], ss = r.stale_situations || [], st = r.stale_tasks || [], rn = r.upcoming_renewals || [];
    if (!sw.length && !ss.length && !st.length && !rn.length) return '';
    var out = '<div id="radar-card">';
    if (sw.length) out += '<details class="look"><summary>' + sw.length + ' overdue waiting-on</summary><ul>' + sw.map(function (x) { return '<li><a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>: ' + esc(x.waiting_on || '') + ' <span class="muted">since ' + fmtTime(x.since) + '</span></li>'; }).join('') + '</ul></details>';
    if (ss.length) out += '<details class="look"><summary>' + ss.length + ' quiet situation' + (ss.length === 1 ? '' : 's') + ' (14+ days)</summary><ul>' + ss.map(function (x) { return '<li><a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a> <span class="muted">last activity ' + fmtTime(x.last_activity) + '</span></li>'; }).join('') + '</ul></details>';
    if (st.length) out += '<details class="look"><summary>' + st.length + ' stale approved task' + (st.length === 1 ? '' : 's') + ' (7+ days)</summary><ul>' + st.map(function (x) { return '<li>' + esc(x.title || '') + ' <span class="muted">since ' + fmtTime(x.last_change) + '</span></li>'; }).join('') + '</ul></details>';
    if (rn.length) out += '<details class="look"><summary>' + rn.length + ' upcoming renewal' + (rn.length === 1 ? '' : 's') + '</summary><ul>' + rn.map(function (x) { return '<li><a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a> <span class="muted">renews ' + esc(x.renews_on || '') + (x.amount ? ' \u00b7 ' + esc(x.amount) : '') + '</span></li>'; }).join('') + '</ul></details>';
    return out + '</div>';
  }
  function explore(state, acts, rec, verdicts, now, facts) {
    return '<h1>Explore</h1>' +
      '<div class="card"><h2>Search</h2>' + searchCard(null, '') + '</div>' +
      '<div class="card"><h2>Needs a look</h2><div id="look">' + needsLook(state, acts, rec, verdicts, now) + '</div><div id="radar-slot"></div></div>' +
      '<div class="card"><h2>What the ship knows</h2>' + exploreTable(state, exploreFilter, now) + '</div>' +
      '<div class="card"><h2>Facts, where they came from</h2>' + factsCard(state, facts, factsFilter) + '</div>' +
      '<div class="card"><h2>The parts</h2><div id="parts">' + partsCard(rec, verdicts) + '</div></div>';
  }

  var render = {
    phase: phase,
    // the frame
    AREAS: AREAS, icon: icon, tabs: tabs, tabList: tabList, card: card, dialog: dialog, waitLine: waitLine, keepForm: keepForm, isCurrent: isCurrent, tokenOf: tokenOf, tabCache: tabCache, mayWrite: mayWrite, mainOnly: mainOnly, needs: needs,
    yesCount: yesCount, explore: explore, searchCard: searchCard, searchResults: searchResults, prepCard: prepCard, radarCard: radarCard, needsLook: needsLook, exploreTable: exploreTable, exploreRows: exploreRows, partsCard: partsCard, exploreFilter: exploreFilter,
    factsCard: factsCard, factsRows: factsRows, factsQuery: factsQuery,
    bodies: bodies, body: body, inbox: inbox, settings: settings, keys: keys, spheres: spheres, locationCard: locationCard, pairingCard: pairingCard, browsingCard: browsingCard, transferCard: transferCard, ownersCard: ownersCard, ownerBanner: ownerBanner, importPreview: importPreview, byWho: byWho, sharing: sharing, bodySharingCard: bodySharingCard, forWhom: forWhom, assignBox: assignBox,
    personPicker: personPicker, matchScore: matchScore, pickMatches: pickMatches, pickList: pickList, payloadLine: payloadLine, namedText: namedText, esc: esc, fmtValue: fmtValue,
    seg: seg, route: route, sseEvent: sseEvent, graphOf: graphOf, nodePane: nodePane, edgePane: edgePane, dupesOf: dupesOf, tidyCard: tidyCard, prefsCard: prefsCard, rulesCard: rulesCard, templatesCard: templatesCard, reinsCard: reinsCard, dumpView: dumpView, dumpLists: dumpLists, dumpOpen: dumpOpen, qualityCard: qualityCard, correctionsCard: correctionsCard, instructBox: instructBox, notTrue: notTrue,
  };
  // ==== areas, drawing half ====
  // One block for each area. The lane that fills an area edits only its own
  // block: the drawing functions it adds (pure, they take data and return
  // html), its SCREEN, TABS and NEEDS entries, and its exports. Functions
  // that were already here stay where they are and are exported above.

  // ---- area: today and inbox ----
  SCREEN.today = function () { return 'today'; };
  // each filter is a screen of its own, so a move between filters draws; History also reads every action
  SCREEN.inbox = function (tab) { return tab ? 'inbox:' + tab : 'inbox'; };
  TABS.today = [];
  TABS.inbox = [];
  // Today reads the state and the settings page's records (travel, weather, nudges, the brief)
  NEEDS.today = function () { return ['/state', '/settings']; };
  NEEDS.inbox = function () { return ['/state']; };
  NEEDS['inbox:history'] = function () { return ['/state', '/actions?status=all&limit=200']; };

  // ---- the Inbox: filters, the sentence for a yes, the list ----
  var OPEN_STATUS = { proposed: true, approved: true, claimed: true, waiting: true };
  var INBOX_FILTERS = [['waiting', 'Waiting'], ['late', 'Late'], ['snoozed', 'Snoozed'], ['quiet', 'Quiet drafts'], ['assigned', 'With others'], ['history', 'History']];
  var NOTHING = { waiting: 'Nothing waiting.', late: 'Nothing late.', snoozed: 'Nothing snoozed.', quiet: 'Nothing held for quiet hours.', assigned: 'Nothing with other people.', history: 'Nothing in the history yet.' };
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
    if (!OPEN_STATUS[a.status]) return false;
    var snoozed = snoozedUntil(a, now) > 0, quiet = a.status === 'proposed' && !!(a.payload && a.payload.quiet === true);
    if (filter === 'late') return lateBy(a, now) > 0;
    if (filter === 'snoozed') return snoozed;
    if (filter === 'quiet') return quiet && !snoozed;
    if (filter === 'assigned') return assignedAway(a) && !snoozed;
    return !snoozed && !quiet && !assignedAway(a);
  }
  // proposed, and not snoozed, quiet or with someone else: what Today and the menu count
  function needsYes(a, now) { return a.status === 'proposed' && inFilter(a, 'waiting', now); }
  function yesCount(state) { return ((state && state.actions) || []).filter(function (a) { return needsYes(a); }).length; }
  // the weather record's note. The ship's own line for having no place to ask about is told in plain words.
  function weatherSays(note) { return /^no point\b/.test(note || '') ? 'No weather yet. It needs a home with a point on the map, or your phone\'s place.' : String(note || ''); }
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
  // the filters as chips, each a link to its address, with a count
  function inboxChips(actions, filter, now) {
    return '<div class="chips" role="group" aria-label="Filter">' + INBOX_FILTERS.map(function (f) {
      var n = f[0] === 'history' ? 0 : (actions || []).filter(function (a) { return inFilter(a, f[0], now); }).length;
      return '<a class="chip" href="#inbox' + (f[0] === 'waiting' ? '' : '/' + f[0]) + '"' + (f[0] === filter ? ' aria-current="page"' : '') + '>' + esc(f[1]) + (n ? ' <span class="count">' + n + '</span>' : '') + '</a>';
    }).join('') + '</div>';
  }
  // what to do with an open action besides yes and no
  var SNOOZES = [[60, '1 hour'], [240, '4 hours'], [1440, 'A day'], [10080, 'A week']];
  function actionMore(a, state, now) {
    var open = a.status === 'proposed' || a.status === 'approved', high = !!(a.payload && a.payload.priority === 'high'), out = '';
    if (open) {
      out += '<div class="f2"><label class="f">Due<span class="bar"><span>' + (a.due ? fmtTime(a.due) : 'No due date') + '</span> ' +
        '<button type="button" class="btn s" data-due-open="' + esc(a.id) + '" data-due-now="' + esc(a.due || '') + '">Move due</button></span></label>' +
        '<label class="f">Snooze<span class="bar"><select class="i" data-snooze-for="' + esc(a.id) + '" aria-label="Snooze for">' + SNOOZES.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="btn s" data-snooze-set="' + esc(a.id) + '">Snooze</button>' +
        (snoozedUntil(a, now) ? '<button type="button" class="btn s q" data-snooze-clear="' + esc(a.id) + '">Wake it now</button>' : '') + '</span></label></div>';
      // high (version 110): nagged about once late; only a due makes it late
      if (a.due) out += '<p><button type="button" class="btn s" data-priority="' + esc(a.id) + '" data-level="' + (high ? '' : 'high') + '">' + (high ? 'not high' : 'mark high') + '</button></p>';
    }
    // a note under a proposed action refines it before approval (version 36). The ship refines
    // the reader's three kinds and no other; a merge or a home action has no payload shape a note could be held to.
    if (a.status === 'proposed' && REFINABLE.indexOf(a.kind) >= 0) {
      out += '<div class="refine"><label class="f">Change it in your words<input class="i" data-refine-text="' + esc(a.id) + '" placeholder="Say what should be different"></label>' +
        '<div class="bar"><button type="button" class="btn s" data-refine="' + esc(a.id) + '">Rewrite</button><span class="hint" data-refine-note="' + esc(a.id) + '"></span></div></div>';
    } else if (a.status === 'proposed') {
      out += instructBox('', a.id, 'Answer it: "remove her", "she was never there"');
    }
    // who does it (version 95): someone with their own orrery gets it in their Inbox once this is approved
    if (a.status === 'proposed' && ASSIGNABLE.indexOf(a.kind) >= 0 && !(a.payload && a.payload.twin)) out += assignBox(a, state);
    if (a.status === 'proposed' && a.kind !== 'merge' && a.kind !== 'delete') {
      var rSpec = { effect: 'approve', kind: a.kind };
      if (a.by) rSpec.by = a.by;
      if (a.payload && a.payload.to) rSpec.to = a.payload.to;
      else if (a.about && a.about.length) rSpec.about = a.about[0];
      if (a.kind === 'message' && a.payload && (a.payload.channel || a.payload.via)) rSpec.channel = a.payload.channel || a.payload.via;
      out += '<p><button type="button" class="btn s q" data-approve-rule="' + esc(a.id) + '" data-rule="' + esc(JSON.stringify(rSpec)) + '">Always allow ones like this</button></p>';
    }
    return out;
  }
  // one action: what it is, what a yes does, and the rest behind More
  function actionItem(a, state, byId, now, openSet, off) {
    var high = !!(a.payload && a.payload.priority === 'high'), late = lateBy(a, now), snz = snoozedUntil(a, now);
    var dot = late ? 'r' : a.status === 'proposed' ? 'a' : a.status === 'waiting' ? 'w' : 'g';
    var pills = '<span class="pill">' + esc(a.kind) + '</span>' + (high ? '<span class="pill r">high</span>' : '') +
      (a.status === 'approved' ? '<span class="pill g">approved</span>' : '') +
      (a.status === 'claimed' ? '<span class="pill a">claimed by ' + esc(claimant(a)) + '</span>' : '') +
      (a.status === 'waiting' ? '<span class="pill w">waiting' + (a.payload && a.payload.depends_on ? ' on ' + esc(a.payload.depends_on) : '') + '</span>' : '') +
      (snz ? '<span class="pill w">snoozed until ' + fmtTime(new Date(snz).toISOString()) + '</span>' : '') +
      (a.payload && a.payload.quiet === true && a.status === 'proposed' ? '<span class="pill">quiet draft</span>' : '');
    var sub = 'Proposed ' + fmtTime(a.proposed) + ' by ' + byWho(a.by, state) + (a.due ? ' &middot; due ' + fmtTime(a.due) : '') + forWhom(a, state) +
      (late ? ' <span class="bad">late by ' + span(late) + '</span>' : '') + (a.about && a.about.length ? '<br>about ' + links(a.about, byId) : '');
    return '<li class="act' + (late ? ' late' : '') + (off ? ' off' : '') + '" data-id="' + esc(a.id) + '"><div class="row"><span class="dot ' + dot + '"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div>' + sub + '</div></span>' +
      '<span class="e">' + pills + moveButtons(a) + '</span></div>' +
      (OPEN_STATUS[a.status] ? '<p class="yes">' + esc(yesDoes(a, byId)) + '</p>' : '') + whyLine(a.payload, byId) + payloadLine(a.payload, byId) +
      (OPEN_STATUS[a.status] ? '<details data-act="' + esc(a.id) + '"' + (openSet && openSet[a.id] ? ' open' : '') + '><summary>More</summary>' + actionMore(a, state, now) + '</details>' : '') + '</li>';
  }
  // inboxList(actions, state, filter, now, opts): the actions under one filter, newest first.
  // opts.open: the ids whose More is open, which a refresh keeps open
  function inboxList(actions, state, filter, now, opts) {
    now = now || Date.now(); opts = opts || {};
    var byId = index(state), mine = (actions || []).filter(function (a) { return inFilter(a, filter, now); });
    if (!mine.length) return '<div class="empty"><b>' + esc(NOTHING[filter] || NOTHING.waiting) + '</b></div>';
    var pick = mine.some(function (a) { return a.id === opts.pick; }) ? opts.pick : mine[0].id;
    // two panes at desktop: the list, and the picked action. Every action is
    // in the page and the rest are only hidden, so words typed under one are
    // still there after looking at another. Narrow screens show them all.
    return (filter === 'waiting' ? lateCard(mine, byId, now) : '') + inboxSelects(mine, byId) + '<div class="cols inbox"><section class="card picks"><div class="rows">' + mine.map(function (a) {
      var on = a.id === pick, late = lateBy(a, now);
      return '<button type="button" class="row' + (on ? ' on' : '') + '" data-inbox-pick="' + esc(a.id) + '" aria-pressed="' + on + '" data-of-kind="' + esc(a.kind) + '" data-of-by="' + esc(a.by || '') + '" data-of-about="' + esc((a.about || []).join(' ')) + '">' +
        '<span class="dot ' + (late ? 'r' : a.status === 'proposed' ? 'a' : a.status === 'waiting' ? 'w' : 'g') + '"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div>' +
        (late ? 'Late by ' + span(late) : a.due ? 'Due ' + fmtTime(a.due) : 'Proposed ' + fmtTime(a.proposed)) + '</div></span><span class="e"><span class="pill">' + esc(a.kind) + '</span></span></button>';
    }).join('') + '</div></section><ul class="acts">' + mine.map(function (a) { return actionItem(a, state, byId, now, opts.open, a.id !== pick); }).join('') + '</ul></div>' +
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
    }).join('') + '</div><input id="bar-text" data-bar-text="1" aria-label="Command" placeholder="' + esc(cur[2]) + '" autocomplete="off">' +
      '<kbd>Ctrl K</kbd><button type="button" class="btn p" data-bar-go="1"' + (busy ? ' disabled' : '') + '>Go</button></div>' +
      '<p class="hint">Find searches. Tell files facts. Do proposes an action, which waits in the Inbox for your yes.</p>' +
      '<div id="bar-out" aria-live="polite">' + barOut(cur[0], busy, result) + '</div>';
  }

  // ---- Today ----
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) { var d = new Date(t); return isNaN(d.getTime()) ? '' : pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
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
  function todaySituation(b, byId) {
    var ph = phase(b), wait = textOfAttr(b, 'waiting-on', byId), needs = textOfAttr(b, 'needs', byId), at = timeOf(b, 'started') || timeOf(b, 'starts');
    var sub = (wait ? 'Waiting on ' + wait + '. ' : '') + (needs ? 'Needs ' + needs + '. ' : '') + (at ? (ph === 'upcoming' ? 'Starts ' : 'Started ') + fmtTime(at) + '.' : '');
    return '<a class="row" href="#body/' + esc(b.id) + '"><span class="dot ' + (wait ? 'w' : 'a') + '"></span><span class="m"><b>' + esc(b.name || b.id) + '</b><div>' + (sub ? esc(sub) : 'Nothing missing.') + '</div></span>' +
      '<span class="e"><span class="pill' + (wait ? ' w' : ' a') + '">' + esc(wait ? 'Waiting' : ph) + '</span></span></a>';
  }
  function sameDay(t, now) {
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
  // today(state, actions, settings, now, bar): the first screen. A part with
  // nothing in it is left out, unless every part is empty
  function today(state, actions, settings, now, bar) {
    now = now || Date.now(); settings = settings || {}; actions = actions || []; bar = bar || {};
    var byId = index(state), d = new Date(now), hour = d.getHours(), nowIso = d.toISOString();
    var me = byId['person/me'] && byId['person/me'].name && byId['person/me'].name !== 'me' ? byId['person/me'].name : '';
    var waitingYes = actions.filter(function (a) { return needsYes(a, now); });
    var lateN = actions.filter(function (a) { return lateBy(a, now) > 0; }).length;
    var snoozedN = actions.filter(function (a) { return inFilter(a, 'snoozed', now); }).length;
    var sits = ((state && state.situations) || []).map(function (id) { return byId[id]; }).filter(Boolean);
    var tile = function (n, label, href) { return '<a class="tile" href="' + href + '"><span class="n">' + n + '</span><span class="lbl">' + label + '</span></a>'; };
    var weather = settings.weather_last || {}, gen = settings.generator_last || {};
    var out = '<div class="bar"><div><div class="kick">' + DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + clock(now) + '</div><h1 class="hello">' +
      (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + (me ? ', ' + esc(me) : '') + '</h1></div><span class="grow"></span><div class="chips">' +
      (weather.note && weatherSays(weather.note) === weather.note ? '<span class="pill">' + icon('cloud') + esc(weather.note) + '</span>' : '') +
      (gen.at && !isNaN(Date.parse(gen.at)) ? '<span class="pill">' + icon('spark') + 'Thought ' + esc(ago(now - Date.parse(gen.at))) + ' ago</span>' : '') + '</div></div>' +
      askBar(bar.mode || 'find', bar.busy, bar.result) +
      '<div class="g4">' + tile(waitingYes.length, 'Waiting for your yes', '#inbox') + tile(lateN, 'Late', '#inbox/late') + tile(sits.length, 'Open situations', '#world') + tile(snoozedN, 'Snoozed', '#inbox/snoozed') + '</div>';
    var left = '', right = '';
    left += lateCard(actions, byId, now);
    if (sits.length) {
      sits.sort(function (a, b) { var sa = timeOf(a, 'started') || timeOf(a, 'starts') || '9', sb = timeOf(b, 'started') || timeOf(b, 'starts') || '9'; return sa < sb ? -1 : sa > sb ? 1 : 0; });
      left += card('Situations', '<div class="rows">' + sits.slice(0, 6).map(function (b) { return todaySituation(b, byId); }).join('') + '</div>' +
        (sits.length > 6 ? '<p class="hint">and ' + (sits.length - 6) + ' more in World</p>' : ''), { icon: 'situation', right: '<a class="btn s q" href="#world">All situations</a>' });
    }
    if (waitingYes.length) {
      left += card('Waiting for your yes', '<div class="rows">' + waitingYes.slice(0, 3).map(function (a) {
        return '<div class="row"><span class="dot a"></span><span class="m"><b>' + namedText(a.title, byId) + '</b><div>' + esc(yesDoes(a, byId)) + '</div></span><span class="e">' + moveButtons(a) + '</span></div>';
      }).join('') + '</div>', { icon: 'inbox', right: '<a class="btn s q" href="#inbox">See all</a>' });
    }
    var brief = settings.brief_last || {};
    if (brief.text) {
      left += card('The latest brief', '<p>' + esc(String(brief.text).slice(0, 600)) + '</p><hr><div class="bar"><a class="btn s" href="#journal">Read it all</a>' +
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
        var at = timeOf(b, 'starts') || timeOf(b, 'started');
        return '<a class="row" href="#body/' + esc(b.id) + '"><span class="dot ' + (at < nowIso ? 'g' : 'a') + '"></span><span class="m"><b>' + esc(clock(at) + ' ' + (b.name || b.id)) + '</b></span></a>';
      }).join('') + '</div>', { icon: 'clock' });
    }
    if (weather.note || weather.alerts) {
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
    var recent = ((state && state.bodies) || []).filter(function (b) { return b.id !== 'person/me' && changedAt(b); })
      .sort(function (a, b) { var x = changedAt(a), y = changedAt(b); return x < y ? 1 : x > y ? -1 : 0; }).slice(0, 5);
    if (recent.length) {
      right += card('Recently changed', '<div class="rows">' + recent.map(function (b) {
        return '<a class="row" href="#body/' + esc(b.id) + '"><span class="mut">' + icon(ICONS[b.kind] ? b.kind : 'thing') + '</span><span class="m"><b>' + esc(b.name || b.id) + '</b><div>' + fmtTime(changedAt(b)) + '</div></span></a>';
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
  function shDate(t) { return fmtTime(t).slice(0, 16); }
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
  function shNeeds(m) {
    var state = m.state, rows = [];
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
  function ownChanges(m, s, extra) {
    var id = s.id, mem = {}; shMembers(m.state, id).forEach(function (b) { mem[b.id] = true; });
    if (!extra.found) return extra.foundError ? '<p class="bad">The ship could not search the changes: ' + esc(extra.foundError) + '</p>' : '<div data-poll="0">' + waitLine('Reading the changes', extra.seconds || 0) + '</div>';
    var rows = (extra.found.rows || []).filter(function (r) { return mem[r.subject]; });
    var ships = {}; rows.forEach(function (r) { if (String(r.by || '').charAt(0) === '~') ships[r.by] = true; });
    var who = extra.who || '';
    var chip = function (v, label) { return '<button type="button" class="chip" data-sh-who="' + esc(v) + '" aria-pressed="' + (who === v) + '">' + esc(label) + '</button>'; };
    var shown = rows.filter(function (r) { return !who ? true : who === 'you' ? String(r.by || '').charAt(0) !== '~' : r.by === who; });
    var out = '<div class="chips">' + chip('', 'Everyone') + Object.keys(ships).sort().map(function (s2) { return chip(s2, nameOfShip(s2, m.state)); }).join('') + chip('you', 'You') + '</div>';
    out += card('The last two weeks', shown.length ? shRows(shown.slice(0, 100).map(function (r) {
      var theirs = String(r.by || '').charAt(0) === '~', plainV = typeof r.value === 'string' || typeof r.value === 'number';
      return shRow(theirs ? 'swap' : 'person', esc(r.attr) + ': ' + fmtValue(r.value) + ' <span class="muted">on ' + esc(r.name || r.subject) + '</span>',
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
    var list = shTasks(m, s.id), line = function (a) { return shRow(a.status === 'proposed' ? 'w' : 'n', namedText(a.title, index(m.state)), esc(a.status) + forWhom(a, m.state)); };
    var mine = list.filter(function (a) { return a.payload && a.payload.twin; });
    var theirs = list.filter(function (a) { var w = a.payload && a.payload.assignee && a.payload.assignee.ref; return w && w !== 'person/me' && !(a.payload && a.payload.twin); });
    var rest = list.filter(function (a) { return mine.indexOf(a) < 0 && theirs.indexOf(a) < 0; });
    if (!list.length) return card('Tasks', '<p class="sec">No open task is about anything in ' + esc(s.name || s.id) + '.</p>') + shGive(m, s);
    return '<div class="g2">' + card('For you, from other ships', mine.length ? shRows(mine.map(line)) : '<p class="sec">None.</p>') +
      card('For others, from you', theirs.length ? shRows(theirs.map(line)) : '<p class="sec">None.</p>') + '</div>' + (rest.length ? card('Open here', shRows(rest.map(line))) : '') + shGive(m, s);
  }
  function ownManage(m, s) {
    var id = s.id, ppl = shPeople(m, id);
    var out = '<div class="g2">' + card('About it', shRows([shRow('sphere', esc(s.name || id), s.attrs && s.attrs.summary && s.attrs.summary.value ? esc(String(s.attrs.summary.value)) : 'No note about what it is for.', id === 'sphere/home' ? '' : shBtn('Rename', 's', 'data-sh-rename="1" data-sphere="' + esc(id) + '"'))])) +
      card('What reaches your phone', '<p>A task given to you and a drive that is now yours always arrive as a proposal. Whether every other change is pushed is one setting for every ship.</p><p><a href="#sharing/pushes">Change it</a></p>') + '</div>';
    out += card('End it', shRows([
      shRow('x', 'Stop sharing with everyone', 'They stop reading at once and keep what they already have. What each of you holds stays.',
        ppl.length ? shBtn('Stop all sharing', 's d', 'data-sh-stop-all="' + esc(id) + '"') : shBtn('Stop all sharing', 's d', 'disabled')),
      id === 'sphere/home' ? '' : shRow('x', 'Delete the sphere', 'Ends every share of it and tells their ships. They keep what they already have. There is no undo.', shBtn('Delete', 's d', 'data-sh-del="' + esc(id) + '"'))].filter(Boolean)));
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
      return shRow('lock', esc(r.attr || '') + ': ' + fmtValue(r.value), 'On ' + bodyLink(r.subject, state),
        shBtn('Share it', 's q', 'data-private="' + esc(r.id) + '" data-keep="0"'));
    }));
  }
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
        result.notified ? shRow('g', 'Arrived on their ship', 'It waits there for ' + esc(who) + '.') : shRow('w', 'Their ship did not answer', 'It is offered again when their ship is back. An older orrery never answers.'),
        shRow('n', 'Waiting for them to accept', 'You see what they did on the sphere\'s page. A read-only ship may not say.')]) +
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
    if (tab === 'ships') return '<div class="sh">' + shTop('Co-owner ships') + ownersCard(data.owners, data.state) + '</div>';
    if (tab === 'keys') return '<div class="sh">' + keys(data.clients || [], data.schema || {}, data.minted || null, data.owners) + '</div>';
    if (tab === 'pushes') return pushesTab(data.policy);
    if (tab === 'private') return privateTab(data.state, data.priv);
    return sphereList(data.state, data.shares, data.now);
  }

  Object.assign(render, { accessWords: accessWords, offerWords: offerWords, whyThere: whyThere, sphereList: sphereList, peopleTable: peopleTable, spherePage: spherePage, acceptStep: acceptStep, shTheirsLine: shTheirsLine, shOthersLine: shOthersLine, privateList: privateList, shTargets: shTargets, shMovePlan: shMovePlan, shAddRows: shAddRows, shSortStep: shSortStep, shFindRows: shFindRows });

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

  function worldHead(asOf) {
    return '<div class="bar"><h1>World</h1><span class="grow"></span>' +
      (asOf ? '' : wcBtn('Record a fact', 'data-new-fact="1"') + wcBtn('New', 'data-new-body="1"', 'p')) + '</div>';
  }
  // the ship lists every body at any time, so one with no facts by then was not known yet
  function knownThen(st) {
    return Object.assign({}, st, { bodies: ((st && st.bodies) || []).filter(function (b) { return Object.keys(b.attrs || {}).some(function (k) { return attrRows(b, k).length; }); }) });
  }
  // look back: a date and time and a button, since each position costs the ship a full read
  function asOfBar(asOf) {
    return '<section class="card asof"><div class="bar"><b class="sm">As of</b>' +
      '<input class="i" type="datetime-local" data-asof="1" aria-label="Show the world as of" value="' + esc(asOf || '') + '">' +
      wcBtn('Look back', 'data-asof-go="1"', 's') + (asOf ? wcBtn('Back to now', 'data-asof-now="1"', 's') : '') + '</div>' +
      (asOf ? '<p class="hint">Showing the world as of ' + esc(asOf.replace('T', ' ')) + '. Things with no facts by then are left out. Nothing can be changed while you look back.</p>' : '') + '</section>';
  }

  // open one that was closed again, or say how one ended
  function endBtns(b, out) {
    var p = phase(b);
    return (p === 'closed' || p === 'cancelled' ? wcBtn('Reopen', 'data-reopen="' + esc(b.id) + '"', 's') : '') +
      (out ? '' : wcBtn('Say how it ended', 'data-outcome="' + esc(b.id) + '" data-name="' + esc(b.name || b.id) + '"', 's'));
  }
  function worldSituations(st, iso, looking) {
    var byId = index(st), mine = [], theirs = [], coming = [], over = [], month = new Date(Date.parse(iso) - 30 * 86400000).toISOString();
    (st.bodies || []).forEach(function (b) {
      if (b.kind !== 'situation') return;
      var ph = phase(b, iso);
      if (PAST[ph]) { var end = timeOf(b, 'ended') || timeOf(b, 'ends') || ''; if (!end || end >= month) over.push([b, end]); return; }
      if (rowsAt(b, 'waiting-on').length) theirs.push(b); else if (ph === 'upcoming') coming.push(b); else mine.push(b);
    });
    var startOf = function (b) { return timeOf(b, 'started') || timeOf(b, 'starts'); };
    var byTime = function (a, b) { var x = startOf(a), y = startOf(b); if (x !== y) return !x ? 1 : !y ? -1 : x < y ? -1 : 1; return String(a.name || a.id).localeCompare(String(b.name || b.id)); };
    var texts = function (b, attr) { return rowsAt(b, attr).map(function (r) { return plain(r.value, byId); }).filter(Boolean).join(', '); };
    function line(b, tone) {
      var needs = texts(b, 'needs'), wait = texts(b, 'waiting-on'), start = startOf(b), ph = phase(b, iso);
      var sub = [needs ? 'Needs ' + esc(clip(needs, 80)) : '', wait ? 'Waiting on ' + esc(clip(wait, 60)) : '', start ? fmtTime(start) : ''].filter(Boolean).join('. ');
      return wcRow(tone, esc(b.name || b.id), sub, wcPill(ph), '#body/' + b.id);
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
    return wcRow(bad ? 'r' : w.done ? '' : 'g', esc(title), esc(clip(sub, 220)), wcPill(kind) + (w.done ? wcPill('done') : '') + wcBtn('Stop', 'data-watch-drop="' + esc(w.id) + '"', 's d'), '');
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
    items.filter(function (i) { return i.t === 'pt'; }).forEach(function (i) {
      var q = xy(i.c), nm = esc(clip(i.p.name || '', 28));
      out += '<g>' + (i.p.kind === 'situation'
        ? '<path class="mk-sit" d="M' + q[0] + ' ' + (q[1] - 9) + 'l9 9-9 9-9-9z"/>'
        : '<circle class="mk-place" cx="' + q[0] + '" cy="' + q[1] + '" r="6"/>') + '<text x="' + (q[0] + 13) + '" y="' + (q[1] + 4) + '">' + nm + '</text></g>';
    });
    return out + '</svg></div>';
  }
  function worldMap(geo, st, kind) {
    var fs = geo && Array.isArray(geo.features) ? geo.features : [];
    var keep = kind && kind !== 'all' ? { type: 'FeatureCollection', features: fs.filter(function (f) { return f && f.properties && f.properties.kind === kind; }) } : geo;
    var chips = [['all', 'Everything'], ['situation', 'Situations'], ['place', 'Places'], ['area', 'Areas']].map(function (c) {
      return '<button type="button" class="chip" data-map-kind="' + c[0] + '" aria-pressed="' + ((kind || 'all') === c[0]) + '">' + c[1] + '</button>';
    }).join('');
    var shown = (keep && keep.features) || [], on = Object.create(null);
    fs.forEach(function (f) { if (f && f.properties && f.properties.orrery) on[f.properties.orrery] = true; });
    var list = shown.filter(function (f) { return f && f.geometry && f.geometry.type === 'Point'; }).map(function (f) {
      var p = f.properties || {};
      return wcRow(p.kind === 'situation' ? 'i:situation' : 'i:place', esc(p.name || p.orrery || ''), [esc(p.kind || ''), p.time ? fmtTime(p.time) : '', esc(p.note || '')].filter(Boolean).join(' \u00b7 '), '', p.orrery ? '#body/' + p.orrery : '');
    });
    var missing = ((st && st.bodies) || []).filter(function (b) { return (b.kind === 'place' || (b.kind === 'situation' && !PAST[phase(b)] && rowsAt(b, 'location').length)) && !on[b.id]; }).slice(0, 12);
    return '<div id="map-all" class="stack">' + card('Map', '<div class="map-body">' + mapSvg(keep) + '</div><p class="hint">Circles are places, diamonds are open situations, shapes are zones. Drawn here with no outside map tiles, so no map company learns where you look.</p>',
      { id: 'map-card', icon: 'place', right: '<span class="chips">' + chips + '</span>' }) +
      (list.length ? card('On the map', wcRows(list, ''), { icon: 'world' }) : '') +
      (missing.length ? card('Not on the map', wcRows(missing.map(function (b) { return wcRow('i:' + (b.kind === 'place' ? 'place' : 'situation'), esc(b.name || b.id), 'No point known yet.', '', '#body/' + b.id); }), ''), { icon: 'place' }) : '') + '</div>';
  }

  function worldGraph(st) {
    var n = (st.bodies || []).length;
    return '<section class="card"><div class="graph-bar"><input id="graph-find" placeholder="find a body by name" aria-label="find a body">' +
      Object.keys(KIND_COLORS).map(function (k) {
        return '<label class="box"><input type="checkbox" data-kind="' + k + '"' + (DEFAULT_HIDDEN[k] ? '' : ' checked') + '> <i class="dot" style="background:' + KIND_COLORS[k] + '"></i>' + esc(k) + '</label>';
      }).join('') + '<label class="box"><input type="checkbox" id="graph-past"> past situations</label>' +
      '<span class="muted">tap a body to centre on it; drag to move, pinch or wheel to zoom</span><span class="muted" id="graph-alone"></span></div>' +
      '<div class="graph"><canvas id="graph" aria-label="the bodies and their connections"></canvas><aside id="graph-pane" class="card">' + emptyPane() + '</aside></div>' +
      (n ? '' : '<p class="muted">Nothing observed yet.</p>') + '</section>';
  }
  function worldTidy(st, gone) {
    var t = tidyCard(st, true, gone);
    return (t === '<div id="tidy"></div>' ? card('Tidy', '<div id="tidy"></div><p class="muted">No likely duplicates and nothing without a connection.</p>', { icon: 'activity' }) : t) +
      card('The clean-up that runs twice a day', '<p class="sm sec">It turns repeated situations into activities, reads people out of titles, proposes merges, runs the merges you approved, moves future facts to the schedule and closes what is over. Settings keeps its limits.</p><div style="margin-top:8px">' + wcBtn('Run it now', 'data-reconcile="1"', 's') + '</div>', { icon: 'activity' });
  }
  function worldLook(st, acts, rec, verdicts, iso) {
    return card('Needs a look', '<div id="look">' + needsLook(st, acts, rec, verdicts, iso) + '</div><div id="radar-slot"></div>', { icon: 'eye' }) +
      card('The parts', '<div id="parts">' + partsCard(rec, verdicts) + '</div>', { icon: 'job' });
  }
  function worldTab(tab, data, now) {
    data = data || {};
    var st = data.state || { bodies: [], actions: [] }, iso = wcIso(now);
    tab = tab && WVIEW[tab] ? tab : 'everything';
    var out = '<div class="wc">' + worldHead(data.asOf) + (WASOF[tab] ? asOfBar(data.asOf) : '');
    if (tab === 'situations') out += worldSituations(st, iso, !!data.asOf);
    else if (tab === 'everything') out += card('Search', searchCard(null, ''), { icon: 'search' }) + card('What the ship knows', exploreTable(st, exploreFilter, iso), { icon: 'world' });
    else if (tab === 'watches') out += worldWatches(data.watches, st);
    else if (tab === 'map') out += worldMap(data.map, st, data.mapKind);
    else if (tab === 'graph') out += worldGraph(st);
    else if (tab === 'facts') out += card('Facts, where they came from', factsCard(st, data.facts, factsFilter), { icon: 'note' });
    else if (tab === 'look') { var ex = data.ex || {}; out += worldLook(st, data.acts || [], Object.assign({}, ex.records || {}, { trail: ex.trail || {} }), ex.verdicts || {}, iso); }
    else out += worldTidy(st, data.gone);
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
    var needs = say('needs'), wait = say('waiting-on'), start = timeOf(v, 'started') || timeOf(v, 'starts'), end = timeOf(v, 'ended') || timeOf(v, 'ends'), note = say('summary');
    var cell3 = function (k, h) { return '<div><div class="mut xs">' + k + '</div><b>' + h + '</b></div>'; };
    return card('Where it stands', '<div class="g3">' + cell3('Needs', needs ? esc(clip(needs, 120)) : 'Nothing') + cell3('Whose move', !thingOpen(v) ? 'No one. It is over' : wait ? 'Waiting on ' + esc(clip(wait, 80)) : 'Yours') +
      cell3('When', start || end ? (start ? fmtTime(start) : '') + (end ? ' to ' + fmtTime(end) : '') : 'No time set') + '</div>' + (note ? '<p class="sec" style="margin-top:12px">' + esc(clip(note, 400)) + '</p>' : ''), { icon: 'situation' });
  }
  function thingActions(v, st) {
    if (!v.actions || !v.actions.length) return '';
    var named = index(st);
    return card('Open actions', wcRows(v.actions.map(function (a) { return wcRow(a.status === 'proposed' ? 'w' : 'a', namedText(a.title, named), esc(a.kind || ''), badge(a.status || ''), '#inbox'); }), ''), { icon: 'inbox' });
  }
  function thingFacts(v, st) {
    var attrs = Object.keys(v.attrs || {}).sort(), named = index(st), out;
    if (!attrs.length) out = '<p class="muted">No current facts.</p>';
    else {
      out = '<div class="scroll">' + thead(['attribute', 'value', 'since', 'by', 'source']);
      attrs.forEach(function (a) {
        attrRows(v, a).forEach(function (r) {
          out += '<tr>' + cell('attribute', esc(a)) + cell('value', namedValue(r.value, named) + notTrue(v.id, a, r.value)) + cell('since', fmtTime(r.at)) + cell('by', byWho(r.by, st)) + cell('source', source(r.source)) + '</tr>';
        });
      });
      out += '</tbody></table></div>';
    }
    return card('What is known now', out, { id: 'thing-facts', icon: 'note', right: wcBtn('Record a fact', 'data-new-fact="1" data-about="' + esc(v.id) + '"', 's') });
  }
  function thingTimeline(v, st) {
    var named = index(st), out;
    if (!v.observations || !v.observations.length) out = '<p class="muted">Nothing recorded yet.</p>';
    else {
      out = '<div class="scroll">' + thead(['at', 'attribute', 'value', 'status', 'by', 'source', '']);
      v.observations.forEach(function (o) {
        out += '<tr class="' + esc(o.status) + '">' + cell('at', fmtTime(o.at)) + cell('attribute', esc(o.attr)) + cell('value', namedValue(o.value, named)) +
          cell('status', badge(o.status) + (o.note ? ' <span class="muted">' + esc(o.note) + '</span>' : '')) + cell('by', esc(o.by || '')) + cell('source', source(o.source)) +
          cell('', o.status === 'live' ? '<button class="btn s d" data-retract="' + esc(o.id) + '">Take it back</button>' : '') + '</tr>';
      });
      out += '</tbody></table></div>';
    }
    return card('Timeline', out, { icon: 'clock' });
  }
  function thingWho(v, st) {
    var named = index(st), seen = Object.create(null), rows = [];
    (v.involved || []).forEach(function (id) { if (!seen[id]) { seen[id] = 1; rows.push(wcRow('i:' + (named[id] ? named[id].kind : 'situation'), esc(wcName(st, id)), 'Involved in', '', '#body/' + id)); } });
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
  function thingMore(v, st) {
    var same = ((st && st.bodies) || []).filter(function (b) { return b.kind === v.kind && b.id !== v.id; }).slice(0, 500);
    var als = (v.aliases || []).map(function (a) { return '<span class="alias">' + esc(a) + '<button type="button" class="small" data-unalias="' + esc(a) + '" data-id="' + esc(v.id) + '" aria-label="remove the alias ' + esc(a) + '">&times;</button></span>'; }).join(' ');
    return card('More', '<p class="sm">' + (als ? 'Also known as ' + als : 'No other names.') + '</p>' +
      (same.length ? '<div class="bar" style="margin-top:8px"><select class="i" data-merge-into="1" aria-label="Fold this into"><option value="">Fold this into\u2026</option>' + same.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc((b.name || b.id) + ' (' + b.id + ')') + '</option>'; }).join('') + '</select>' +
        wcBtn('Merge', 'data-merge-this="' + esc(v.id) + '"', 's') + '</div><p class="hint">Moves its facts and links, then removes this one. There is no undo.</p>' : '') +
      '<div class="bar" style="margin-top:8px"><a class="btn s" href="' + API + '/body/' + esc(seg(v.id)) + '" download="' + esc(String(v.id).replace(/\//g, '-')) + '.json">Download</a>' +
      wcBtn('Delete', 'data-delete-body="' + esc(v.id) + '" data-name="' + esc(v.name || v.id) + '"', 's d') + '</div>');
  }
  function thingPage(tab, v, st, extra) {
    st = st || {}; extra = extra || {};
    var all = THING_SECTIONS.indexOf(tab) < 0, id = esc(v.id);
    var prep = thingOpen(v) ? '<div id="body-prep" data-id="' + id + '"></div>' : card('Prep', '<p class="muted">Prep is made for an open situation.</p>', { icon: 'spark' });
    var sharing = '<div class="card" id="body-sharing" data-id="' + id + '"><h2>Sharing</h2><p class="muted">Loading who this is shared with.</p></div>';
    if (!all) return '<div class="wc">' + ({ facts: thingFacts(v, st), timeline: thingTimeline(v, st), prep: prep, pages: thingPages(v), notes: thingNotes(v), sharing: sharing }[tab]) + '</div>';
    var ph = v.kind === 'situation' ? phase(v) : '';
    var head = '<div class="bar"><a class="btn q" href="#world" aria-label="Back to World">' + icon('back') + '</a><div><div class="kick">' + esc(v.kind) + (v.ship ? ', ' + esc(v.ship) : '') + '</div><h1>' + esc(v.name || v.id) + '</h1></div>' +
      (ph ? wcPill(ph, ph === 'under way' ? 'a' : '') : '') + '<span class="grow"></span>' + (ph ? endBtns(v, attrRows(v, 'outcome').length) : '') + '<span class="muted mono xs">' + id + '</span></div>';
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
  NEEDS.jday = function () { return ['/settings', '/briefs']; };
  NEEDS.jweek = function () { return ['/settings', '/reviews']; };
  NEEDS.jbody = function () { return ['/health', '/work']; };
  NEEDS.jagents = function () { return ['/world']; };
  // an old name for the screen still opens Journal's first tab
  NEEDS.journal = function () { return ['/settings', '/briefs']; };

  var READERS_LINK = '<a href="#settings/readers">Settings</a>', DAY_LINK = '<a href="#settings/day">Settings</a>';
  function cjHead(title, right) { return '<div class="bar"><h1>' + esc(title) + '</h1><span class="grow"></span>' + (right || '') + '</div>'; }
  function cjDay(s) { return String(s || '').slice(0, 10); }

  function captureDumpForm(st) {
    var sits = ((st && st.bodies) || []).filter(function (b) { return b.kind === 'situation' || b.kind === 'activity'; })
      .sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    return card('Hand orrery some text', '<div class="form" id="dump-form"><p class="hint">Raw text, up to 256 KB. It is sent to the right situation, a new one is made if needed, and you are asked below when it is not sure.</p>' +
      '<textarea class="i" id="dump-text" name="text" rows="10" placeholder="Paste a transcript, a chat log, notes or an email, or drop a .txt, .md or .vtt file"></textarea>' +
      '<div class="f2">' + wcField('What it is', wcSelect('kind', [['transcript', 'Meeting transcript'], ['chat-log', 'Chat log'], ['notes', 'Notes'], ['email', 'Email thread']], 'transcript')) + wcField('Title', wcInput('title', 'text', '', 'optional')) + '</div>' +
      wcField('Put it under', wcSelect('target', [['', 'Work it out for me']].concat(sits.map(function (b) { return [b.id, (b.name || b.id) + ' (' + b.id + ')']; })), '')) +
      '<div class="bar">' + wcBtn('Read it', 'data-dump-send="1"', 'p') + '<input type="file" data-dump-file="1" accept=".txt,.md,.vtt,.srt,.log,text/plain" aria-label="load text file"><span class="hint">Usually 20 to 60 seconds. You can leave this page.</span></div></div>', { icon: 'capture' });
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
    var chips = '<div class="chips"><button type="button" class="chip" data-read-reader="" aria-pressed="' + !d.reader + '">All readers</button>' + readers.map(function (r) {
      return '<button type="button" class="chip" data-read-reader="' + r + '" aria-pressed="' + (d.reader === r) + '">' + READER_NAME[r] + '</button>';
    }).join('') + '</div>';
    var dayPick = '<select class="i" data-read-day="1" aria-label="Day">' + days.map(function (k) { return '<option value="' + esc(k) + '"' + (k === day ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>';
    var body = !days.length ? '<div class="empty">' + icon('capture') + '<p>Nothing was read in the days the ship keeps. When a reader runs, what it made of each message is listed here.</p></div>'
      : '<div class="bar">' + chips + '<span class="grow"></span><div style="width:160px">' + dayPick + '</div></div>' +
        '<div class="g4" style="margin:12px 0">' + tile(n, 'Seen') + tile(facts, 'Gave facts') + tile(empty, 'Nothing in them') + tile(notRead, 'Not read') + '</div>' +
        card('What each message came to', items.length ? '<div class="scroll">' + thead(['When', 'Reader', 'Conversation', 'Came to', 'Why']) + items.map(function (x) {
          var it = x.it;
          return '<tr>' + cell('When', fmtTime(it.at)) + cell('Reader', esc(READER_NAME[x.r])) + cell('Conversation', esc(clip(it.chat || '', 60))) + cell('Came to', outcomePill(it.outcome)) +
            cell('Why', esc(clip(lines(it.notes).join(' \u00b7 ') || (typeof it.facts === 'number' && it.facts ? it.facts + ' facts' : ''), 160))) + '</tr>';
        }).join('') + '</tbody></table></div>' : '<p class="muted">The ship keeps the items of the last two days only. This day is counted above.</p>');
    var parts = Object.keys(READER_NAME).map(function (r) {
      var l = rec[READER_REC[r]] || {}, at = l.at || l.pass_at, down = l.down && l.down.at ? l.down : null;
      var sub = (at ? 'Last pass ' + fmtTime(at) : 'No pass recorded') + (down ? '. The model could not be read at ' + fmtTime(down.at) + (down.notes && down.notes.length ? ': ' + esc(clip(down.notes.join('; '), 200)) : '') : '');
      return wcRow(down ? 'r' : at ? 'g' : '', esc(READER_NAME[r]), sub, wcBtn('Read now', 'data-wake-reader="' + r + '"', 's'));
    });
    return body + card('The readers', wcRows(parts, '') + '<p class="hint">Each reader\'s switch, model and limits are on ' + READERS_LINK + '.</p>', { icon: 'inbox' }) +
      card('Would a chat pass find anything?', '<p class="sm sec">Counts what changed in the last day without reading any of it.</p><div style="margin-top:8px">' + wcBtn('Peek without reading', 'data-chat-peek="1"', 's') + '</div><div id="peek-out"></div>', { icon: 'search' });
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
    var warn = s.enabled === false ? '<p class="bad">Browsing is off. Turn it on in ' + READERS_LINK + '.</p>' : s.enabled && !s.model ? '<p class="bad">No ZDR model yet: pages wait on the ship, read by no model. Set one in ' + READERS_LINK + '.</p>' : '';
    var research = (r.research || []).map(function (x) {
      var safe = /^https?:\/\//i.test(x.url || '');
      return wcRow('i:note', safe ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(clip(x.url, 70)) + '</a>' : esc(clip(x.url || '', 70)),
        '<a href="#body/' + esc(x.id) + '">' + esc(x.name || x.id) + '</a>, ' + fmtTime(x.at),
        '<button type="button" class="btn s q" data-browsing-unrelate="1" data-url="' + esc(x.url) + '" data-body="' + esc(x.id) + '">Not about this</button>' +
        '<button type="button" class="btn s" data-browsing-place="1" data-url="' + esc(x.url) + '" data-body="' + esc(x.id) + '">Make it the place</button>');
    });
    var forms = (r.forms || []).map(function (f) {
      return wcRow('w', esc(f.title), 'Left half done.', wcBtn('Make it a task', 'data-form-task="' + esc(f.id) + '"', 's p') + wcBtn('Drop', 'data-form-drop="' + esc(f.id) + '"', 's'));
    });
    var topics = ((r.interests && r.interests.topics) || []).map(function (t) { return t.topic; }).filter(Boolean);
    var passLine = last.pass_at ? '<p class="sm sec">' + fmtTime(last.pass_at) + '. ' + (last.unread || 0) + ' new pages, ' + (last.tied || 0) + ' tied to something, ' + (last.sent || 0) + ' read by the model, ' + (last.filed || 0) + ' facts filed' + (last.trimmed ? ', ' + last.trimmed + ' old texts trimmed' : '') + '.</p>' +
      lines(last.notes).map(function (n) { return '<p class="muted">' + esc(n) + '</p>'; }).join('') : '<p class="muted">No pass yet.</p>';
    return warn + '<div class="cols"><div class="col">' +
      card('Pages tied to your plans', wcRows(research, 'No pages are filed under a plan in the last two weeks.'), { icon: 'note', right: wcBtn('File a page', 'data-file-page="1"', 's') }) +
      card('Forms you left half done', wcRows(forms, 'None.'), { icon: 'inbox' }) + '</div><div class="col">' +
      card('What you have been into', topics.length ? '<div class="chips">' + topics.map(function (t) { return wcPill(t); }).join('') + '</div><p class="hint" style="margin-top:8px">Named once a week from titles and sites, never page text.</p>' : '<p class="muted">Nothing named yet.</p>', { icon: 'eye' }) +
      card('Last pass', '<p class="sm">' + (typeof s.inbox === 'number' ? s.inbox + ' pages waiting' + (s.days ? ', ' + s.days + ' days kept' : '') + '.' : '') + '</p>' + passLine +
        '<div class="bar" style="margin-top:8px">' + wcBtn('Run now', 'data-browsing-wake="1"', 's') + '<a class="btn s q" href="#settings/readers">What it never reads</a></div>', { icon: 'job' }) + '</div></div>';
  }

  var FOLLOW_STATE = { following: ['Following', 'g'], queued: ['Queued', 'w'], failed: ['Could not be read', 'r'], resolved: ['Resolved', ''] };
  function capturePages(d) {
    var list = Array.isArray(d.follows) ? d.follows : [], byId = index(d.state || {});
    var table = '<div class="scroll">' + thead(['Page', 'Situation', 'State', 'Note', 'Last read']) + list.map(function (f) {
      var st = FOLLOW_STATE[f.status] || [String(f.status || ''), ''], sit = f.situation ? '<a href="#body/' + esc(f.situation) + '">' + esc((byId[f.situation] && byId[f.situation].name) || f.situation) + '</a>' : '';
      return '<tr>' + cell('Page', '<b>' + esc(f.path || f.name || '') + '</b>' + (f.title ? '<div class="muted">' + esc(f.title) + '</div>' : '')) + cell('Situation', sit) + cell('State', wcPill(st[0], st[1])) +
        cell('Note', esc(clip(f.note || '', 200))) + cell('Last read', f.read_at ? fmtTime(f.read_at) : '') + '</tr>';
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
  function briefLines(b) { return lines(b.notes).concat(b.said ? [b.said] : []); }
  function eveningCard(e) {
    e = e || {};
    if (e.day && !e.line) return card('Evening review', '<p class="sm">Nothing was due for ' + esc(e.day) + ', so nothing was sent.</p>', { icon: 'moon' });
    return card('Evening review', e.day ? '<p class="sm">' + esc(String(e.line).replace(/\.$/, '')) + '.</p><p class="hint">Sent for ' + esc(e.day) + '. The review itself is done on your phone.</p>' : '<p class="muted">No evening review has gone out yet.</p>', { icon: 'moon' });
  }
  function weatherCard(w) {
    w = w || {};
    var ps = (Array.isArray(w.periods) ? w.periods : []).slice(0, 6), as = Array.isArray(w.alerts) ? w.alerts : [];
    if (!ps.length && !as.length) return card('Weather', '<p class="muted">' + esc(weatherSays(w.note) || 'No forecast yet.') + '</p>', { icon: 'cloud' });
    return card('Weather', (ps.length ? '<div class="g3" style="text-align:center">' + ps.slice(0, 3).map(function (p) {
      return '<div><div class="mut xs">' + fmtTime(p.start).slice(5, 16) + '</div><b class="mono">' + esc(String(p.temp)) + '\u00b0</b><div class="xs sec">' + esc(String(p.rain || 0)) + '% rain</div><div class="xs sec">' + esc(clip(p.short || '', 40)) + '</div></div>';
    }).join('') + '</div>' : '') + as.map(function (a) { return '<p class="sm">' + wcPill('Alert', 'w') + ' ' + esc(clip(a.headline || a.event || '', 200)) + '</p>'; }).join(''), { icon: 'cloud' });
  }
  function journalDay(d) {
    var b = d.picked || d.brief_last, latest = !d.picked, days = ((d.briefs && d.briefs.days) || []).filter(function (x) { return !b || x !== b.day; }).slice(0, 14);
    var main = !b || !b.day
      ? card('Brief', '<div class="empty">' + icon('journal') + '<p>No brief yet. Turn it on under Your day in ' + DAY_LINK + ', or make one now.</p>' + wcBtn('Make one now', 'data-brief-wake="1"', 'p') + '</div>', { icon: 'journal' })
      : card('Brief for ' + b.day, '<div class="brief-text">' + esc(b.text || '') + '</div>' + (latest && b.map ? '<p><img class="brief-map" alt="Today\'s stops on a map" src="' + API + '/brief/map?at=' + encodeURIComponent(b.at || '') + '"></p>' : '') +
        briefLines(b).map(function (n) { return '<p class="muted">' + esc(n) + '</p>'; }).join('') + '<p class="hint">Made ' + fmtTime(b.at) + (b.tags ? '. ' + Object.keys(b.tags).length + ' actions tagged' : '') + '.</p>',
        { icon: 'journal', right: latest ? wcBtn('Make again', 'data-brief-wake="1"', 's') : wcBtn('Back to the latest', 'data-journal-day=""', 's') });
    var sent = (d.nudge && d.nudge.sent) || [];
    return '<div class="cols"><div class="col">' + main + '</div><div class="col">' +
      card('Earlier days', wcRows(days.map(function (x) { return '<button type="button" class="row" data-journal-day="' + esc(x) + '"><span class="dot"></span><span class="m"><b>' + esc(x) + '</b></span></button>'; }), 'No earlier briefs are kept.'), { icon: 'clock' }) +
      '<div id="evening-slot">' + card('Evening review', '<p class="muted">Looking\u2026</p>', { icon: 'moon' }) + '</div>' +
      card('Pushed to your phone' + (sent.length && d.nudge.day ? ' on ' + d.nudge.day : ''), wcRows(sent.map(function (n) { return wcRow('g', esc(n.title || ''), n.at ? fmtTime(n.at) : '', ''); }), 'Nothing pushed yet.'), { icon: 'spark' }) +
      '<div id="weather-slot"></div></div></div>';
  }
  function journalWeek(d) {
    var r = d.picked || d.review_last, latest = !d.picked, weeks = ((d.reviews && d.reviews.days) || []).filter(function (x) { return !r || x !== r.day; }).slice(0, 12);
    var main = !r || !r.day
      ? card('Week', '<div class="empty">' + icon('journal') + '<p>No review yet. It is written on Sunday when you turn it on under Your day in ' + DAY_LINK + '.</p>' + wcBtn('Make the review now', 'data-review-wake="1"', 'p') + '</div>', { icon: 'journal' })
      : card('Week to ' + r.day, '<div class="brief-text">' + esc(r.text || '') + '</div>' + (r.line ? '<p class="sec" style="margin-top:8px">' + esc(r.line) + '</p>' : '') + '<p class="hint">Made ' + fmtTime(r.at) + '.</p>',
        { icon: 'journal', right: latest ? wcBtn('Make now', 'data-review-wake="1"', 's') : wcBtn('Back to the latest', 'data-journal-week=""', 's') });
    return '<div class="cols">' + main + card('Earlier weeks', wcRows(weeks.map(function (x) { return '<button type="button" class="row" data-journal-week="' + esc(x) + '"><span class="dot"></span><span class="m"><b>To ' + esc(x) + '</b></span></button>'; }), 'No earlier reviews are kept.'), { icon: 'clock' }) + '</div>';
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
      return '<span class="bar-i" role="img" aria-label="' + esc(days[i] + ': ' + (typeof v === 'number' ? fmt(v) : 'nothing')) + '" title="' + esc(days[i] + ': ' + (typeof v === 'number' ? fmt(v) : 'nothing')) + '"><i style="height:' + (has ? Math.max(3, Math.round(100 * v / max)) : 0) + '%"></i></span>';
    }).join('') + '</div><div class="bar xs mut" style="justify-content:space-between;margin-top:4px"><span>' + esc(days[0] || '') + '</span><span>' + esc(days[days.length - 1] || '') + '</span></div>';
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
    var hm = function (mins) { var t = Math.round(mins), r = t % 60; return Math.floor(t / 60) + ' h ' + (r < 10 ? '0' : '') + r; };
    var chart = function (title, v, big, fmt) { return card(title, '<div class="big">' + (avg(v) === null ? 'None' : big(avg(v))) + '</div><p class="hint" style="margin-bottom:12px">Average a day, last ' + keys.length + ' days</p>' + bars(v, keys, fmt)); };
    var workouts = []; hs.forEach(function (x) { (x.workouts || []).forEach(function (w) { workouts.push({ day: x.day, w: w }); }); });
    var recent = keys.slice(-7).reverse();
    return '<div class="g2">' + chart('Steps', steps, function (a) { return Math.round(a).toLocaleString('en-US'); }, function (v) { return v.toLocaleString('en-US') + ' steps'; }) +
      chart('Sleep', sleep, function (a) { return hm(a * 60); }, function (v) { return hm(v * 60); }) + chart('At the desk', desk, function (a) { return hm(a); }, function (v) { return hm(v); }) +
      card('Workouts', wcRows(workouts.slice(-6).reverse().map(function (x) { var m = Math.round(spanHours([x.w]) * 60); return wcRow('g', esc(x.w.type || 'Workout') + (m ? ', ' + m + ' min' : ''), esc(x.day), ''); }), 'None kept.')) + '</div>' +
      card('As a table', '<div class="scroll">' + thead(['Day', 'Steps', 'Sleep', 'Desk']) + recent.map(function (k) {
        var s = steps[keys.indexOf(k)], sl = sleep[keys.indexOf(k)], dk = desk[keys.indexOf(k)];
        return '<tr>' + cell('Day', esc(k)) + cell('Steps', s === null ? '' : esc(s.toLocaleString('en-US'))) + cell('Sleep', sl === null ? '' : esc(hm(sl * 60))) + cell('Desk', dk === null ? '' : esc(hm(dk))) + '</tr>';
      }).join('') + '</tbody></table></div>') + '<p class="hint">Yours only. These days are never facts and never reach a share. Sixty days are kept.</p>';
  }
  function journalAgents(d) {
    var w = d.world || {};
    return card('The digest an agent reads when it starts', w.text ? '<pre>' + esc(w.text) + '</pre>' : '<p class="muted">No digest yet. It is written when something changes.</p>', { icon: 'code', right: w.text ? wcBtn('Copy', 'data-copy-digest="1"', 's') : '' });
  }
  function journalTab(tab, data, now) {
    data = data || {};
    tab = tab && JTAB[tab] ? tab : 'day';
    var date = tab === 'day' ? '<div style="width:165px"><input class="i" type="date" data-journal-date="1" aria-label="Show a day" value="' + esc(cjDay(data.picked && data.picked.day)) + '"></div>' : '';
    return '<div class="wc">' + cjHead('Journal', date) + (tab === 'day' ? journalDay(data) : tab === 'week' ? journalWeek(data) : tab === 'body' ? journalBody(data) : journalAgents(data)) + '</div>';
  }
  Object.assign(render, { captureTab: captureTab, journalTab: journalTab, peekWords: peekWords, eveningCard: eveningCard, weatherCard: weatherCard });

  // ---- area: settings ----
  SCREEN.settings = function () { return 'settings'; };
  TABS.settings = [['assistant', 'Assistant'], ['rules', 'Rules'], ['readers', 'Readers'], ['day', 'Your day'], ['around', 'Getting around'], ['jobs', 'Jobs'], ['backup', 'Backup'], ['advanced', 'Advanced']];
  NEEDS.settings = function () { return ['/settings']; };

  // small builders: a label or hint is page words, a value is ship text
  function setNum(v) { return v != null && v !== '' ? esc(String(v)) : ''; }
  function setField(label, input, hint) { return '<label class="f">' + label + input + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function setIn(name, val, o) {
    o = o || {};
    return '<input class="i" name="' + name + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.type === 'password' ? '' : ' value="' + setNum(val) + '"') +
      (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.num ? ' inputmode="numeric"' : '') + ' autocomplete="off">';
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
  function setArmillary(a) {
    if (!a || !a.offered) return '';
    var st = a.settings || {}, own = 0;
    var rows = Object.keys(ARM_NAMES).map(function (k) {
      var x = st[k] || {}, model = x.model ? '<code>' + esc(x.model) + '</code>' : 'nothing yet';
      if (k === 'generator' && (x.following === false || x.own_key)) {
        own++;
        return setRow('w', ARM_NAMES[k], (x.following === false ? 'Your own model' : 'Your vendor\'s model') + (x.model ? ' ' + model : '') + ', ' + (x.own_key ? 'your own address and key' : 'your vendor\'s address and key'),
          setBtn('Use your vendor\'s', 'data-follow-armillary="generator"', 's'));
      }
      if (x.following === false) {
        own++;
        return setRow('w', ARM_NAMES[k], 'Your own pick', setBtn('Use your vendor\'s', 'data-follow-armillary="' + esc(k) + '"', 's'));
      }
      return setRow(x.applied ? 'g' : '', ARM_NAMES[k], x.applied ? 'Your vendor\'s, ' + (k === 'search' ? 'search through your vendor' : model) : 'Your vendor\'s, once it offers one', '');
    }).join('');
    return card('Armillary', '<p class="hint">Your Armillary vendor runs your AI (revision ' + esc(a.rev || 0) + ', ' + esc(a.mode || '') + ' mode). Picking a model by hand makes it your own, and it stops following. The generator keeps your vendor\'s address and key until you give your own.</p>' +
      '<div class="rows">' + rows + '</div>' + (own ? '<div class="bar">' + setBtn('Use Armillary AI defaults for everything', 'data-follow-armillary=""', 's') + '</div>' : ''), { icon: 'spark' });
  }
  function setGenerator(g, last) {
    g = g || {}; last = last || {};
    var effort = g.reasoning && g.reasoning.enabled === false ? 'off' : (g.reasoning && g.reasoning.effort) || '';
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var home = g.home_zone === undefined ? '' : (g.home_zone
      ? '<p class="hint">Home time zone: ' + esc(g.home_zone) + '.</p>'
      : '<p class="bad">No home time zone is set, so every time is read and shown in UTC. An all-day event or a late evening can land on the wrong day. ' +
        (zone ? setBtn('Use ' + esc(zone), 'data-home-zone="' + esc(zone) + '"', 's') : 'Set one with PUT /api/generator {"timezone": "America/New_York"}.') + '</p>');
    var u = last.usage || {};
    var spend = '<div class="g3">' +
      '<div class="tile"><span class="n">' + (last.spend_month_micro != null ? '$' + (last.spend_month_micro / 1e6).toFixed(2) : '&ndash;') + '</span>This month</div>' +
      '<div class="tile"><span class="n">' + (last.calls_today != null ? esc(String(last.calls_today)) : '&ndash;') + '</span>Passes today' + (last.urgent_today ? ' (' + esc(String(last.urgent_today)) + ' urgent)' : '') + '</div>' +
      '<div class="tile"><span class="n">' + (u.cost != null ? '$' + Number(u.cost).toFixed(4) : '&ndash;') + '</span>Last pass</div></div>';
    var line = '';
    if (last.at) {
      line = '<p class="hint">Last pass ' + fmtTime(last.at) + ': ' + (last.skipped ? 'skipped' : (last.error ? 'failed: ' + esc(last.error) : (last.filed || 0) + ' filed, ' + (last.dropped || 0) + ' dropped' + (last.seconds != null ? ', ' + esc(String(last.seconds)) + ' s' : ''))) + '.</p>' + setNotes(last);
    }
    return card('Where the thinking runs', home + '<div id="generator" class="form">' +
      setTog('enabled', g.enabled, 'On', 'A pass runs when the state changes.') +
      '<div class="f2">' + setField('Address', setIn('url', g.url, { ph: 'https://openrouter.ai/api/v1' })) + setField('Model', setIn('model', g.model, { ph: 'moonshotai/kimi-k3' })) +
      setField('Key', setSecret('api_key', g.api_key_set, 'key')) + setField('Effort', setIn('effort', effort, { ph: 'high, medium, low, or off' })) +
      setField('Longest answer', setIn('max_tokens', g.max_tokens, { num: 1 }), 'Tokens') + setField('Most actions in a pass', setIn('max_actions', g.max_actions, { num: 1 })) + '</div>' +
      '<div class="kick">Limits and spend</div>' + spend +
      '<div class="g3">' + setField('Minutes between passes', setIn('cooldown_minutes', g.cooldown_minutes, { num: 1 })) + setField('Passes a day', setIn('max_daily', g.max_daily, { num: 1 })) +
      setField('Urgent passes', setIn('max_urgent', g.max_urgent, { num: 1 })) + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-generator="1"', 'p') + setBtn('Run a pass now', 'data-generate="1"', 's') + '<span class="hint">Nothing changes until you save.</span></div></div>' + line, { icon: 'spark' });
  }
  function setReins(r) {
    if (!r) return card('Reins (subscriptions)', '<p class="hint">Checking %reins on this ship&hellip;</p>', { id: 'reins-card', icon: 'code' });
    var cfg = r.config || {}, hosts = Array.isArray(r.hosts) ? r.hosts : [];
    var hostLine = !r.available ? 'Not installed on this ship.' : (!hosts.length ? 'Installed, no online hosts reported.' : hosts.map(function (h) {
      return h.ship + ' [' + (h.harness || 'unknown') + ']' + (Array.isArray(h.agents) && h.agents.length ? ' (' + h.agents.join(', ') + ')' : '');
    }).join('; '));
    var target = r.active_target ? ' Active target: <code>' + esc(r.active_target.host) + '</code> / <code>' + esc(r.active_target.agent) + '</code>.' : (r.note ? ' ' + esc(r.note) : '');
    return card('Reins (subscriptions)', '<p class="hint">Run the AI jobs on your own computer through its Claude or agent subscription, not on OpenRouter credits. ' + esc(hostLine) + target + '</p>' +
      '<div class="form">' + setTog('enabled', cfg.enabled, 'Use Reins for the AI jobs') + setTog('fallback_openrouter', cfg.fallback_openrouter !== false, 'Fall back to the address above when Reins is offline') +
      '<div class="f2">' + setField('Computer', setIn('host', cfg.host, { ph: 'auto from dispatch' })) + setField('Agent', setIn('agent', cfg.agent, { ph: 'auto (claude-code)' })) +
      setField('Model', setIn('model', cfg.model, { ph: 'default' })) + setField('Account', setIn('account', cfg.account, { ph: 'auto' })) + '</div>' +
      '<div class="bar">' + setBtn('Save', 'data-save-reins="1"', 'p') + setBtn('Test it', 'data-test-reins="1"', 's') + '<span id="reins-test-out" class="hint"></span></div></div>', { id: 'reins-card', icon: 'code' });
  }
  function setPrefs(schema, reasons) {
    schema = schema || {};
    var prefs = Array.isArray(schema.preferences) ? schema.preferences.filter(function (p) { return typeof p === 'string'; }) : [];
    var have = Object.create(null);
    prefs.forEach(function (p) { have[p.trim().toLowerCase()] = true; });
    var fresh = (reasons || []).filter(function (r) { return r && r.reason && !have[String(r.reason).trim().toLowerCase()]; });
    return card('How it writes and what you prefer', '<div class="form"><p class="hint">Every prompt reads these.</p>' +
      setField('Style', '<textarea class="i" id="pref-style" rows="3">' + esc(typeof schema.style === 'string' ? schema.style : '') + '</textarea>') +
      setField('Preferences, one a line', '<textarea class="i" id="pref-list" rows="5">' + esc(prefs.join('\n')) + '</textarea>') +
      '<div class="bar">' + setBtn('Save', 'data-save-prefs="1"', 'p') + '</div></div>' +
      (fresh.length ? '<hr><div class="kick">Reasons you gave for dismissing</div><p class="hint">A reason you give again and again is taste. Keep it as a preference and every prompt reads it.</p><div class="rows">' +
        fresh.map(function (r) { return setRow('', esc(r.reason), r.count > 1 ? esc(String(r.count)) + ' times' : 'Once', setBtn('Keep as a preference', 'data-prefer="' + esc(r.reason) + '"', 's')); }).join('') + '</div>' : ''), { id: 'prefs', icon: 'note' });
  }
  function setTally(tally) {
    if (!tally || !tally.length) return '';
    return card('How well it does', '<div class="scroll">' + thead(['Who proposed', 'Kind', 'Kept', 'Dismissed', 'Waiting', 'Failed', 'Kept of decided']) + tally.map(function (t) {
      var decided = (t.kept || 0) + (t.dismissed || 0);
      return '<tr>' + cell('Who proposed', esc(t.by)) + cell('Kind', esc(t.kind)) + cell('Kept', String(t.kept || 0)) +
        cell('Dismissed', (t.dismissed || 0) + (t.reasoned ? ' <span class="muted">(' + t.reasoned + ' with a reason)</span>' : '')) +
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
  function setPush(policy) {
    if (!policy || typeof policy !== 'object') return '';
    var now = ['all', 'none'].indexOf(policy.push) >= 0 ? policy.push : 'proposed';
    return card('What reaches your phone', '<div id="push-form" class="form"><div class="f2">' + setField('Push me about', '<select class="i" name="push">' +
      [['proposed', 'What needs an answer'], ['all', 'Everything new'], ['none', 'Nothing']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === now ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>') +
      setField('Keep old facts for', setIn('retention_days', policy.retention_days == null ? 365 : policy.retention_days, { num: 1 }), 'Days') + '</div>' +
      setField('Sensitive facts', setIn('sensitive', (Array.isArray(policy.sensitive) ? policy.sensitive : []).join(', ')), 'With commas. A key sees these only when you allow it.') +
      '<div class="bar">' + setBtn('Save', 'data-save-push="1"', 's p') + '</div></div>', { icon: 'inbox' });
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
  function setRules(policy) {
    var rules = (policy && Array.isArray(policy.rules)) ? policy.rules : [];
    var body = '<p class="hint">These approve or hold a proposed action by themselves. Merge and delete always wait for you.</p>', opts = { id: 'rules-card', icon: 'rule', right: setBtn('New rule', 'data-new-rule="1"', 's') };
    if (!rules.length) return card('Standing rules', body + '<div class="empty"><p>No standing rules yet. Make one here, or press Always allow on a proposal in the Inbox.</p></div>', opts);
    return card('Standing rules', body + '<div class="rows">' + rules.map(function (r) {
      var what = (r.kind ? kindWord(r.kind) : 'Anything') + [['about', 'about'], ['sphere', 'in'], ['to', 'to'], ['channel', 'on'], ['by', 'proposed by']].map(function (w) { return r[w[0]] ? ' ' + w[1] + ' ' + r[w[0]] : ''; }).join('');
      var end = r.until === 'when-closed' ? 'Until ' + esc(r.situation || 'it') + ' closes' : (r.until ? 'Until ' + fmtTime(r.until) : '');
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
      return setRow('', esc(t.name || id), n + ' step' + (n === 1 ? '' : 's'),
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
  function setStruck(cs) {
    if (!cs || !cs.length) return '';
    return card('What you struck as wrong', '<p class="hint">The writer refuses these, and every prompt is told of them.</p><div class="rows">' + cs.map(function (c) {
      return setRow('r', '<a href="#body/' + esc(c.subject) + '">' + esc(c.subject) + '</a> ' + esc(c.attr) + ' = ' + esc(c.value), (c.why ? esc(c.why) + ' ' : '') + fmtTime(c.at), setBtn('Take back', 'data-uncorrect="' + esc(c.id) + '"', 's'));
    }).join('') + '</div>', { icon: 'x' });
  }

  // ---- readers
  function setLimits(c) {
    return '<div class="g3">' + setField('Reads a day at most', setIn('max_daily_messages', c.max_daily_messages, { num: 1 })) + setField('Gate', setIn('gate', c.gate, { num: 1 }), 'Hundredths') +
      setField('Escalate', setIn('escalate', c.escalate, { num: 1 }), 'Hundredths') + '</div>';
  }
  function setReader(title, id, sub, on, form, buttons, tail, attrs) {
    return card(title, '<p class="hint">' + sub + '</p><div id="' + id + '" class="form"' + (attrs || '') + '>' + form + '<div class="bar">' + buttons + '</div></div>' + tail,
      { right: setPill(on ? 'On' : 'Off', on ? 'g' : ''), icon: 'inbox' });
  }
  function setDown(last, text) {
    return last.down && last.down.at ? '<p class="bad">' + text + '</p>' + (last.down.notes || []).map(function (n) { return '<p class="hint">' + esc(n) + '</p>'; }).join('') : '';
  }
  function setTelegram(t, last) {
    t = t || {}; last = last || {};
    var people = t.people ? JSON.stringify(t.people, null, 2) : '{}';
    var tail = '';
    if (last.at) tail += '<p class="hint">Last update ' + esc(String(last.update_id)) + ' at ' + fmtTime(last.at) + ' from ' + esc(last.from || '') + ' in ' + esc(last.chat || '') + ': ' + esc(last.outcome || '') + '. Read today: ' + (last.read_today || 0) + '.</p>' + setNotes(last);
    if (last.down && last.down.update_id) {
      tail += '<p class="bad">Update ' + esc(String(last.down.update_id)) + ' is waiting since ' + fmtTime(last.down.at) + '. The model could not be read. It tries again every five minutes. Fix the model or the key, then wake the reader.</p>' +
        (last.down.notes || []).map(function (n) { return '<p class="hint">' + esc(n) + '</p>'; }).join('') + '<p>' + setBtn('Wake the reader', 'data-wake="1"', 's') + '</p>';
    }
    return setReader('Telegram', 'telegram', 'Messages sent to your bot, read through its webhook.', t.enabled,
      setTog('enabled', t.enabled, 'On') +
      '<div class="f2">' + setField('Bot token', setSecret('token', t.token_set, 'token')) +
      setField('Webhook secret', setSecret('secret', t.secret_set, 'secret'), setBtn('Make one', 'data-make-secret="1"', 's q')) +
      setField('Public address of this ship', setIn('public_url', t.public_url, { ph: 'https://your.ship' })) + setField('Reader model', setIn('model', t.model)) + '</div>' +
      setField('Chats', setIn('chats', (t.chats || []).join(',')), 'Ids, with commas') +
      setField('People', '<textarea class="i" name="people" rows="3">' + esc(people) + '</textarea>', 'Telegram user id to body id, as JSON') + setLimits(t),
      setBtn('Save', 'data-save-telegram="1"', 's p') + setBtn('Register the webhook', 'data-webhook="1"', 's') + setBtn('What Telegram holds', 'data-webhook-info="1"', 's') + '<span id="webhook-info" class="hint"></span>', tail);
  }
  // the chat reader: the DMs and channels the ship holds are picked from a search box
  function setChat(c, last, dms, channels) {
    c = c || {}; last = last || {}; dms = dms || {}; channels = channels || {};
    chatLists = { dms: dms.items || [], channels: channels.items || [] };
    var people = c.people ? JSON.stringify(c.people, null, 2) : '{}';
    function pick(kind, what, title, list, held) {
      return '<div class="kick">' + title + '</div>' + (kind === 'dms' ? '<p class="hint">None picked means every DM.</p>' : '') + pickedList(kind, list) +
        (held.note ? '<p class="hint">' + esc(held.note) + '</p>'
          : setField('Add a ' + what, '<input class="i" name="' + kind + '-find" placeholder="Type a name or id to filter" autocomplete="off">') + '<ul class="matches" data-matches="' + kind + '"></ul>');
    }
    var tail = '';
    if (last.at) {
      tail += '<p class="hint">Last pass at ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' conversations changed' + (last.unpicked ? ' (' + last.unpicked + ' not picked)' : '') + ', ' + (last.changed || 0) + ' messages' + (last.own ? ' (' + last.own + ' of your own left unread)' : '') + '. Read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setNotes(last);
    }
    tail += setDown(last, 'The model could not be read at ' + fmtTime((last.down || {}).at) + '. The pass stopped there and tries again on the next tick. Fix the model or the key, then read now.');
    return setReader('Chat', 'chat', 'Tlon DMs and channels, read every few minutes.', c.enabled,
      setTog('enabled', c.enabled, 'On') + listsGone(c, last.lists_seen) + pick('dms', 'DM', 'DMs and group DMs', c.dms || [], dms) + pick('channels', 'channel', 'Channels', c.channels || [], channels) +
      setField('People', '<textarea class="i" name="people" rows="3">' + esc(people) + '</textarea>', 'Ship to body id, as JSON. A person body with a ship needs no row.') +
      setTog('read_own', c.read_own, 'Read what I write too') + setTog('send_dms', c.send_dms, 'Send approved chat messages as DMs', 'Needs the kernel\'s DM marc. Off, the client sends them.') +
      '<div class="f2">' + setField('Look every', setIn('poll_minutes', c.poll_minutes, { num: 1 }), 'Minutes') + setField('Look back at first', setIn('backfill_hours', c.backfill_hours, { num: 1 }), 'Hours') +
      setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-chat="1"', 's p') + setBtn('Read now', 'data-chat-wake="1"', 's'), tail,
      ' data-was-dms="' + esc((c.dms || []).join(',')) + '" data-was-channels="' + esc((c.channels || []).join(',')) + '"');
  }
  function setMail(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last pass at ' + fmtTime(last.at) + ', from ' + fmtTime(last.since) + ': ' + (last.conversations || 0) + ' threads, ' + (last.changed || 0) + ' messages. Read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + ', strangers ' + (last.strangers || 0) + ', held ' + (last.held || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setNotes(last);
    tail += setDown(last, 'The model could not be read at ' + fmtTime((last.down || {}).at) + '. The pass stopped there and tries again on the next tick.');
    return setReader('Mail', 'mail', 'The mail Auspex holds, read every few minutes.', c.enabled,
      setTog('enabled', c.enabled, 'On') + '<div class="f2">' + setField('Look every', setIn('poll_minutes', c.poll_minutes, { num: 1 }), 'Minutes') + setField('Look back at first', setIn('backfill_hours', c.backfill_hours, { num: 1 }), 'Hours') +
      setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-mail="1"', 's p') + setBtn('Read now', 'data-mail-wake="1"', 's'), tail);
  }
  function setRead(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last read at ' + fmtTime(last.at) + ': read ' + (last.read || 0) + ', filed ' + (last.filed || 0) + '. Read today: ' + (last.read_today || 0) + '.</p>' + setNotes(last);
    tail += setDown(last, 'The model could not be read at ' + fmtTime((last.down || {}).at) + '. The text waits and is tried again in five minutes.');
    return setReader('Text you hand in', 'read', 'A page from the browser extension, or a note a key sends, goes through the reader like a message.', c.enabled,
      setTog('enabled', c.enabled, 'On') + '<div class="f2">' + setField('Reader model', setIn('model', c.model)) + '</div>' + setLimits(c),
      setBtn('Save', 'data-save-read="1"', 's p') + setBtn('Read now', 'data-read-wake="1"', 's'), tail);
  }
  function setBrowsing(c, last, interests) {
    c = c || {}; last = last || {}; interests = interests || {};
    var on = c.enabled !== false, tail = '';
    if (!c.model) tail += '<p class="bad">No zero-retention model yet. Your Armillary vendor names one, or set one above. Until then pages wait on the ship and no model reads them.</p>';
    if (last.pass_at) tail += '<p class="hint">Last pass ' + fmtTime(last.pass_at) + ': ' + (last.unread || 0) + ' new pages, ' + (last.tied || 0) + ' tied to something, ' + (last.sent || 0) + ' read by the model, ' + (last.filed || 0) + ' filed' + (last.trimmed ? ', ' + last.trimmed + ' old texts trimmed' : '') + '.</p>' + setNotes(last);
    var topics = (interests.topics || []).map(function (t) { return t.topic; }).filter(Boolean);
    if (topics.length) tail += '<p>Lately you have been into ' + topics.map(esc).join(', ') + ' <span class="hint">(the week to ' + fmtTime(interests.at) + ')</span>.</p>';
    return setReader('Browsing', 'browsing', 'What the browser extension sends. The ship keeps it and asks a zero-retention model only about pages tied to a plan, a todo, a person or a place. Banking and medical sites are never read.', on,
      setTog('enabled', on, 'On') + '<div class="f2">' + setField('Read every', setIn('interval_hours', c.interval_hours, { num: 1 }), 'Hours') + setField('Model', setIn('model', c.model), 'Zero retention only') + '</div>' +
      setField('Also never read', '<textarea class="i" name="exclude" rows="3">' + esc((c.exclude || []).join('\n')) + '</textarea>', 'One site a line'),
      setBtn('Save', 'data-save-browsing="1"', 's p') + setBtn('Read now', 'data-browsing-wake="1"', 's'), tail);
  }
  function setReinsWork(c, last) {
    c = c || {}; last = last || {};
    var tail = '';
    if (last.at) tail += '<p class="hint">Last pass at ' + fmtTime(last.at) + ': read ' + (last.read || 0) + ' sessions, opened ' + (last.created || 0) + ', updated ' + (last.updated || 0) + ', closed ' + (last.closed || 0) + ', left alone ' + (last.ignored || 0) + '. Model calls today: ' + (last.calls_today || 0) + '.</p>' + setNotes(last);
    if (last.down) tail += '<p class="bad">The pass stopped at ' + fmtTime(last.down.at) + ': ' + esc(last.down.note || '') + '</p>';
    return setReader('Coding work', 'reins-work', 'Your Reins sessions, kept as situations in the coding sphere.', c.enabled !== false,
      setTog('enabled', c.enabled !== false, 'On') + setTog('auto_close', c.auto_close !== false, 'Close a situation when its session is cleared') +
      '<div class="f2">' + setField('Look every', setIn('interval_minutes', c.interval_minutes, { num: 1 }), 'Minutes') + setField('Most model calls a day', setIn('max_daily', c.max_daily, { num: 1 })) +
      setField('Reader model', setIn('model', c.model)) + '</div>',
      setBtn('Save', 'data-save-reins-work="1"', 's p') + setBtn('Read now', 'data-reins-work-wake="1"', 's'), tail);
  }

  // ---- your day
  function setRhythm(rh) {
    rh = rh || {};
    var v = function (n) { return setIn(n, rh[n] != null ? String(rh[n]) : '', { ph: 'HH:MM' }); };
    return '<div id="rhythm" class="stack">' +
      card('Your hours', '<p class="hint">Times as HH:MM on your clock. Leave family time blank if you have none.</p><div class="f2">' +
        setField('Quiet from', v('quiet_from')) + setField('Quiet to', v('quiet_to')) + setField('Family time from', v('family_from')) + setField('Family time to', v('family_to')) +
        setField('Evening habits from', v('evening_from')) + setField('Evening habits to', v('evening_to')) + setField('Weekend mornings from', v('weekend_from')) + setField('Weekend mornings to', v('weekend_to')) +
        setField('Habits in one window', setIn('per_window', rh.per_window, { num: 1 })) + setField('A young child is under', setIn('young_age', rh.young_age, { num: 1 }), 'Years old') +
        setField('Their share of your time', setIn('young_share', rh.young_share, { num: 1 }), 'Percent') + '</div>', { icon: 'clock' }) +
      card('What it writes for you', '<div class="f2">' + setTog('brief', rh.brief, 'A brief each morning') + setField('At', setIn('brief_at', rh.brief_at, { ph: '07:00' })) +
        setTog('week_review', rh.week_review, 'A look back each Sunday', 'At six in the evening.') + '<span></span>' + setField('Evening review reminder at', setIn('review_at', rh.review_at, { ph: 'Blank for none' })) + '</div>' +
        '<p class="hint">Each brief and each week\'s write-up is kept for your journal, which lattice shows under journal/.</p>', { icon: 'journal' }) +
      '<div class="bar">' + setBtn('Save your day', 'data-save-rhythm="1"', 'p') + '<span class="hint">Nothing changes until you save.</span></div></div>';
  }
  function setReceived(d) {
    var h = d.health_last || {}, w = d.work_last || {}, nu = d.nudge_last || {}, sent = nu.sent || [], days = d.health_days || 0;
    return card('What reached it, and the nudges', '<dl class="kv"><dt>Health</dt><dd>' + (days ? days + ' day' + (days === 1 ? '' : 's') + ' kept' + (days < 14 ? '. The baseline needs 14' : '') +
      (h.day ? '. Last, ' + esc(h.day) + ': ' + (h.steps != null ? esc(String(h.steps)) + ' steps' : 'no steps') + ', ' + (h.workouts || []).length + ' workout' + ((h.workouts || []).length === 1 ? '' : 's') : '') : 'Nothing from your phone yet') + '</dd>' +
      '<dt>Work</dt><dd>' + (w.day ? esc(w.day) + ': ' + Math.floor((w.active_minutes || 0) / 60) + ' h ' + ((w.active_minutes || 0) % 60) + ' min at the computer' : 'Nothing from your computer yet') + '</dd>' +
      '<dt>Nudges</dt><dd>' + (nu.day ? 'On ' + esc(nu.day) + ': ' + sent.length + ' of 3' : 'Today: none yet') + (sent.length ? '. Last: ' + esc(sent[sent.length - 1].title || '') + ' (' + fmtTime(sent[sent.length - 1].at) + ')' : '') + '</dd></dl>' +
      '<p class="hint">Three nudges a day at most, none in your quiet hours.</p>', { icon: 'cloud' });
  }
  function setCalendars(policy) {
    policy = policy || {};
    return card('Calendars', '<div class="f2">' +
      setField('Put todos in', '<select class="i" id="todo-cal" data-now="' + esc(policy.todo_calendar || '') + '"><option value="">The calendar\'s default</option></select>', 'Todos stay on your ship. Google Calendar and most CalDAV servers do not show them.') +
      setField('Put events in', '<select class="i" id="event-cal" data-now="' + esc(policy.event_calendar || '') + '"><option value="">The calendar\'s default</option></select>') + '</div>' +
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
      out += '<p>Next: ' + esc(n.name) + ' at ' + fmtTime(n.starts) + ', ' + esc(String(n.minutes)) + ' min with traffic' + esc(usual) + (n.via ? ' via ' + esc(n.via) : '') + ', leave by ' + fmtTime(n.leave_by) + '.' +
        (n.learned_min ? ' Your arrivals there add ' + esc(String(n.learned_min)) + ' min to park.' : '') + '</p>';
      if (n.incident) out += '<p class="hint">On the way: ' + esc(n.incident) + '</p>';
    }
    return card('Time to leave', out + setNotes(last), { icon: 'car' });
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
      (ex.missing || []).map(function (m) { return '<div class="bad">The ' + esc(m) + ' desk is not installed. What it would carry out stays approved for another executor.</div>'; }).join('') + setNotes(ex);
    var lines = [
      ['Proposals', g.at, g.skipped ? 'Skipped' : pass(g, function (l) { return (l.filed || 0) + ' filed, ' + (l.dropped || 0) + ' dropped'; }), 'data-generate="1"', setNotes(g)],
      ['Clean-up', rc.at, (rc.times || 0) + ' time rows fixed, ' + (rc.proposed || 0) + ' merges proposed, ' + (rc.merged || 0) + ' merged, ' + (rc.retired || 0) + ' retired, ' + (rc.pruned || 0) + ' pruned', 'data-reconcile="1"'],
      ['Carrying out', ex.at, ex.acted_at ? (ex.claimed || 0) + ' claimed, ' + (ex.sent || 0) + ' sent, ' + (ex.placed || 0) + ' placed, ' + (ex.ticked || 0) + ' todos ticked, ' + (ex.deleted || 0) + ' deleted, ' + (ex.moved || 0) + ' moved' : 'Nothing done yet', 'data-exec-wake="1"', exMore],
      ['Calendar', cal.at, (cal.events || 0) + ' events on the calendar' + (cal.acted_at ? ', ' + (cal.made || 0) + ' bodies made, ' + (cal.rows || 0) + ' facts, ' + (cal.cancelled || 0) + ' cancelled' : ''), ''],
      ['Telegram', tl.at, down(tl) + esc(tl.outcome || '') + (tl.read_today ? '. Read today: ' + tl.read_today : ''), 'data-wake="1"', setNotes(tl)],
      ['Chat', cl.at, down(cl) + (cl.changed || 0) + ' messages, read ' + (cl.read || 0) + ', filed ' + (cl.filed || 0), 'data-chat-wake="1"', setNotes(cl)],
      ['Mail', ml.at, down(ml) + (ml.changed || 0) + ' messages, read ' + (ml.read || 0) + ', filed ' + (ml.filed || 0), 'data-mail-wake="1"', setNotes(ml)],
      ['Text you hand in', rl.at, down(rl) + 'Read ' + (rl.read || 0) + ', filed ' + (rl.filed || 0), 'data-read-wake="1"', setNotes(rl)],
      ['Coding work', kl.at, down(kl) + 'Read ' + (kl.read || 0) + ', opened ' + (kl.created || 0) + ', closed ' + (kl.closed || 0), 'data-reins-work-wake="1"', setNotes(kl)],
      ['Browsing', bl.pass_at, (bl.unread || 0) + ' new pages, ' + (bl.sent || 0) + ' read by the model, ' + (bl.filed || 0) + ' filed', 'data-browsing-wake="1"', setNotes(bl)],
      ['Time to leave', tv.at, tr.name ? 'Next: ' + esc(tr.name) + ', leave by ' + fmtTime(tr.leave_by) : 'Nothing to leave for', 'data-travel-wake="1"'],
      ['Daily brief', br.at, br.at ? 'For ' + esc(br.day || '') + ', ' + Object.keys(br.tags || {}).length + ' actions tagged' : '', 'data-brief-wake="1"', setNotes(br)],
      ['Week review', rv.at, rv.at ? 'Written' : '', 'data-review-wake="1"'],
      ['Weather', wl.forecast_at, wl.forecast_at ? (wl.alerts || 0) + ' alerts' : esc(weatherSays(wl.note)), ''],
      ['Parks', pl.at, pl.at ? (pl.near || 0) + ' near, ' + (pl.added || 0) + ' new' : '', ''],
      ['Place lookups', sl.at, sl.at ? (sl.looked || 0) + ' looked up, ' + (sl.filled || 0) + ' facts' : '', ''],
    ];
    return card('Everything that runs on its own', '<div class="scroll">' + thead(['Job', 'Last ran', 'What it did', '']) + lines.map(function (j) {
      return '<tr>' + cell('Job', '<b>' + esc(j[0]) + '</b>') + cell('Last ran', j[1] ? fmtTime(j[1]) : '<span class="muted">Never</span>') +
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
      return '<tr>' + cell('When', fmtTime(e.at)) + cell('What', esc(e.op == null ? '' : e.op)) + cell('Who', esc(e.by == null ? '' : e.by)) +
        cell('Came to', (e.ok === false ? setPill('Refused', 'r') : setPill('Applied', 'g')) + (e.why ? ' <span class="muted">' + esc(e.why) + '</span>' : '')) + '</tr>';
    }).join('') + '</tbody></table></div>' + (hits.length > 100 ? '<p class="hint">' + (hits.length - 100) + ' more. Type a word to narrow.</p>' : '');
  }
  function setJson(title, id, doc, hint) {
    if (!doc || typeof doc !== 'object') return card(title, '<p class="hint">' + hint + '</p><p class="bad">The ' + id + ' could not be read, so it cannot be changed here now. Open this page again to try once more.</p>', { icon: 'code' });
    return card(title, '<p class="hint">' + hint + '</p><textarea class="i json" id="' + id + '" rows="14" aria-label="' + id + '.json">' + esc(JSON.stringify(doc, null, 2)) + '</textarea>' +
      '<div class="bar">' + setBtn('Save ' + id, 'data-save="' + id + '"', 'p') + '<span class="hint">Nothing changes until you save.</span></div>', { icon: 'code' });
  }

  // settingsTab(tab, doc, owners): one group of Settings, from the ship's /settings answer
  function settingsTab(tab, doc, owners) {
    doc = obj(doc);
    var out;
    if (tab === 'rules') {
      out = setAuto(doc.policy) + '<div id="rules-slot">' + setRules(doc.policy) + '</div><div id="templates-slot">' + setTemplates(null) + '</div>' + setStruck(doc.corrections) + setPush(doc.policy);
    } else if (tab === 'readers') {
      var l = obj(doc.chat_lists);
      out = setTelegram(doc.telegram, doc.telegram_last) + setChat(doc.chat, doc.chat_last, l.dms, l.channels) + setMail(doc.mail, doc.mail_last) + setBrowsing(doc.browsing, doc.browsing_last, doc.browsing_interests) + setRead(doc.read, doc.read_last) + setReinsWork(doc.reins_work, doc.reins_work_last);
    } else if (tab === 'day') {
      out = setRhythm(doc.rhythm) + setReceived(doc) + setCalendars(doc.policy);
    } else if (tab === 'around') {
      out = setTravel(doc.travel, doc.travel_last) + setOutdoors(doc.outdoors, doc.weather_last, doc.parks_last) + setSearch(doc.search, doc.search_last);
    } else if (tab === 'jobs') {
      out = setJobs(doc);
    } else if (tab === 'backup') {
      out = setBackup(owners);
    } else if (tab === 'advanced') {
      out = setJson('Schema', 'schema', doc.schema, 'What each kind of thing can carry, and the kinds and attributes the readers know.') +
        setJson('Policy', 'policy', doc.policy, 'What is approved without asking, what is pushed, how long old facts are kept, and the rules.') +
        card('What was written', '<label class="f">Narrow by a word<input class="i" data-search="log" placeholder="A name, a reader or a reason" autocomplete="off"></label><div id="log-rows"><p class="hint">Reading the log&hellip;</p></div>' +
          '<p class="hint">The last 500 writes, newest first.</p>', { icon: 'rule' });
    } else {
      tab = 'assistant';
      out = setPause(doc.rhythm) + setArmillary(doc.armillary) + setGenerator(doc.generator, doc.generator_last) + '<div id="reins-slot">' + setReins(null) + '</div>' + setPrefs(doc.schema, doc.reasons) + setTally(doc.tally);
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
  Object.assign(render, { settingsTab: settingsTab, logTable: logTable, setRules: setRules, setTemplates: setTemplates, setReins: setReins, draftsOf: draftsOf, draftsApply: draftsApply, draftsDrop: draftsDrop, policyWith: policyWith, ruleFrom: ruleFrom, templateRows: templateRows, stepOut: stepOut, templateFrom: templateFrom, templateId: templateId, templateForm: templateForm });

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
          throw new Error(d.error || d.description || ('http ' + r.status));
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
    drawView(v, held === undefined ? seen[v.here] : held, function (html) { view.innerHTML = html; drawn = v.here; return true; });
  }
  // the state: with the rev drawn already the ship answers "same" when
  // nothing moved since, and the state already held stands
  // what every answer with the state in it leaves behind, whichever screen asked
  function keepState(s) {
    if (!s || s === lastState) return;
    lastState = s;
    if (typeof s.rev === 'number') lastRev = String(s.rev);
    countEl.textContent = yesCount(s) || '';
    // the state answers the bodies, inbox and spheres views alike
    seen['bodies '] = s; seen['inbox '] = s; seen['spheres '] = s;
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
  function exploreRec(ex) { return Object.assign({}, ex.records || {}, { trail: ex.trail || {} }); }
  // the facts card's last answer, and a new one asked for on a press
  var factsHeld = null;
  function fetchFacts() {
    var slot = document.getElementById('facts-rows');
    if (slot) slot.innerHTML = '<p class="muted">Reading the facts\u2026</p>';
    api('/rows?' + factsQuery(factsFilter)).then(function (a) { factsHeld = a; })
      .catch(function (e) { factsHeld = { error: String(e.message || e) }; })
      .then(function () { var el = document.getElementById('facts-rows'); if (el) el.innerHTML = factsRows(factsHeld, lastState); });
  }
  // the explorer's filters redraw its rows from the answer held; a new
  // kind redraws its controls too. Nothing is fetched
  function redrawExplore(whole) {
    var st = drawnState(), el = document.getElementById(whole ? 'explore-table' : 'explore-rows');
    if (st && el) el.outerHTML = whole ? exploreTable(st, exploreFilter) : exploreRows(st, exploreFilter);
  }
  // the old screen stands under the new tab until the ship answers: it is
  // dimmed, and said to be on its way, until what is asked for is drawn
  function markBusy(here) { if (refreshing && drawn !== here) view.setAttribute('aria-busy', 'true'); else view.removeAttribute('aria-busy'); }
  function refresh(force) {
    var v = viewNow();
    drawChrome(v.r);
    if (v.name !== 'keys') minted = null;
    // an answer still out for another view does not hold a move
    if (refreshing) { again = true; drawSeen(v); markBusy(v.here); return; }
    if (keepForm(dirty, fieldFocused(), v.here === drawn) && !force) { say('not refreshed: a form holds unsaved changes'); return; }
    refreshing = true;
    // the fetches take seconds on a busy ship, and the owner may start
    // typing meanwhile: what was typed on this same view outlives the
    // refresh (a schema edit was lost so, 2026-09-25)
    var mark = edits, held = false;
    function show(html) {
      if ((edits !== mark || graphView.touching) && v.here === drawn) { held = true; say('not refreshed: a form holds unsaved changes'); return false; }
      view.innerHTML = html; drawn = v.here; return true;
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
      if (path === '/settings' && v.name === 'today') return todaySettings();
      var p = api(path);
      return v.name === 'sharing' && SOFT[path] !== undefined ? p.catch(function () { return SOFT[path]; }) : p;
    }
    function fetchView() {
      return Promise.all(needs(v.r.area, v.r.tab, v.r.id, v.name).map(load)).then(function (r) { return r.length === 1 ? r[0] : r; });
    }
    drawSeen(v);
    markBusy(v.here);
    var before = lastState && lastState.rev;
    var p = fetchView().then(function (d) {
      // the very answer drawn already needs no drawing again; asked before
      // the answer is kept below, or every answer would look drawn
      var again = seen[v.here] === d && drawn === v.here;
      var s = v.name === 'body' ? d[1] : (v.name === 'explore' || v.name === 'sharing' || v.name === 'today' || v.name === 'inbox:history') ? d[0] : (v.name === 'bodies' || v.name.indexOf('inbox') === 0 || v.name === 'spheres') ? d : null;
      if (!s) s = stateOfView(v, d);
      if (awaitMove > 0 && s) {
        var still = awaitGone ? (s.bodies || []).some(function (x) { return awaitGone.indexOf(x.id) >= 0; }) : s.rev === before;
        if (still) { awaitMove -= 1; if (awaitMove > 0) setTimeout(function () { refresh(!dirty); }, 1000); }
        else { awaitMove = 0; awaitGone = null; }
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
    var li = b.closest('li');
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
    var out = '<p class="sec">Share where you are with someone for a while. It stops by itself at the time you set, or when you get home. ' +
      'Your position is never kept as a fact, and the other ship keeps only the latest.</p>';
    var mine = loc.out || [], theirs = loc.in || [], peers = loc.peers || [], asks = loc.asks || [];
    var nameOf = function (ship) { var p = peers.filter(function (x) { return x.ship === ship; })[0]; return p ? p.name : ship; };
    if (mine.length) out += '<ul>' + mine.map(function (g) {
      var when = g.always ? 'until stopped' : ((g.until ? 'until ' + fmtTime(g.until) : '') + (g.home ? (g.until ? ' or ' : '') + 'until you are home' : ''));
      return '<li>Sharing with ' + esc(nameOf(g.ship)) + (when ? ' ' + when : '') +
        (g.exact ? '' : ', to about a kilometre') + ' <button type="button" class="btn s d" data-loc-stop="' + esc(g.ship) + '">Stop</button></li>';
    }).join('') + '</ul>';
    if (theirs.length) out += '<ul>' + theirs.map(function (e) {
      return '<li>' + esc(e.name || e.ship) + ' is sharing: ' + (e.km_from_home != null ? esc(String(e.km_from_home)) + ' km from home' : 'where they are') + ', ' + fmtTime(e.at) +
        (e.until ? ', until ' + fmtTime(e.until) : '') + '</li>';
    }).join('') + '</ul>';
    if (asks.length) out += '<h3>Asking to share with you</h3><ul>' + asks.map(function (a) {
      return '<li><code>' + esc(a.ship) + '</code> wants to share their location' + (a.asked ? ' (since ' + fmtTime(a.asked) + ')' : '') +
        ' <button type="button" class="btn s p" data-loc-accept="' + esc(a.ship) + '">Accept</button>' +
        '<button type="button" class="btn s" data-loc-decline="' + esc(a.ship) + '">Decline</button></li>';
    }).join('') + '</ul>';
    if (!peers.length) return card('Location', out + '<p class="sec">No one here has a ship to share with yet.</p>', { id: 'location-card', icon: 'place' });
    out += '<div id="loc-form" class="form"><div class="f2"><label class="f">With<select class="i" name="ship">' + peers.map(function (p) { return '<option value="' + esc(p.ship) + '">' + esc(p.name) + '</option>'; }).join('') + '</select></label> ' +
      '<label class="f">For hours<input class="i" name="hours" value="2"></label></div>' +
      '<label class="tog"><input type="checkbox" name="home"><span>Or until I am home</span></label>' +
      '<label class="tog"><input type="checkbox" name="exact"><span>Exact<small>Otherwise about a kilometre.</small></span></label>' +
      '<button type="button" class="btn p" data-loc-share="1">Share my location</button></div>';
    return card('Location', out, { id: 'location-card', icon: 'place' });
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
  function personOptions(people, blank) {
    return (blank ? '<option value="">' + esc(blank) + '</option>' : '') +
      people.map(function (p) { return '<option value="' + esc(p.ship || p.id) + '">' + esc(p.name || p.id) + (p.ship ? ' (' + esc(p.ship) + ')' : '') + '</option>'; }).join('');
  }
  function modeSelect(name) {
    return '<select name="' + name + '"><option value="edit">they can edit</option><option value="read">read only</option></select>';
  }
  function lastLine(row) {
    row = row || {};
    return (row.last ? 'last read ' + fmtTime(row.last) : 'not read yet') + (row.error ? ' &middot; <span class="bad">' + esc(row.error) + '</span>' : '');
  }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function sharing(state, shares, loc, pairs, policy, priv, owners) {
    shares = obj(shares);
    var spheresHere = ((state && state.bodies) || []).filter(function (b) { return b.kind === 'sphere'; });
    if (!spheresHere.some(function (s) { return s.id === 'sphere/home'; })) spheresHere.unshift({ id: 'sphere/home', name: 'Home' });
    var people = shipPeople(state);
    var follows = obj(shares.sphere_follows), sphereShares = obj(shares.sphere_shares);
    var out = '<h1>Sharing</h1><p class="muted">What you share with other ships, what they share with you, and what you are asked. ' +
      'A sphere shares every body in it, both ways when they can edit; a body or a situation can be shared alone.</p>' +
      ownersCard(owners, state);
    // waiting for you: offers, and matches to pair
    var sOffers = Object.keys(obj(shares.sphere_offers)).map(function (k) { return obj(shares.sphere_offers[k]); });
    var bOffers = Object.keys(obj(shares.offers)).map(function (k) { return obj(shares.offers[k]); });
    out += '<div class="card" id="sharing-waiting"><h2>Waiting for you</h2>';
    if (!sOffers.length && !bOffers.length && !(pairs || []).length) out += '<p class="muted">Nothing waiting.</p>';
    if (sOffers.length || bOffers.length) {
      out += '<ul>' + sOffers.map(function (o) {
        var at = 'data-host="' + esc(o.host) + '" data-sphere="' + esc(o.sphere) + '"';
        return '<li>The sphere <strong>' + esc(o.name || o.sphere) + '</strong> from ' + esc(nameOfShip(o.host, state)) + ' <span class="muted">' + (o.mode === 'edit' ? 'you can edit' : 'read only') + ', lands on a new sphere here</span> ' +
          '<button class="small" data-accept-sphere="1" ' + at + '>accept</button> <button class="small danger" data-decline-sphere="1" ' + at + '>decline</button></li>';
      }).join('') + bOffers.map(function (o) {
        var at = 'data-host="' + esc(o.host) + '" data-id="' + esc(o.id) + '"';
        return '<li><strong>' + esc(o.name || o.id) + '</strong> <span class="muted">' + esc(o.id) + '</span> from ' + esc(nameOfShip(o.host, state)) + ' <span class="muted">' + (o.mode === 'edit' ? 'you can edit' : 'read only') + '</span> ' +
          '<button class="small" data-accept-body="1" ' + at + '>accept</button> <button class="small danger" data-decline-body="1" ' + at + '>decline</button></li>';
      }).join('') + '</ul>';
    }
    out += '</div>' + pairingCard(pairs);
    // spheres you share; the feed kept back for a host is part of following
    var backFor = {};
    Object.keys(follows).forEach(function (k) { var f = obj(follows[k]); if (f.role === 'peer') backFor[f.local + '|' + f.host] = true; });
    out += '<div class="card" id="sharing-spheres"><h2>Spheres you share</h2>';
    var mine = Object.keys(sphereShares).filter(function (s) { return Object.keys(obj(sphereShares[s])).some(function (ship) { return !backFor[s + '|' + ship]; }); });
    if (!mine.length) out += '<p class="muted">No sphere shared yet.</p>';
    else out += '<ul>' + mine.map(function (s) {
      var ships = Object.keys(obj(sphereShares[s])).filter(function (ship) { return !backFor[s + '|' + ship]; });
      return '<li>' + bodyLink(s, state) + ' with ' + ships.map(function (ship) {
        var reading = Object.keys(follows).map(function (k) { return obj(follows[k]); }).filter(function (f) { return f.role === 'host' && f.local === s && f.host === ship; })[0];
        return esc(nameOfShip(ship, state)) + ' <span class="muted">' + (sphereShares[s][ship] === 'edit' ? 'can edit' : 'read only') +
          (reading ? ' &middot; their edits: ' + lastLine(reading) : '') + refusedText(shares, s, ship) + '</span> <button class="small danger" data-unshare-sphere="' + esc(s) + '" data-ship="' + esc(ship) + '">stop</button>';
      }).join('; ') + '</li>';
    }).join('') + '</ul>';
    if (!people.length) out += '<p class="muted">To share, add a person with their ship: a person body with a ship.</p>';
    else out += '<div id="share-sphere-form"><p><label class="field">sphere <select name="sphere"><option value="">choose a sphere</option>' + spheresHere.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name || s.id) + (s.id === 'sphere/home' ? ' (every body filed under none)' : '') + '</option>'; }).join('') + '</select></label> ' +
      '<label class="field">with ' + personPicker('ship', people, { ships: true }) + '</label> <label class="field">' + modeSelect('mode') + '</label> ' +
      '<button data-share-sphere="1">share the sphere</button></p>' +
      '<p class="muted">Sharing Home shares every body filed under no sphere. They are offered it and must accept; what is kept private, and sensitive attributes, stay here.</p></div>';
    out += '</div>';
    // spheres shared with you
    var theirs = Object.keys(follows).map(function (k) { return obj(follows[k]); }).filter(function (f) { return f.role === 'peer'; });
    out += '<div class="card" id="sharing-followed"><h2>Spheres shared with you</h2>';
    if (!theirs.length) out += '<p class="muted">None.</p>';
    else out += '<ul>' + theirs.map(function (f) {
      var waiting = (f.pending || []).length;
      return '<li>' + bodyLink(f.local, state) + ' from ' + esc(nameOfShip(f.host, state)) + ' <span class="muted">' + (f.mode === 'edit' ? 'you can edit' : 'read only') + ' &middot; ' + lastLine(f) +
        (waiting ? ' &middot; ' + waiting + ' to pair' : '') + '</span> <button class="small" data-sync="1">read now</button> ' +
        '<button class="small danger" data-sphere-leave="1" data-host="' + esc(f.host) + '" data-sphere="' + esc(f.sphere) + '">leave</button></li>';
    }).join('') + '</ul>';
    out += '</div>';
    // bodies, alone
    var bShares = obj(shares.shares), accepted = obj(shares.accepted);
    out += '<div class="card" id="sharing-bodies"><h2>Bodies shared alone</h2>';
    var bIds = Object.keys(bShares).filter(function (id) { return Object.keys(obj(bShares[id])).length; });
    var acc = Object.keys(accepted).map(function (k) { return obj(accepted[k]); });
    if (!bIds.length && !acc.length) out += '<p class="muted">None. Share a body from its page.</p>';
    var viaSit = function (id, ship) { return Object.keys(obj(obj(shares.situation_shares)[id])).some(function (p) { return obj(shares.situation_shares[id][p]).ship === ship; }); };
    if (bIds.length) out += '<h3>You share</h3><ul>' + bIds.map(function (id) {
      return '<li>' + bodyLink(id, state) + ' with ' + Object.keys(obj(bShares[id])).map(function (ship) {
        return esc(nameOfShip(ship, state)) + ' <span class="muted">' + (bShares[id][ship] === 'edit' ? 'can edit' : 'read only') + refusedText(shares, id, ship) + '</span> ' +
          (viaSit(id, ship) ? '<span class="muted">through the situation\'s shared-with; remove them on its page</span>'
            : '<button class="small danger" data-unshare-body="' + esc(id) + '" data-ship="' + esc(ship) + '">stop</button>');
      }).join('; ') + '</li>';
    }).join('') + '</ul>';
    if (acc.length) out += '<h3>Shared with you</h3><ul>' + acc.map(function (r) {
      return '<li>' + bodyLink(r.target || r.id, state) + ' from ' + esc(nameOfShip(r.host, state)) + ' <span class="muted">' + (r.mode === 'edit' ? 'you can edit' : 'read only') + ' &middot; ' + lastLine(r) + '</span> ' +
        '<button class="small danger" data-leave-body="1" data-host="' + esc(r.host) + '" data-id="' + esc(r.id) + '">leave</button></li>';
    }).join('') + '</ul>';
    out += '</div>';
    // situations, alone
    var sits = obj(shares.situation_shares);
    var sitIds = Object.keys(sits);
    out += '<div class="card" id="sharing-situations"><h2>Situations shared alone</h2>';
    if (!sitIds.length) out += '<p class="muted">None. Share a situation from its page; it ends a day after the situation does.</p>';
    else out += '<ul>' + sitIds.map(function (sid) {
      var who = obj(sits[sid]);
      return '<li>' + bodyLink(sid, state) + ': ' + Object.keys(who).map(function (p) {
        var e = obj(who[p]);
        return bodyLink(p, state) + ' <span class="muted">' + (e.ship ? 'on their orrery' : e.via ? 'invited by ' + esc(e.via === 'mail' ? 'email' : e.via) : esc(e.note || 'not reached')) + '</span>';
      }).join('; ') + '</li>';
    }).join('') + '</ul>';
    out += '</div>';
    // location, the pushes, private rows
    out += locationCard(loc);
    var widen = obj(policy).peer_push === 'all';
    out += '<div class="card" id="sharing-pushes"><h2>What reaches your phone</h2><p class="muted">Everything shared replicates; this is only what is pushed.</p>' +
      '<p><label class="box"><input type="radio" name="peer_push" value="asks"' + (widen ? '' : ' checked') + '> only what asks something of me: a task for me, a leg that is now mine</label></p>' +
      '<p><label class="box"><input type="radio" name="peer_push" value="all"' + (widen ? ' checked' : '') + '> every change</label></p>' +
      '<p><button data-save-peer-push="1">save</button></p></div>';
    var n = ((obj(priv).ids) || []).length;
    out += '<div class="card"><h2>Kept to yourself</h2><p class="muted">' + (n ? n + (n === 1 ? ' row is' : ' rows are') + ' kept to yourself: never in a shared sphere\'s feed.' : 'No row is kept to yourself.') +
      ' Each body page lets you keep a row to yourself, or share it again.</p></div>';
    return out;
  }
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
    var out = '<div class="card sh" id="body-sharing" data-id="' + esc(v.id) + '"><h2>Sharing</h2>';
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
      out += bs.length ? '<p>Shared alone with ' + bs.map(function (s) {
        return esc(nameOfShip(s, state)) + ' <span class="muted">' + (bw[s] === 'edit' ? 'can edit' : 'read only') + refusedText(shares, v.id, s) + '</span> <button type="button" class="btn s d" data-unshare-body="' + esc(v.id) + '" data-ship="' + esc(s) + '">Stop</button>';
      }).join('; ') + '</p>' : '';
      if (people.length) out += '<div id="share-body-form"><p><label class="field">share this alone with ' + personPicker('ship', people, { ships: true }) + '</label> ' +
        '<label class="field">' + modeSelect('mode') + '</label> <button type="button" class="btn s p" data-share-body="' + esc(v.id) + '">Share</button></p></div>';
    }
    if (v.kind === 'situation') {
      var rows = (function (r) { return !r ? [] : Array.isArray(r) ? r : [r]; })((v.attrs || {})['shared-with']);
      var how = obj(obj(shares.situation_shares)[v.id]);
      out += '<h3>Shared with, just this situation</h3>';
      out += rows.length ? '<ul>' + rows.map(function (r) {
        var p = r.value && r.value.ref, e = obj(how[p]);
        return '<li>' + bodyLink(p, state) + ' <span class="muted">' + (e.ship ? 'on their orrery' : e.via ? 'invited by ' + esc(e.via === 'mail' ? 'email' : e.via) : e.note ? esc(e.note) : 'on the next pass') + '</span> ' +
          '<button type="button" class="btn s d" data-unshare-situation="' + esc(r.obs || '') + '">Remove</button></li>';
      }).join('') + '</ul>' : '<p class="muted">With no one. Someone with orrery is offered it; anyone else gets an invitation, sent again when the time, place or what is needed changes. It ends a day after the situation does.</p>';
      if (everyone.length) out += '<div id="share-situation-form"><p><label class="field">share with ' + personPicker('who', everyone) + '</label> ' +
        '<button type="button" class="btn s p" data-share-situation="' + esc(v.id) + '">Add</button></p></div>';
    }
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
      out += '<h3>In a shared sphere</h3><p class="muted">Your rows go to who you share it with. Keep one to yourself and it never goes.</p>';
      out += own.length ? '<ul>' + own.map(function (x) {
        var kept = ids.indexOf(x.r.obs) >= 0;
        return '<li>' + esc(x.a) + ': ' + fmtValue(x.r.value) + ' ' + (kept ? '<span class="muted">kept to yourself</span> ' : '') +
          '<button type="button" class="btn s" data-private="' + esc(x.r.obs) + '" data-keep="' + (kept ? '0' : '1') + '">' + (kept ? 'share it' : 'keep to myself') + '</button></li>';
      }).join('') + '</ul>' : '<p class="muted">No rows of yours here.</p>';
    }
    return out + '</div>';
  }
  function fillReins(force) {
    var slot = document.getElementById('reins-slot');
    if (!slot) return;
    api('/reins').then(function (r) {
      var now = document.getElementById('reins-slot');
      if (!now) return;
      var ae = document.activeElement;
      if (!force && ae && now.contains(ae)) return;
      now.innerHTML = setReins(r);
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
      if (now) now.innerHTML = setRules(pol);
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
  function fillBodyPrep() {
    var slot = document.getElementById('body-prep');
    if (!slot || !slot.dataset.id) return;
    var id = slot.dataset.id;
    api('/body/' + seg(id) + '/prep').then(function (p) {
      var now = document.getElementById('body-prep');
      if (now && now.dataset.id === id) now.outerHTML = prepCard(p);
    }).catch(function () {});
  }
  function fillRadar() {
    var slot = document.getElementById('radar-slot');
    if (!slot) return;
    api('/radar').then(function (r) {
      var now = document.getElementById('radar-slot');
      if (now) now.innerHTML = radarCard(r);
    }).catch(function () {});
  }
  function fillBodySharing() {
    var slot = document.getElementById('body-sharing');
    if (!slot) return;
    var id = slot.dataset.id;
    Promise.all([api('/body/' + seg(id)), api('/shares'), api('/private')]).then(function (d) {
      var now = document.getElementById('body-sharing');
      if (now && now.dataset.id === id) now.outerHTML = bodySharingCard(d[0], lastState, d[1], d[2]);
    }).catch(function () { /* the card keeps its words */ });
  }
  // after a share moves: the view again, and the body card
  // what a sharing button did, said again once the redraw is done
  var pending = '';
  function shared(msg) { dirty = false; say(msg); pending = msg; setTimeout(function () { refresh(true); fillBodySharing(); }, 800); }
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
  var awaitMove = 0, awaitGone = null, tidyGone = Object.create(null);
  // A handler given straight to .then hands its answer in: only a list
  // names bodies to wait for. An answer taken for one threw in every
  // refresh after, and the page stopped updating (6de6141 to 90d8086).
  function later(gone) { dirty = typedNote(); awaitGone = Array.isArray(gone) ? gone : null; awaitMove = awaitGone ? 20 : 10; setTimeout(function () { refresh(!dirty); }, 300); }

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
      var list = document.getElementById('pref-list');
      if (list) { list.value = list.value.replace(/\s+$/, '') + (list.value.trim() ? '\n' : '') + b.dataset.prefer; dirty = true; edits += 1; }
      var li = b.closest('li'); if (li) li.remove();
      say('added below: save to keep it');
    } else if (b.dataset.savePrefs) {
      var style = (document.getElementById('pref-style') || {}).value || '';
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
      api('/corrections/' + seg(b.dataset.uncorrect), { method: 'DELETE' }).then(function () { var li = b.closest('li'); if (li) li.remove(); say('taken back: the value may be written again'); }).catch(function (e) { unsettled(b); oops(e); });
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
        var ak = view.querySelector('#generator input[name="api_key"]');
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
      rhythmPut(['quiet_from', 'quiet_to', 'family_from', 'family_to', 'evening_from', 'evening_to', 'weekend_from', 'weekend_to', 'review_at', 'brief_at'], function (el) { return el.value.trim(); });
      rhythmPut(['per_window', 'young_age', 'young_share'], function (el) { return numOrNull(el.value); });
      rhythmPut(['brief', 'week_review'], function (el) { return el.checked; });
      say('saving your day');
      post('/rhythm', rf, 'PUT').then(function () { dirty = false; say('your day saved'); }).catch(oops);
    } else if (b.dataset.locShare) {
      var lv = function (name) { return field('#loc-form', name); };
      var lf = { ship: (view.querySelector('#loc-form select[name="ship"]') || {}).value, hours: numOrNull(lv('hours')),
        home: !!view.querySelector('#loc-form input[name="home"]:checked'), precision: view.querySelector('#loc-form input[name="exact"]:checked') ? 'exact' : 'area' };
      if (lf.home && !lv('hours')) delete lf.hours;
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
      api('/location/share/' + encodeURIComponent(b.dataset.locStop), { method: 'DELETE' }).then(function () { say('stopped sharing'); fillLocation(); }).catch(oops);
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
    } else if (b.dataset.ownerAdd) {
      var oform = document.getElementById('owner-add-form');
      if (!oform) return;
      var ship = (oform.querySelector('input[name="ship"]').value || '').trim();
      var label = (oform.querySelector('input[name="label"]').value || '').trim();
      if (!ship) { say('enter a ship name like ~work-ship', true); return; }
      b.disabled = true;
      post('/owners', { ship: ship, label: label }).then(function () {
        b.disabled = false; dirty = false; say('co-owner offer sent to ' + ship); loadOwners().then(function () { refresh(true); });
      }).catch(function (e) { b.disabled = false; oops(e); });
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
      b.disabled = true;
      say('submitting dump\u2026');
      post('/dump', {
        text: txt,
        title: titleEl ? titleEl.value.trim() : '',
        kind: kindEl ? kindEl.value : 'notes',
        target: tgtEl ? tgtEl.value : '',
      }).then(function () {
        b.disabled = false;
        if (txtEl) txtEl.value = '';
        if (titleEl) titleEl.value = '';
        dirty = false;
        say('processing pasted text\u2026');
        fillDumps(true);
      }).catch(function (e) { b.disabled = false; oops(e); });
    } else if (b.dataset.dumpAssignId) {
      b.disabled = true;
      post('/dumps/' + seg(b.dataset.dumpAssignId) + '/assign', { target: b.dataset.dumpTarget })
        .then(function (d) { dirty = false; say('filed into ' + (d && d.target || 'situation') + ' (' + ((d && d.filed_obs) || 0) + ' facts, ' + ((d && d.filed_acts) || 0) + ' actions)'); fillDumps(true); })
        .catch(function (e) { b.disabled = false; oops(e); });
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
      var showText = function () { var box = document.getElementById('dump-raw-' + vid); if (box) box.innerHTML = dumpText(vid); };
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
  function generatorForm() {
    var val = function (name) { return field('#generator', name); };
    var effort = val('effort').toLowerCase();
    var g = { enabled: !!view.querySelector('#generator input[name="enabled"]:checked'), url: val('url'), model: val('model'),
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
    return !!(el.dataset && (el.dataset.explore !== undefined || el.dataset.facts !== undefined || el.dataset.kind !== undefined || el.dataset.search !== undefined ||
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
        if (card) card.outerHTML = factsCard(lastState, null, factsFilter);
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
    try { var t = localStorage.getItem('orrery-theme'); if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
  })();
  Array.prototype.forEach.call(document.querySelectorAll('[data-icon]'), function (el) { el.innerHTML = icon(el.dataset.icon); });
  // the sidebar and the phone bar mark the area on screen; the tab bar shows its tabs
  var tabsEl = document.getElementById('tabs'), moreEl = document.getElementById('more'), dlgEl = document.getElementById('dlg');
  function drawChrome(r) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-area], [data-bar]'), function (a) {
      if ((a.dataset.area || a.dataset.bar) === r.area) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var list = tabList(r.area, lastState);
    if (tabsEl) { tabsEl.innerHTML = tabs(r.area, list, r.tab); tabsEl.hidden = !list.length; tabsEl.parentNode.classList.toggle('railed', r.area === 'settings'); }
    var a = AREAS.filter(function (x) { return x.id === r.area; })[0];
    document.title = (a ? a.label + ' \u00b7 ' : '') + 'orrery';
    if (moreEl) { moreEl.hidden = true; }
  }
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
    dlgEl.innerHTML = dialog(title, body, buttons);
    if (!dlgEl.open) dlgEl.showModal();
  }
  function closeDialog() { if (dlgEl.open) dlgEl.close(); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('button');
    if (t && t.dataset.themeToggle) {
      var next = themeNow() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('orrery-theme', next); } catch (err) {}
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
  // answers) and its click handlers. The lane that fills an area edits only
  // its own block. A click handler listens on view and checks its own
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
    todayP = api('/settings').then(function (d) { todayP = null; todayHeld = d; todayAt = Date.now(); todayMode = mode; return d; }, function (e) { todayP = null; return todayHeld || {}; });
    return todayP;
  }
  // the bar: its mode, what was typed, the wait in progress and the last answer
  var barMode = 'find', barText = '', barBusy = null, barResult = null, barTimer = 0, focusBar = false;
  var inboxOpen = Object.create(null);
  DRAW.today = function (v, d, show) {
    var drew = show(today(d[0], openActions(d[0]), d[1] || {}, Date.now(), { mode: barMode, busy: barBusy, result: barResult }));
    if (drew) {
      var bi = document.getElementById('bar-text');
      if (bi) { bi.value = barText; if (focusBar) { focusBar = false; bi.focus(); } }
    }
    return drew;
  };
  var inboxPick = '', inboxSel = { kind: '', about: '', by: '' };
  DRAW.inbox = function (v, d, show) {
    var hist = v.name === 'inbox:history', state = hist ? d[0] : d;
    var drew = show(inbox(hist ? d[1] : openActions(state), state, Date.now(), v.r.tab || 'waiting', { all: openActions(state), open: inboxOpen, pick: inboxPick }));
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
    var more = on && items[on.dataset.inboxPick] && items[on.dataset.inboxPick].querySelector('details[data-act]');
    if (more && inboxOpen[on.dataset.inboxPick] === undefined && window.matchMedia('(min-width: 1001px)').matches) more.open = true;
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
    post('/act', body).then(function (d) {
      if (d && !d.existing && d.status === 'proposed') return post('/actions/' + seg(d.id), { status: 'approved', by: 'page' });
    }).then(function () { closeDialog(); say('added'); later(); }).catch(function (e) { err.textContent = e.message; });
  }
  dlgEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.dataset.dueSave !== undefined) { var v = (document.getElementById('due-in') || {}).value; if (!v) { var er = document.getElementById('dlg-err'); if (er) er.textContent = 'Pick a time, or choose No due date.'; return; } dueSave(new Date(v).toISOString()); }
    else if (b.dataset.dueNone !== undefined) dueSave(null);
    else if (b.dataset.newSave !== undefined) newActionSave();
  });
  view.addEventListener('toggle', function (e) {
    var el = e.target;
    if (el && el.tagName === 'DETAILS' && el.dataset.act) { inboxOpen[el.dataset.act] = el.open; }
  }, true);
  view.addEventListener('input', function (e) { if (e.target && e.target.id === 'bar-text') barText = e.target.value; });
  view.addEventListener('change', function (e) {
    var k = e.target && e.target.dataset && e.target.dataset.inboxSel;
    if (k) { inboxSel[k] = e.target.value; inboxShow(); }
  });
  view.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'bar-text') { e.preventDefault(); barGo(); }
  });
  document.addEventListener('keydown', function (e) {
    if (!((e.ctrlKey || e.metaKey) && !e.altKey && e.key && e.key.toLowerCase() === 'k')) return;
    e.preventDefault();
    var bi = document.getElementById('bar-text');
    if (bi) { bi.focus(); bi.select(); } else { focusBar = true; location.hash = '#today'; }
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
      var m2 = f.n;
      shRun('Offering ' + shareForm().sphereName + ' to ' + shareForm().who, post('/sphere-share', { sphere: f.sphere, ship: f.ship, mode: f.mode })).then(function (r) { return r; }, function (e) { return { error: String(e.message || e) }; }).then(function (r) {
        shDrop();
        if (shareFlow.n !== m2) return;
        shareFlow.result = r && !r.error ? { ok: true, notified: !!r.notified } : { error: (r && r.error) || 'the ship did not say' };
        say(shareFlow.result.error ? shareFlow.result.error : 'Sent.', !!shareFlow.result.error); shareRedraw();
      });
    } else return false;
    return true;
  }
  DRAW.sharing = function (v, d, show) {
    if (v.name === 'keys') return show(keys(d[0], d[1], minted, ownerInfo));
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
  function shDone(msg) { shDrop(); shared(msg); }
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
    var p = plan.add ? post('/observe', { bodies: [], observations: [{ subject: id, attr: 'sphere', value: { ref: to }, at: shNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] }) : Promise.resolve();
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
        shRun('Moving ' + fnm, shFile(fid, to, fs)).then(function () { shDone('Moved ' + fnm + ' to ' + shNameOfHere(to) + '.'); }).catch(function (e) { shDone(''); oops(e); });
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
      })).then(function () { shDone('Saved for ' + shNameOfHere(gw) + '.'); }).catch(oops);
    } else if (a.shNew) {
      shAsk('New sphere', '<div class="form"><label class="f">Name<input class="i" name="name" maxlength="60" placeholder="Garden, School, Band"></label><label class="f">What it is for<input class="i" name="summary" maxlength="200"></label><p class="hint">It starts with you alone. Nobody is told about it until you share it.</p></div>', 'Make it', false, function (dlg) {
        var name = shField(dlg, 'name'), slug = shSlug(name);
        if (!slug) { say('Give it a name first.', true); return false; }
        var id = 'sphere/' + slug, taken = ((lastState && lastState.bodies) || []).some(function (x) { return x.id === id; });
        if (taken) { say('There is a sphere of that name already.', true); return false; }
        var rows = shField(dlg, 'summary') ? [{ subject: id, attr: 'summary', value: shField(dlg, 'summary'), at: shNow(), by: 'owner', source: { kind: 'user', id: 'page' }, conf: 100 }] : [];
        shRun('Making ' + name, post('/observe', { bodies: [{ id: id, name: name }], observations: rows })).then(function () { shDone('Made ' + name + '.'); }).catch(oops);
      });
    } else if (a.shRename) {
      var cur = ((lastState && lastState.bodies) || []).filter(function (x) { return x.id === a.sphere; })[0] || {};
      shAsk('Rename ' + (cur.name || a.sphere), '<div class="form"><label class="f">Name<input class="i" name="name" maxlength="60" value="' + esc(cur.name || '') + '"></label><p class="hint">People you share it with may see the new name.</p></div>', 'Rename', false, function (dlg) {
        var name = shField(dlg, 'name');
        if (!name) { say('Give it a name first.', true); return false; }
        shRun('Renaming', post('/observe', { bodies: [{ id: a.sphere, name: name, aliases: cur.aliases || [] }], observations: [] })).then(function () { shDone('Renamed.'); }).catch(oops);
      });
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
      shAsk('Decline the offer from ' + xhost + '?', '<p>The offer is removed from this ship. Nothing else changes.</p>', 'Decline', true, function () {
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
  function drawExplore(v, d, show) {
    var ex = d[2] || {};
    var drewEx = show(explore(d[0], d[1], exploreRec(ex), ex.verdicts || {}, undefined, factsHeld));
    if (drewEx) fillRadar();
    return drewEx;
  }
  // looking back: the state as of an earlier time, held while World is open
  var worldAsOf = null, mapKind = 'all', mapHeld = null;
  function findState(d) {
    var l = Array.isArray(d) ? d : [d];
    for (var i = 0; i < l.length; i++) if (l[i] && Array.isArray(l[i].bodies)) return l[i];
    return null;
  }
  // the state the screen shows: the look back, or what this view was drawn from
  function drawnState() { return worldAsOf ? worldAsOf.state : findState(seen[viewNow().here]) || lastState; }
  // the screens of mine that carry the state, so the page's one copy of it follows them
  var STATE_VIEWS = { wsituations: 1, wgraph: 1, weverything: 1, wwatches: 1, wmap: 1, wfacts: 1, wlook: 1, wtidy: 1, cpages: 1 };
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
    var data = { state: worldAsOf ? worldAsOf.state : st, asOf: worldAsOf ? worldAsOf.at : '', gone: tidyGone };
    if (tab === 'watches') data.watches = d[0];
    if (tab === 'map') { mapHeld = d[0]; data.map = d[0]; data.mapKind = mapKind; }
    if (tab === 'facts') data.facts = factsHeld;
    if (tab === 'look') { data.acts = d[1]; data.ex = d[2]; }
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
  function factDialog(about) {
    openDialog('Record a fact', '<div class="form">' + wcField('About', wcInput('about', 'text', about || '', 'a name or an id', 'list="dlg-bodies" autocomplete="off"')) +
      '<div class="f2">' + wcField('Attribute', wcInput('attr', 'text', '', 'needs, location, phone', 'list="dlg-attrs" autocomplete="off"')) + wcField('Value', wcInput('value', 'text', '', 'text, a date, or a person or place id')) + '</div>' +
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
    if (ds.newFact) factDialog(ds.about);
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
    api(path + encodeURIComponent(day)).then(function (r) { set(r); dirty = false; say(''); redrawKept(); }).catch(function (er) { say(er.message === 'http 404' ? 'nothing is kept for that day' : er.message, true); });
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
    var drew = show(settingsTab(tab, d, ownerInfo));
    if (drew) {
      if (savedForm && Date.now() - savedForm.at < 300000 && !statusEl.classList.contains('bad')) settingsDrafts[savedForm.tab] = draftsDrop(settingsDrafts[savedForm.tab], savedForm.saved);
      savedForm = null;
      fillCalendars(); fillTemplates(); fillReins(); fillLog(wasTab !== tab);
      applyDrafts();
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
      if (el.type === 'file' || !(name || el.id) || el.dataset.search || /-find$/.test(name) || el.id === 'todo-cal' || el.id === 'event-cal') return;
      var host = el.id ? null : el.closest('[id]'), was, now;
      if (el.type === 'checkbox' || el.type === 'radio') { now = el.checked; was = el.defaultChecked; }
      else if (el.tagName === 'SELECT') { var dflt = Array.prototype.filter.call(el.options, function (o) { return o.defaultSelected; })[0] || el.options[0]; now = el.value; was = dflt ? dflt.value : ''; }
      else { now = el.value; was = el.defaultValue; }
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
    noteDrafts();
  }
  view.addEventListener('input', noteDrafts);
  view.addEventListener('change', noteDrafts);
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (b && settingsRoot() && Object.keys(b.dataset).some(function (k) { return k.indexOf('save') === 0; })) {
      var host = b.closest('#generator, #telegram, #chat, #mail, #read, #browsing, #travel, #rhythm, #outdoors, #search, #reins-card, #reins-work, #prefs, #approve-form, #push-form');
      var skip = b.dataset.save ? '#' + b.dataset.save : host ? (host.id === 'prefs' ? '#pref-' : host.id === 'reins-card' ? '#reins-card/' : '#' + host.id + '/') : '', saved = {};
      noteDrafts();
      var tab = settingsRoot().dataset.settingsTab, held = settingsDrafts[tab];
      if (skip) Object.keys(held).forEach(function (k) { if (k.indexOf(skip) === 0) saved[k] = held[k]; });
      savedForm = { at: Date.now(), tab: tab, saved: saved };
    }
    setTimeout(noteDrafts, 0);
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
  // clicks: settings

  loadOwners().then(function () { refresh(true); });
  api('/dumps').then(updateDumpBadge).catch(function () {});
  stream();
  setInterval(function () { if (!document.hidden) refresh(); }, 60000);
})();
