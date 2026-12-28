/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - category pages (Dec 2026)
   - the menu shows only what the signed-in person has access to (no locked rows)
   - tap a category: a page opens with only that category's modules, in working order
   - Users & Access: one tap sets a login for site work (admin still reviews and saves)
   Built from the menu itself, so a module without access can never appear here. Loaded BEFORE app.js. */
(function () {
  'use strict';
  var P = function () { return window.PE; };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* category: icon, short line, steps. A step holds module keys (k) or screens (v:name) */
  var CATS = {
    'Workspace': ['target', 'Your daily work and requests', [['Site work', ['dsr', 'tbt', 'transfers']], ['Approvals', ['approvals']], ['My work', ['tasks', 'leaves']]]],
    'Communication': ['megaphone', 'Chat, notices and meeting records', [['Talk', ['v:chat', 'v:polls']], ['Records', ['notices', 'meetings', 'decisions']]]],
    'Procurement': ['cart', 'From request to material received', [['#Request', ['pr']], ['#Rates', ['vq', 'quotes']], ['#Order', ['po']], ['#Receive', ['grn']], ['Masters', ['vendors', 'items']]]],
    'Accounts': ['rupee', 'Bills, payments and cash', [['To pay', ['bills', 'payments', 'v:ledger', 'v:ageing']], ['To receive', ['clientbills']], ['Cash', ['pettycash', 'vouchers', 'expenses']]]],
    'Materials': ['box', 'Material register and movement', [['Register', ['matitems']], ['In and out', ['matmoves', 'dc']]]],
    'Office Admin': ['laptop', 'Files, machines, stock and office logs', [['Files', ['officefiles']], ['Machines', ['machinery', 'assets', 'maintenance']], ['Stock', ['stock', 'stockmoves']], ['Logs', ['visitors', 'vehicles', 'photos']]]],
    'Administration': ['org', 'People, departments and sites', [['People', ['users', 'departments', 'v:org']], ['Sites', ['projects']]]],
    'Reports & Help': ['ledger', 'Reports, status and user guide', [['Reports', ['v:reports', 'v:matstatus', 'v:mysheets']], ['Team', ['v:myteam', 'v:org']], ['Help', ['v:help', 'v:whatsnew']]]],
    'System': ['server', 'Settings and app updates', [['Updates', ['v:whatsnew', 'v:myteam']], ['Health', ['v:health', 'v:sys']], ['Mail', ['v:mailcfg', 'v:mailsw', 'v:dsheets']], ['People', ['v:uphotos', 'v:greet', 'v:repacl', 'v:bookser']]]]
  };
  var ABOUT = {
    dsr: 'Work done, manpower and photos', tbt: 'Safety talk and attendance', transfers: 'Send material between store and site', approvals: 'Ask for approval on office matters', tasks: 'Work given to you or by you', leaves: 'Apply for leave or permission',
    notices: 'Circulars and announcements', meetings: 'Minutes and action points', decisions: 'MD decisions and deadlines', 'v:chat': 'Message your team', 'v:polls': 'Ask and vote',
    pr: 'Ask for material (indent)', vq: 'Quotations received from vendors', quotes: 'See the lowest vendor', po: 'Orders to vendors', grn: 'Enter material received', vendors: 'Vendor details', items: 'Items, units and HSN',
    bills: 'Vendor invoices', payments: 'Paid and to be paid', 'v:ledger': 'Account of one vendor', 'v:ageing': 'How long bills are pending', clientbills: 'Invoices to clients', pettycash: 'Cash in and out', vouchers: 'Cash and advance slips', expenses: 'Claim your expenses',
    matitems: 'All material and balance', matmoves: 'Issue, return and receipt', dc: 'Delivery challans', machinery: 'Machines and hours', assets: 'Laptops, tools and more', officefiles: 'Which cupboard, row and position', maintenance: 'Report a repair', stock: 'Balance in office store', stockmoves: 'Add or issue stock', visitors: 'Who visited', vehicles: 'Trips and kilometres', photos: 'Upload from phone',
    users: 'Who can open what', departments: 'Department list', projects: 'Project and site list', 'v:org': 'Who reports to whom', 'v:reports': 'View and print reports', 'v:matstatus': 'Material position on one screen', 'v:help': 'How to use the app', 'v:mysheets': 'Sheets shared with you',
    'v:whatsnew': 'What changed in the app', 'v:myteam': 'People you work with', 'v:health': 'Check data quality', 'v:sys': 'Backups and server status', 'v:mailcfg': 'Send the day\'s report by mail', 'v:mailsw': 'Which mails go out', 'v:dsheets': 'Google sheets by department', 'v:uphotos': 'Add or change staff photos', 'v:greet': 'Birthday and festival cards', 'v:repacl': 'Who can see reports', 'v:bookser': 'Voucher and book numbers'
  };

  function group(g) { var r = null; $('nav').querySelectorAll('.ng[data-g]').forEach(function (x) { if (x.dataset.g === g) r = x; }); return r; }
  function rows(ng) { return Array.prototype.slice.call(ng.querySelectorAll('.items .ni')).filter(function (b) { return !b.dataset.lock; }); }
  function idOf(b) { return b.dataset.k || 'v:' + b.dataset.v; }
  function label(b) { var t = ''; b.childNodes.forEach(function (n) { if (n.nodeType === 3) t += n.nodeValue; }); return t.trim(); }
  /* one category open in the menu at a time: the one being used */
  function openOnly(g) { $('nav').querySelectorAll('.ng[data-g]').forEach(function (x) { x.classList.toggle('closed', x.dataset.g !== g); }); }
  function current() {
    var r = P().S.route || {}; if (r.v === 'cat') return r.g;
    var on = $('nav').querySelector('.ng[data-g] .ni.on'); return on ? on.closest('.ng').dataset.g : '';
  }
  function mark() {
    var r = P().S.route || {}, g = current(); openOnly(g);
    $('nav').querySelectorAll('.ng[data-g] > .ngh').forEach(function (h) { var me = h.parentElement.dataset.g; h.classList.toggle('on', r.v === 'cat' && r.g === me); h.setAttribute('aria-expanded', me === g ? 'true' : 'false'); });
    var c = $('crumb'); if (c) { var back = r.v !== 'cat' && g; c.classList.toggle('ct-back', !!back); c.dataset.cat = back ? g : ''; if (back) { c.setAttribute('role', 'button'); c.tabIndex = 0; c.title = 'Back to ' + g; } else { c.removeAttribute('role'); c.removeAttribute('tabindex'); c.removeAttribute('title'); } }
  }
  function setup() {
    var nav = $('nav'); if (!nav || !P() || !P().S.sess) return;
    /* staff: the few common screens under Administration and System move to Reports & Help */
    var rh = group('Reports & Help'), box = rh && rh.querySelector('.items > div');
    if (box && !P().S.sess.user.admin) ['Administration', 'System'].forEach(function (g) {
      var x = group(g); if (!x || rows(x).some(function (b) { return b.dataset.k; })) return;
      rows(x).forEach(function (b) { box.appendChild(b); });
    });
    nav.querySelectorAll('.ng[data-g]').forEach(function (ng) {
      if (!rows(ng).length) { ng.remove(); return; }
      var h = ng.querySelector('.ngh'), g = ng.dataset.g; if (!h || h.dataset.cat) return;
      h.dataset.cat = '1';
      /* same order in the menu as on the page */
      var pos = {}; (CATS[g] ? CATS[g][2] : []).forEach(function (st) { st[1].forEach(function (id) { pos[id] = Object.keys(pos).length + 1; }); });
      rows(ng).map(function (b, i) { return { b: b, p: pos[idOf(b)] || 900 + i }; }).sort(function (a, b) { return a.p - b.p; }).forEach(function (x) { x.b.parentNode.appendChild(x.b); });
      h.innerHTML = '<span class="ct-n">' + P().icon((CATS[g] || ['box'])[0], 19) + esc(g) + '</span>' + P().icon('chev', 14);
      h.onclick = function () { P().closeSide(); P().go({ v: 'cat', g: g }); };
    });
    mark();
  }

  /* ================= live figures for a category page (pure functions, tested) ================= */
  function num(v) { var x = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function ymd(d) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(d || ''); return m ? m[1] : ''; }
  function plus(d, k) { var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function many(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function cnt(l, f) { return l.filter(f).length; }
  function sum(l, k) { return l.reduce(function (s, r) { return s + num(r[k]); }, 0); }
  function owed(l) { return l.filter(function (b) { return num(b.balance) > 0 && !/^(Rejected|Cancelled|Paid)$/.test(b.status || ''); }); }
  var CLOSED = /Verified|Closed|Completed|Done|Cancelled|Rejected|Resolved/;
  var OPENPO = /^(Approved|Sent to Vendor|Partially Received)$/;
  /* one line under a module: [text, tone]. tone: bad, warn, ok or '' */
  function stat(k, l, t, dateField) {
    if (!l) return null;
    var is = function (re) { return function (r) { return re.test(r.status || ''); }; }, mon = t.slice(0, 7);
    var first = function (a) { for (var i = 0; i < a.length; i++) if (a[i][0]) return [a[i][0] + ' ' + a[i][1], a[i][2]]; return null; }, x = null;
    if (k === 'pr') x = first([[cnt(l, is(/^Submitted$/)), 'to approve', 'warn'], [cnt(l, function (r) { return r.status === 'Approved' && !r.poRef; }), 'to order', 'warn']]);
    else if (k === 'vq') x = first([[cnt(l, is(/^Active$/)), 'active', '']]);
    else if (k === 'quotes') x = first([[cnt(l, is(/^Open$/)), 'open', 'warn']]);
    else if (k === 'po') x = first([[cnt(l, is(/^Pending/)), 'to approve', 'warn'], [cnt(l, is(OPENPO)), 'to receive', '']]);
    else if (k === 'bills') x = first([[cnt(owed(l), function (r) { return ymd(r.dueDate) && ymd(r.dueDate) < t; }), 'late', 'bad'], [cnt(l, is(/^Pending/)), 'to verify', 'warn'], [owed(l).length, 'to pay', '']]);
    else if (k === 'payments') x = first([[cnt(l, is(/^Requested$/)), 'to approve', 'warn'], [cnt(l, is(/^Approved$/)), 'to pay', 'warn']]);
    else if (k === 'clientbills') x = first([[owed(l).length, 'to receive', '']]);
    else if (k === 'expenses') x = first([[cnt(l, is(/^Submitted$/)), 'to approve', 'warn'], [cnt(l, is(/^Approved$/)), 'to pay', 'warn']]);
    else if (k === 'dsr') { var n = cnt(l, function (r) { return ymd(r.date) === t; }); x = n ? [n + ' today', 'ok'] : ['None today', 'warn']; }
    else if (k === 'tasks') x = first([[cnt(l, function (r) { return !CLOSED.test(r.status || '') && ymd(r.due) && ymd(r.due) < t; }), 'overdue', 'bad'], [cnt(l, function (r) { return !CLOSED.test(r.status || ''); }), 'open', '']]);
    else if (k === 'machinery') x = first([[cnt(l, is(/Breakdown|Repair|Missing/)), 'under repair', 'bad']]);
    else if (k === 'maintenance') x = first([[cnt(l, function (r) { return !CLOSED.test(r.status || ''); }), 'open', 'warn']]);
    else if (k === 'projects') x = first([[cnt(l, function (r) { return (r.pstatus || 'Active') === 'Active'; }), 'active', '']]);
    else if (k === 'users') x = first([[cnt(l, function (r) { return r.active !== 'No'; }), 'active', '']]);
    else if (/^(approvals|leaves|transfers)$/.test(k)) x = first([[cnt(l, is(/^Pending/)), 'waiting', 'warn']]);
    if (x) return x;
    if (dateField) { var m = cnt(l, function (r) { return ymd(r[dateField]).slice(0, 7) === mon; }); if (m) return [m + ' this month', '']; }
    return l.length ? [l.length + ' in all', ''] : null;
  }
  /* headline figures: [label, value, small line, tone, module to open]. value: number, or {m: rupees} */
  function heads(g, L, t) {
    var o = [], add = function (a, b, c, d, e) { o.push([a, b, c || '', d || '', e]); };
    if (g === 'Accounts') {
      if (L.bills) { var w = owed(L.bills), lt = w.filter(function (b) { return ymd(b.dueDate) && ymd(b.dueDate) < t; }); add('To pay', { m: sum(w, 'balance') }, many(w.length, 'bill'), '', 'bills'); add('Late', { m: sum(lt, 'balance') }, many(lt.length, 'bill'), lt.length ? 'bad' : '', 'bills'); }
      if (L.payments) { var p = L.payments.filter(function (x) { return x.status === 'Paid' && ymd(x.date).slice(0, 7) === t.slice(0, 7); }); add('Paid this month', { m: sum(p, 'amount') }, many(p.length, 'payment'), '', 'payments'); }
      if (L.clientbills) { var c = owed(L.clientbills); add('To receive', { m: sum(c, 'balance') }, many(c.length, 'invoice'), '', 'clientbills'); }
    } else if (g === 'Procurement') {
      if (L.pr) add('Indents to order', cnt(L.pr, function (r) { return r.status === 'Approved' && !r.poRef; }), 'approved, no order yet', '', 'pr');
      if (L.po) { var op = L.po.filter(function (r) { return OPENPO.test(r.status || ''); }), la = op.filter(function (r) { return ymd(r.deliveryDate) && ymd(r.deliveryDate) < t; });
        add('Orders to approve', cnt(L.po, function (r) { return /^Pending/.test(r.status || ''); }), 'waiting', '', 'po'); add('Material to come', op.length, 'open orders', '', 'po'); add('Late material', la.length, 'past the promised date', la.length ? 'bad' : '', 'po'); }
    } else if (g === 'Workspace') {
      if (L.approvals) add('Notes to approve', cnt(L.approvals, function (r) { return /^Pending/.test(r.status || ''); }), 'waiting', '', 'approvals');
      if (L.tasks) { var ot = L.tasks.filter(function (r) { return !CLOSED.test(r.status || ''); }), od = cnt(ot, function (r) { return ymd(r.due) && ymd(r.due) < t; }); add('Open tasks', ot.length, od ? od + ' overdue' : 'none overdue', od ? 'bad' : '', 'tasks'); }
      if (L.dsr) { var d = L.dsr.filter(function (r) { return ymd(r.date) === t; }); add('Site reports today', d.length, 'received', '', 'dsr'); add('Manpower today', sum(d, 'manpower'), 'from today\'s reports', '', 'dsr'); }
    } else {
      var mth = function (k, lb, f) { if (L[k]) add(lb, cnt(L[k], function (r) { return ymd(r[f || 'date']).slice(0, 7) === t.slice(0, 7); }), 'this month', '', k); }, all = function (k, lb, s, f) { if (L[k]) add(lb, f ? cnt(L[k], f) : L[k].length, s, '', k); };
      if (g === 'Communication') { mth('notices', 'Notices'); mth('meetings', 'Meetings'); all('decisions', 'Decisions open', 'not closed', function (r) { return !CLOSED.test(r.status || ''); }); }
      if (g === 'Materials') { all('matitems', 'Materials', 'in the register'); mth('matmoves', 'Movements'); mth('dc', 'Challans'); }
      if (g === 'Office Admin') {
        if (L.machinery) { var mb = cnt(L.machinery, function (r) { return /Breakdown|Repair|Missing/.test(r.status || ''); }); add('Machines', L.machinery.length, mb ? mb + ' under repair' : 'all working', mb ? 'bad' : '', 'machinery'); }
        all('maintenance', 'Repairs open', 'not finished', function (r) { return !CLOSED.test(r.status || ''); }); all('assets', 'Assets', 'in the register'); mth('visitors', 'Visitors');
      }
      if (g === 'Administration') { all('users', 'Active staff', 'can sign in', function (r) { return r.active !== 'No'; }); all('projects', 'Active sites', 'projects running', function (r) { return (r.pstatus || 'Active') === 'Active'; }); all('departments', 'Departments', 'in the company'); }
    }
    return o;
  }
  /* newest entries across the category */
  function recent(L, ents) {
    var a = [];
    ents.forEach(function (e) { if (!e.dateField || !L[e.key]) return; L[e.key].forEach(function (r) { var d = ymd(r[e.dateField]); if (d && r.id) a.push({ k: e.key, id: r.id, d: d, t: r.subject || r.title || r.vendor || r.employee || r.project || r.party || r.name || r.item || r.client || String(r.purpose || '').slice(0, 60) || e.single || e.title, w: e.single || e.title, m: num(r.total) || num(r.net) || num(r.amount), s: r.status || '' }); }); });
    return a.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : String(y.id).localeCompare(String(x.id)); }).slice(0, 6);
  }
  window.PE_CATX = { stat: stat, heads: heads, recent: recent };

  /* header picture of each category (pictures already used in the app) */
  var ART = { 'Procurement': 'truck', 'Workspace': 'site', 'Materials': 'load', 'Accounts': 'port', 'Communication': 'night', 'Office Admin': 'yard', 'Administration': 'site', 'Reports & Help': 'port', 'System': 'night' };
  var last = null;
  /* no empty holes: pick the columns for the width, then widen the first card of a row where needed */
  function lay(gr) {
    if (!gr) return; var w = gr.clientWidth, k = gr.children, n = k.length; if (!w || !n) return;
    var c = Math.max(2, Math.min(4, Math.floor((w + 12) / 232))); if (n < c) c = n; if (n > c && c === 4 && n % 4 === 1 && n % 3 !== 1) c = 3;
    var hole = (c - n % c) % c; gr.style.gridTemplateColumns = 'repeat(' + c + ',minmax(0,1fr))';
    for (var i = 0; i < n; i++) k[i].style.gridColumn = c > 1 && i % (c - 1) === 0 && i / (c - 1) < hole ? 'span 2' : '';
  }
  window.addEventListener('resize', function () { lay(last); });
  function rs(v) { v = num(v); return v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : v >= 1e5 ? '₹' + (v / 1e5).toFixed(2) + ' L' : '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function page(v, r) {
    var g = r.g, ng = group(g);
    if (!ng || !rows(ng).length) { P().setTitle('Not available', ''); v.innerHTML = '<div class="empty"><b>Nothing here for your login</b>Ask your Super Admin if you need this section.</div>'; return; }
    var c = CATS[g] || ['box', '', []], left = {}, order = [];
    rows(ng).forEach(function (b) { left[idOf(b)] = b; order.push(idOf(b)); });
    P().setTitle(g, 'Category');
    var card = function (id, sn, tag) {
      var b = left[id]; delete left[id];
      var e = b.dataset.k ? P().ent(b.dataset.k) : null, svg = b.querySelector('svg'), n = b.querySelector('.ct');
      var cn = n && n.style.display !== 'none' && n.textContent ? '<em class="ct-c">' + esc(n.textContent) + '</em>' : '';
      return '<div class="ct-m c' + (sn % 5) + '"><button class="ct-o" data-id="' + esc(id) + '"><span class="ct-i">' + (svg ? svg.outerHTML : '') + '</span>' + (e ? '<span class="ct-st" data-st="' + esc(b.dataset.k) + '"></span>' : '') + '<span class="ct-t"><b>' + esc(label(b)) + cn + '</b><small>' + esc(ABOUT[id] || '') + '</small></span><span class="ct-g">' + esc(tag) + '</span></button>' +
        (e && e.canCreate ? '<button class="ct-new" data-new="' + esc(b.dataset.k) + '" title="New ' + esc(String(e.single || e.title).toLowerCase()) + '" aria-label="New ' + esc(e.single || e.title) + '">' + P().icon('plus', 16) + 'New</button>' : '') + '</div>';
    };
    var html = '', step = 0;
    c[2].concat([['More', order]]).forEach(function (s, si) {
      var ids = s[1].filter(function (id) { return left[id]; }); if (!ids.length) return;
      var tag = s[0].charAt(0) === '#' ? 'Step ' + (++step) + ': ' + s[0].slice(1) : s[0]; html += ids.map(function (id) { return card(id, si, tag); }).join('');
    });
    v.innerHTML = '<div class="cp"><header class="cp-h' + ' art-' + (ART[g] || 'port') + '"><div class="cp-t"><span>' + P().icon(c[0], 24) + '</span><div><h2>' + esc(g) + '</h2><p>' + esc(c[1]) + '</p></div></div><div class="cp-k" id="cpK"></div></header><div id="cpB"></div><div class="cp-g"><div class="ct-w" id="ctW">' + html + '</div><aside class="cp-r" id="cpR"></aside></div></div>';
    v.querySelectorAll('.ct-o').forEach(function (x) { x.onclick = function () { var id = x.dataset.id; P().go(id.indexOf('v:') === 0 ? { v: id.slice(2) } : { v: 'list', k: id }); }; });
    v.querySelectorAll('.ct-new').forEach(function (x) { x.onclick = function () { P().openForm(x.dataset.new); }; });
    last = $('ctW'); lay(last); mark(); if (g === 'System' || g === 'Reports & Help') side(v, g); fill(v, g, order.filter(function (id) { return id.indexOf('v:') !== 0; }));
  }
  /* System and Reports have no records of their own: show the server status, or the reports themselves */
  function side(v, g) {
    var put = function (h) { $('cpR').innerHTML = h; v.querySelector('.cp-g').classList.add('two'); lay(last); };
    if (g === 'Reports & Help') {
      var R = window.PE_REPORTS ? window.PE_REPORTS() : []; if (!R.length) return;
      $('cpR').innerHTML = ('<section class="cp-p cp-wide"><h3>Open a report</h3>' + R.map(function (r) { return '<button class="cp-i" data-r="' + esc(r.k) + '"><span><b>' + esc(r.t) + '</b><small>' + esc(r.d) + '</small></span></button>'; }).join('') + '</section>');
      v.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { P().go({ v: 'report', r: b.dataset.r }); }; }); return;
    }
    if (!P().S.sess.user.admin) return;
    P().call('getSystemStatus', P().S.token).then(function (d) {
      if (!d || !d.backup || !document.body.contains(v) || P().S.route.g !== 'System') return;
      var bk = d.backup.last, at = bk && String(bk.at || ''), day = ymd(at), old = !day || day < plus(P().S.sess.today, -1), er = (d.errors || {}).count7 || 0, se = ((d.security || {}).sessions) || [], H = [];
      if (d.health) H.push(['Data health', d.health.score + ' / 100', 'ERP Health score', d.health.score < 60 ? 'bad' : '', 'health']);
      H.push(['Last backup', day ? P().fdate(day).slice(0, 6) : at || 'None', old ? 'Check the nightly backup' : 'Runs every night', old ? 'bad' : '', 'sys'], ['App errors', String(er), 'in 7 days', '', 'sys'], ['Signed in now', String(se.length), 'people', '', 'sys']);
      $('cpK').innerHTML = H.map(function (h) { return '<button class="' + h[3] + '" data-v="' + h[4] + '"><span>' + esc(h[0]) + '</span><b>' + esc(h[1]) + '</b><small>' + esc(h[2]) + '</small></button>'; }).join('');
      $('cpK').querySelectorAll('button').forEach(function (b) { b.onclick = function () { P().go({ v: b.dataset.v }); }; });
      if (se.length) put('<section class="cp-p"><h3>Signed in now</h3>' + se.slice(0, 9).map(function (x) { return '<div class="cp-u"><i>' + esc(P().initials(x.name)) + '</i><b>' + esc(x.name) + '</b>' + (x.count > 1 ? '<small>' + x.count + ' devices</small>' : '') + '</div>'; }).join('') + '</section>');
    }).catch(function () { });
  }
  function fill(v, g, keys) {
    var D = window.PE_DESK; if (!D || !D.rows || !keys.length) return;
    var t = P().S.sess.today, deskKeys = D.KEYS.filter(function (k) { return P().ent(k); }), wantDesk = keys.some(function (k) { return D.KEYS.indexOf(k) > -1 && k !== 'projects'; });
    Promise.all([Promise.all(keys.map(D.rows)), wantDesk ? D.load(deskKeys) : null]).then(function (a) {
      if (!document.body.contains(v) || P().S.route.v !== 'cat' || P().S.route.g !== g) return;
      var L = {}; keys.forEach(function (k, i) { L[k] = a[0][i]; });
      v.querySelectorAll('[data-st]').forEach(function (x) { var e = P().ent(x.dataset.st), s = stat(e.key, L[e.key], t, e.dateField); if (s) { x.textContent = s[0]; x.className = 'ct-st ' + s[1]; } });
      /* headline figures */
      var H = heads(g, L, t);
      if (H.length) $('cpK').innerHTML = H.map(function (h) { return '<button class="' + h[3] + '" data-k="' + h[4] + '"><span>' + esc(h[0]) + '</span><b>' + (h[1] && h[1].m != null ? rs(h[1].m) : num(h[1]).toLocaleString('en-IN')) + '</b><small>' + esc(h[2]) + '</small></button>'; }).join('');
      $('cpK').querySelectorAll('button').forEach(function (b) { b.onclick = function () { P().go({ v: 'list', k: b.dataset.k }); }; });
      /* Accounts: where the money to pay stands */
      if (g === 'Accounts' && L.bills) {
        var w = owed(L.bills), p = [0, 0, 0, 0], in7 = plus(t, 7); w.forEach(function (b) { var d = ymd(b.dueDate); p[!d ? 3 : d < t ? 0 : d <= in7 ? 1 : 2] += num(b.balance); });
        var tot = p[0] + p[1] + p[2] + p[3], N = [['Late', 'l'], ['Due in 7 days', 's'], ['Due later', 'n'], ['No due date', 'x']];
        if (tot > 0) $('cpB').innerHTML = '<section class="cp-b"><h3>Money to pay <b>' + rs(tot) + '</b></h3><div class="cp-bar" role="img" aria-label="' + esc(N.map(function (n, i) { return p[i] ? n[0] + ' ' + rs(p[i]) : ''; }).filter(Boolean).join(', ')) + '">' + p.map(function (x, i) { return x ? '<i class="' + N[i][1] + '" style="flex-grow:' + (x / tot * 100).toFixed(2) + '"></i>' : ''; }).join('') + '</div><ul>' + p.map(function (x, i) { return x ? '<li><i class="' + N[i][1] + '"></i>' + N[i][0] + ' <b>' + rs(x) + '</b></li>' : ''; }).join('') + '</ul></section>';
      }
      /* first to do + latest entries */
      var todo = a[1] ? D.scan(a[1], t).filter(function (x) { return keys.indexOf(x.key) > -1; }) : [], me = P().S.sess.user.name;
      if (L.tasks) todo = L.tasks.filter(function (x) { return x.assignedTo === me && !CLOSED.test(x.status || '') && ymd(x.due) && ymd(x.due) < t; }).map(function (x) { return { key: 'tasks', id: x.id, title: x.title, why: 'Your task was due on ' + P().fdate(ymd(x.due)), amt: 0, sev: 3 }; }).concat(todo);
      var rc = recent(L, keys.map(function (k) { return P().ent(k); })), h = '';
      if (todo.length) h += '<section class="cp-p"><h3>First to do <em>' + todo.length + '</em></h3>' + todo.slice(0, 4).map(function (x) { return '<button class="cp-i s' + x.sev + '" data-k="' + x.key + '" data-id="' + esc(x.id) + '"><span><b>' + esc(x.title || x.id) + '</b><small>' + esc(x.why) + '</small></span>' + (x.amt ? '<strong>' + rs(x.amt) + '</strong>' : '') + '</button>'; }).join('') + (todo.length > 4 ? '<button class="cp-a" id="cpAll">See all in Action Desk</button>' : '') + '</section>';
      if (rc.length) h += '<section class="cp-p"><h3>Latest entries</h3>' + rc.map(function (x) { return '<button class="cp-i" data-k="' + x.k + '" data-id="' + esc(x.id) + '"><span><b>' + esc(x.t) + '</b><small>' + esc(x.w + ' · ' + P().fdate(x.d) + (x.s ? ' · ' + x.s : '')) + '</small></span>' + (x.m ? '<strong>' + rs(x.m) + '</strong>' : '') + '</button>'; }).join('') + '</section>';
      if (h) { $('cpR').innerHTML = h; v.querySelector('.cp-g').classList.add('two'); lay(last); }
      v.querySelectorAll('.cp-i').forEach(function (b) { b.onclick = function () { if (b.dataset.id) P().openDetail(b.dataset.k, b.dataset.id); else P().go({ v: 'list', k: b.dataset.k }); }; });
      if ($('cpAll')) $('cpAll').onclick = function () { P().go({ v: 'desk' }); };
    }).catch(function () { });
  }
  window.PE_VIEWS = window.PE_VIEWS || {}; window.PE_VIEWS.cat = page;

  var prev = window.PE_NAV;
  window.PE_NAV = function () { if (prev) try { prev(); } catch (x) { } try { hideRates(); setup(); } catch (x) { } };
  window.PE_CATS = { setup: setup, mark: function () { try { if (P() && P().S.sess) mark(); } catch (x) { } } };
  function back(e) { var c = e.target.closest && e.target.closest('#crumb.ct-back'); if (c && c.dataset.cat) P().go({ v: 'cat', g: c.dataset.cat }); }
  document.addEventListener('click', back);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') back(e); });

  /* ---------------- Users & Access: Site Engineer in one tap ----------------
     The server gives access in packs (Procurement, Accounts, Office). A site engineer needs no pack:
     every staff login already has site reports, safety, photos, indents, transfers, challans, expenses and leave. */
  window.PE_ACCESS = function (F, setField) {
    if (!F || F.key !== 'users' || !P().S.sess.user.admin) return;
    var box = $('pane').querySelector('.fgrid .multi[data-k="modules"]'); if (!box || box.parentElement.querySelector('.ct-preset')) return;
    var d = document.createElement('div'); d.className = 'ct-preset';
    d.innerHTML = '<button type="button" class="btn soft sm">' + P().icon('site', 15) + 'Set as Site Engineer</button><span class="note">Site work only: site reports, safety, photos, indents, transfers, challans, repairs, expenses, leave. Orders, quotations, bills and payments stay hidden.</span>';
    box.parentElement.insertBefore(d, box);
    d.querySelector('button').onclick = function () {
      box.querySelectorAll('input').forEach(function (i) { i.checked = false; }); F.rec.modules = '';
      setField('role', 'Staff'); setField('prAccess', 'Yes'); setField('dailyReport', 'Yes');
      P().toast('Set for site work. Check and save.');
    };
  };
  /* last purchase rate and vendor are for the purchase team */
  var ITEM_HIDE = { lastRate: 1, lastVendor: 1, lastPo: 1, lastDate: 1 };
  function hideRates() {
    var e = P().ent('items'); if (!e || e.perm !== false || e.ratesHidden) return; e.ratesHidden = 1;
    e.fields = e.fields.filter(function (f) { return !ITEM_HIDE[f.k]; }); e.list = e.list.filter(function (k) { return !ITEM_HIDE[k]; });
  }
})();
