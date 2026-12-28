/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - category pages (Dec 2026)
   - the menu shows only what the signed-in person has access to (no locked rows)
   - tap a category: a page opens with only that category's modules, in working order
   - Users & Access: one tap ticks the usual Site Engineer modules (admin still reviews and saves)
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
    'Office Admin': ['laptop', 'Machines, stock and office logs', [['Machines and assets', ['machinery', 'assets', 'maintenance']], ['Office stock', ['stock', 'stockmoves']], ['Logs', ['visitors', 'vehicles', 'photos']]]],
    'Administration': ['org', 'People, departments and sites', [['People', ['users', 'departments', 'v:org']], ['Sites', ['projects']]]],
    'Reports & Help': ['ledger', 'Reports, status and user guide', [['Reports', ['v:reports', 'v:matstatus', 'v:mysheets']], ['Team', ['v:myteam', 'v:org']], ['Help', ['v:help', 'v:whatsnew']]]],
    'System': ['server', 'Settings and app updates', [['Updates and team', ['v:whatsnew', 'v:myteam']], ['Health', ['v:health', 'v:sys']], ['Mail and sheets', ['v:mailcfg', 'v:mailsw', 'v:dsheets']], ['People settings', ['v:uphotos', 'v:greet', 'v:repacl', 'v:bookser']]]]
  };
  var ABOUT = {
    dsr: 'Work done, manpower and photos', tbt: 'Safety talk and attendance', transfers: 'Send material between store and site', approvals: 'Ask for approval on office matters', tasks: 'Work given to you or by you', leaves: 'Apply for leave or permission',
    notices: 'Circulars and announcements', meetings: 'Minutes and action points', decisions: 'MD decisions and deadlines', 'v:chat': 'Message your team', 'v:polls': 'Ask and vote',
    pr: 'Ask for material (indent)', vq: 'Quotations received from vendors', quotes: 'See the lowest vendor', po: 'Orders to vendors', grn: 'Enter material received', vendors: 'Vendor details', items: 'Items, units and HSN',
    bills: 'Vendor invoices', payments: 'Paid and to be paid', 'v:ledger': 'Account of one vendor', 'v:ageing': 'How long bills are pending', clientbills: 'Invoices to clients', pettycash: 'Cash in and out', vouchers: 'Cash and advance slips', expenses: 'Claim your expenses',
    matitems: 'All material and balance', matmoves: 'Issue, return and receipt', dc: 'Delivery challans', machinery: 'Machines and hours', assets: 'Laptops, tools and more', maintenance: 'Report a repair', stock: 'Balance in office store', stockmoves: 'Add or issue stock', visitors: 'Who visited', vehicles: 'Trips and kilometres', photos: 'Upload from phone',
    users: 'Who can open what', departments: 'Department list', projects: 'Project and site list', 'v:org': 'Who reports to whom', 'v:reports': 'View and print reports', 'v:matstatus': 'Material position on one screen', 'v:help': 'How to use the app', 'v:mysheets': 'Sheets shared with you',
    'v:whatsnew': 'What changed in the app', 'v:myteam': 'People you work with', 'v:health': 'Check data quality', 'v:sys': 'Backups and server status', 'v:mailcfg': 'Daily report mail', 'v:mailsw': 'Which mails go out', 'v:dsheets': 'Google sheets by department', 'v:uphotos': 'Staff photos', 'v:greet': 'Birthday and festival cards', 'v:repacl': 'Who can see reports', 'v:bookser': 'Voucher and book numbers'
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

  function page(v, r) {
    var g = r.g, ng = group(g);
    if (!ng || !rows(ng).length) { P().setTitle('Not available', ''); v.innerHTML = '<div class="empty"><b>Nothing here for your login</b>Ask your Super Admin if you need this section.</div>'; return; }
    var c = CATS[g] || ['box', '', []], left = {}, order = [];
    rows(ng).forEach(function (b) { left[idOf(b)] = b; order.push(idOf(b)); });
    P().setTitle(g, 'Category');
    var card = function (id) {
      var b = left[id]; delete left[id];
      var e = b.dataset.k ? P().ent(b.dataset.k) : null, svg = b.querySelector('svg'), n = b.querySelector('.ct');
      var cnt = n && n.style.display !== 'none' && n.textContent ? '<em class="ct-c">' + esc(n.textContent) + '</em>' : '';
      return '<div class="ct-m"><button class="ct-o" data-id="' + esc(id) + '"><span class="ct-i">' + (svg ? svg.outerHTML : '') + '</span><span class="ct-t"><b>' + esc(label(b)) + cnt + '</b>' + (ABOUT[id] ? '<small>' + esc(ABOUT[id]) + '</small>' : '') + '</span></button>' +
        (e && e.canCreate ? '<button class="ct-new" data-new="' + esc(b.dataset.k) + '" aria-label="New ' + esc(e.single || e.title) + '">' + P().icon('plus', 15) + 'New</button>' : '') + '</div>';
    };
    var html = '', n = order.length, step = 0;
    c[2].concat([['More', order]]).forEach(function (s) {
      var ids = s[1].filter(function (id) { return left[id]; }); if (!ids.length) return;
      html += '<section class="ct-s"><h3>' + esc(s[0].charAt(0) === '#' ? (++step) + '. ' + s[0].slice(1) : s[0]) + '</h3><div class="ct-g">' + ids.map(card).join('') + '</div></section>';
    });
    v.innerHTML = '<div class="lhero"><span class="lh-ic">' + P().icon(c[0], 24) + '</span><div class="lh-tx"><h2>' + esc(g) + '</h2><p>' + esc(c[1]) + (c[1] ? ' · ' : '') + '<b>' + n + '</b> for you</p></div></div><div class="ct-w">' + html + '</div>';
    v.querySelectorAll('.ct-o').forEach(function (x) { x.onclick = function () { var id = x.dataset.id; P().go(id.indexOf('v:') === 0 ? { v: id.slice(2) } : { v: 'list', k: id }); }; });
    v.querySelectorAll('.ct-new').forEach(function (x) { x.onclick = function () { P().openForm(x.dataset.new); }; });
    mark();
  }
  window.PE_VIEWS = window.PE_VIEWS || {}; window.PE_VIEWS.cat = page;

  var prev = window.PE_NAV;
  window.PE_NAV = function () { if (prev) try { prev(); } catch (x) { } try { setup(); } catch (x) { } };
  window.PE_CATS = { setup: setup, mark: function () { try { if (P() && P().S.sess) mark(); } catch (x) { } } };
  function back(e) { var c = e.target.closest && e.target.closest('#crumb.ct-back'); if (c && c.dataset.cat) P().go({ v: 'cat', g: c.dataset.cat }); }
  document.addEventListener('click', back);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') back(e); });

  /* ---------------- Users & Access: usual Site Engineer modules in one tap ---------------- */
  var SITE = ['dsr', 'tbt', 'photos', 'tasks', 'pr', 'grn', 'transfers', 'dc', 'machinery', 'maintenance', 'vehicles', 'leaves', 'expenses', 'notices'];
  function nm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function siteOpts(box) {
    var want = {}; SITE.forEach(function (k) { want[nm(k)] = 1; var e = P().ent(k); if (e) { want[nm(e.title)] = 1; want[nm(e.single)] = 1; } });
    return Array.prototype.filter.call(box.querySelectorAll('input'), function (i) { return want[nm(i.value)]; });
  }
  window.PE_ACCESS = function (key) {
    if (key !== 'users' || !P().S.sess.user.admin) return;
    $('pane').querySelectorAll('.fgrid .multi[data-k]').forEach(function (box) {
      if (box.parentElement.querySelector('.ct-preset')) return;
      var ok = siteOpts(box); if (ok.length < 4) return;
      var d = document.createElement('div'); d.className = 'ct-preset';
      d.innerHTML = '<button type="button" class="btn soft sm">' + P().icon('site', 15) + 'Site Engineer access</button><span class="note">Ticks the usual site modules only. Check, then save.</span>';
      box.parentElement.insertBefore(d, box);
      d.querySelector('button').onclick = function () {
        box.querySelectorAll('input').forEach(function (i) { i.checked = ok.indexOf(i) > -1; });
        ok[0].dispatchEvent(new Event('change', { bubbles: true }));
        P().toast(ok.length + ' site modules ticked. Check and save.');
      };
    });
  };
})();
