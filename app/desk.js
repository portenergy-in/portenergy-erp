/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - ACTION DESK (Dec 2026)
   1. Action Desk page: what is stuck, what is late, which money needs a second look
   2. Money guard: warns before a bill, payment or approval note is entered twice (and shows it to the approver)
   3. Track line on every purchase record: Indent > Comparison > Order > Received > Bill > Paid
   Reads only the lists the signed-in person can already open. It never changes data and never blocks: the person decides.
   Loaded BEFORE app.js. */
(function () {
  'use strict';
  var P = function () { return window.PE; };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
  function ymd(d) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(d || ''); return m ? m[1] : ''; }
  /* whole days from a to b (positive when b is later) */
  function days(a, b) { a = ymd(a); b = ymd(b); if (!a || !b) return null; return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5); }
  function same(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
  function billKey(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''); }
  function eq(a, b) { return Math.abs(n(a) - n(b)) < 1; }
  function inr(v) { return '₹' + n(v).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function pl(c, w) { return c + ' ' + w + (c === 1 ? '' : 's'); }
  function fd(d) { return P() && P().fdate ? P().fdate(ymd(d)) : ymd(d); }

  /* ================= 1. MONEY GUARD (pure functions) ================= */
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var TOPIC = [['rent', /\brent(al|als)?\b/], ['electricity', /\belectric(ity|al)?\b|\beb\b|power bill/], ['internet', /\binternet\b|\bbroadband\b|\bwi-?fi\b/], ['water', /\bwater\b/], ['salary', /\bsalar(y|ies)\b|\bwages?\b/], ['diesel', /\bdiesel\b|\bfuel\b|\bpetrol\b/], ['travel', /\btravel\b|\bticket\b|\bflight\b/], ['insurance', /\binsurance\b/], ['advance', /\badvance\b/], ['telephone', /\bphone\b|\bmobile\b|\brecharge\b/]];
  /* month + topic written in a subject: "Request For Office Rent Nov-2026" -> {t:'rent', m:'2026-11'} */
  function subj(s) {
    s = ' ' + String(s || '').toLowerCase() + ' ';
    var t = '', m = ''; TOPIC.some(function (x) { if (x[1].test(s)) { t = x[0]; return true; } return false; });
    var a = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-\/.,']*((?:20)?\d{2})\b/.exec(s);
    if (a) m = (a[2].length === 2 ? '20' + a[2] : a[2]) + '-' + ('0' + (MON.indexOf(a[1]) + 1)).slice(-2);
    return { t: t, m: m };
  }
  var dead = /Rejected|Cancelled/;
  /* returns [{id, why, strong}] of records that look like r */
  function twins(key, r, list, selfId) {
    var out = [];
    (list || []).forEach(function (x) {
      if (!x || (selfId && x.id === selfId) || dead.test(x.status || '')) return;
      var gap, w = '', strong = false;
      if (key === 'bills') {
        if (!r.vendor || !same(x.vendor, r.vendor)) return;
        gap = days(x.billDate, r.billDate); gap = gap == null ? 999 : Math.abs(gap);
        var ta = n(r.total) || n(r.taxable) + n(r.cgst) + n(r.sgst) + n(r.igst), tb = n(x.total) || n(x.taxable) + n(x.cgst) + n(x.sgst) + n(x.igst);
        if (billKey(r.billNo) && billKey(x.billNo) === billKey(r.billNo) && gap < 300) { w = 'same invoice number ' + x.billNo; strong = true; }
        else if (ta > 0 && eq(ta, tb) && gap <= 20) w = 'same vendor and same amount ' + inr(tb) + ', invoice ' + x.billNo;
      } else if (key === 'payments') {
        if (!r.vendor || !same(x.vendor, r.vendor) || !(n(r.amount) > 0) || !eq(x.amount, r.amount)) return;
        if (r.billRef && x.billRef && r.billRef !== x.billRef) return;
        gap = days(x.date, r.date); gap = gap == null ? 999 : Math.abs(gap);
        if (r.billRef && r.billRef === x.billRef) { w = 'same bill ' + x.billRef + ' and same amount ' + inr(x.amount); strong = true; }
        else if (gap <= 20) w = 'same vendor and same amount ' + inr(x.amount) + ' on ' + fd(x.date);
      } else if (key === 'approvals') {
        var a = subj(r.subject), b = subj(x.subject); gap = days(x.date, r.date); gap = gap == null ? 999 : Math.abs(gap);
        if (a.t && a.t === b.t && a.m && a.m === b.m) { w = 'same ' + a.t + ' for the same month' + (n(x.amount) ? ', ' + inr(x.amount) : ''); strong = true; }
        else if (n(r.amount) > 0 && eq(r.amount, x.amount) && gap <= 20 && (!a.m || !b.m || a.m === b.m) && a.t === b.t && a.t) w = 'same ' + a.t + ' amount ' + inr(x.amount);
        else if (String(r.subject || '').trim().length > 8 && same(r.subject, x.subject) && gap <= 60 && (!n(r.amount) || !n(x.amount) || eq(r.amount, x.amount))) w = 'same subject';
      }
      if (w) out.push({ id: x.id, why: w, strong: strong, status: x.status || '', date: x.billDate || x.date || '' });
    });
    return out;
  }

  /* ================= 2. WHAT NEEDS ACTION (pure function) ================= */
  /* d: {pr, quotes, vq, po, grn, bills, payments, approvals, clientbills, dsr, projects}; a list the person cannot open is null */
  function scan(d, t) {
    var L = [], add = function (g, key, r, title, why, o) { o = o || {}; L.push({ g: g, key: key, id: r.id, title: title, why: why, amt: n(o.amt), late: o.late || 0, sev: o.sev || 1, who: o.who || '' }); };
    var po = d.po || [], bills = d.bills || [], pays = d.payments || [], grn = (d.grn || []).filter(function (x) { return x.status === 'Posted'; });
    var isPo = function (p, ref) { return ref && (ref === p.id || (p.docNo && ref === p.docNo)); };
    /* --- money: possible double entries (each pair once) --- */
    [['bills', bills, 'Vendor bill'], ['payments', pays, 'Payment'], ['approvals', d.approvals || [], 'Approval note']].forEach(function (z) {
      var seen = {}, live = z[1].filter(function (x) { return !dead.test(x.status || ''); });
      live.forEach(function (r) {
        if (seen[r.id]) return;
        if (Math.abs(days(r.billDate || r.date, t) || 0) > 120) return;
        var tw = twins(z[0], r, live, r.id); if (!tw.length) return;
        tw.forEach(function (x) { seen[x.id] = 1; });
        add('money', z[0], r, (r.vendor || r.subject || z[2]), 'Possible double: ' + tw[0].id + ' has the ' + tw[0].why, { amt: r.total || r.amount || r.net, sev: tw[0].strong ? 3 : 2 });
      });
    });
    bills.forEach(function (b) {
      if (dead.test(b.status || '')) return;
      var out = pays.filter(function (p) { return p.billRef === b.id && !dead.test(p.status || ''); }).reduce(function (s, p) { return s + n(p.amount); }, 0);
      if (n(b.net) > 0 && out > n(b.net) + 1) add('money', 'bills', b, b.vendor, 'Payments entered ' + inr(out) + ', bill is only ' + inr(b.net), { amt: out - n(b.net), sev: 3 });
    });
    po.forEach(function (p) {
      if (/Cancelled|Rejected|Draft/.test(p.status || '') || !(n(p.total) > 0)) return;
      var bl = bills.filter(function (b) { return isPo(p, b.poRef) && !dead.test(b.status || ''); }), tot = bl.reduce(function (s, b) { return s + n(b.total); }, 0);
      if (tot > n(p.total) + 1) add('money', 'po', p, p.vendor, 'Billed ' + inr(tot) + ', order is only ' + inr(p.total), { amt: tot - n(p.total), sev: 3 });
    });
    /* --- payments due --- */
    bills.forEach(function (b) {
      if (dead.test(b.status || '') || b.status === 'Paid' || !(n(b.balance) > 0) || !ymd(b.dueDate)) return;
      var l = days(b.dueDate, t);
      if (l > 0) add('pay', 'bills', b, b.vendor, 'Invoice ' + (b.billNo || b.id) + ' was due on ' + fd(b.dueDate), { amt: b.balance, late: l, sev: l > 30 ? 3 : 2 });
      else if (l >= -7) add('pay', 'bills', b, b.vendor, 'Invoice ' + (b.billNo || b.id) + ' is due ' + (l === 0 ? 'today' : 'on ' + fd(b.dueDate)), { amt: b.balance, sev: 1 });
    });
    pays.forEach(function (p) { if (p.status === 'Approved') add('pay', 'payments', p, p.vendor, 'Payment approved, not marked as paid', { amt: p.amount, late: Math.max(0, days(p.date, t) || 0), sev: 2 }); });
    /* --- purchase work that is waiting --- */
    (d.pr || []).forEach(function (r) {
      var over = ymd(r.requiredBy) ? days(r.requiredBy, t) : null, age = days(r.date, t) || 0, what = String(r.purpose || '').split('\n')[0].slice(0, 70) || r.project || 'Indent';
      if (r.status === 'Approved' && !r.poRef && age >= 2) add('stuck', 'pr', r, what, 'Indent approved, order not made' + (over > 0 ? '. Needed by ' + fd(r.requiredBy) : ''), { late: over > 0 ? over : age, sev: over > 0 ? 3 : 2, who: r.requestedBy });
      else if (r.status === 'Submitted' && age >= 2) add('stuck', 'pr', r, what, 'Indent waiting for approval', { late: age, sev: 2, who: r.requestedBy });
    });
    po.forEach(function (p) {
      var age = days(p.date, t) || 0, dl = ymd(p.deliveryDate) ? days(p.deliveryDate, t) : null;
      if (/^Pending/.test(p.status || '')) { if (age >= 2) add('stuck', 'po', p, p.vendor, 'Order ' + String(p.status).replace(/^Pending/, 'waiting for'), { amt: p.total, late: age, sev: 2 }); return; }
      if (!/^(Approved|Sent to Vendor|Partially Received)$/.test(p.status || '')) return;
      if (dl > 0) add('stuck', 'po', p, p.vendor, 'Material is late. Promised on ' + fd(p.deliveryDate) + (n(p.receivedPct) ? ', ' + Math.round(n(p.receivedPct)) + '% received' : ''), { amt: p.total, late: dl, sev: dl > 7 ? 3 : 2 });
      else if (p.status === 'Approved' && age >= 1) add('stuck', 'po', p, p.vendor, 'Order approved, not sent to vendor', { amt: p.total, late: age, sev: 2 });
    });
    if (d.bills) po.forEach(function (p) {
      var g = grn.filter(function (x) { return isPo(p, x.poRef); }); if (!g.length || /Cancelled|Closed/.test(p.status || '')) return;
      if (bills.some(function (b) { return isPo(p, b.poRef) && b.status !== 'Rejected'; })) return;
      var last = g.map(function (x) { return ymd(x.date); }).sort().pop(), l = days(last, t);
      if (l >= 7) add('stuck', 'po', p, p.vendor, 'Material received on ' + fd(last) + ', no bill entered', { amt: p.total, late: l, sev: 1 });
    });
    bills.forEach(function (b) {
      var age = days(b.billDate, t) || 0;
      if (b.status === 'Pending Verification' && age >= 3) add('stuck', 'bills', b, b.vendor, 'Invoice ' + (b.billNo || '') + ' waiting to be verified', { amt: b.net, late: age, sev: 2 });
      else if (b.status === 'On Hold') add('stuck', 'bills', b, b.vendor, 'Invoice ' + (b.billNo || '') + ' is on hold', { amt: b.balance || b.net, late: age, sev: 1 });
    });
    (d.vq || []).forEach(function (q) {
      if (q.status !== 'Active' || !ymd(q.validTill)) return; var l = days(t, q.validTill);
      if (l >= 0 && l <= 5) add('stuck', 'vq', q, q.vendor, 'Quotation price is valid only till ' + fd(q.validTill), { amt: q.total, sev: 2 });
    });
    /* --- sites that stopped reporting --- */
    if (d.dsr && d.projects) {
      var last = {}; d.dsr.forEach(function (r) { var x = ymd(r.date); if (r.project && x && (!last[r.project] || x > last[r.project])) last[r.project] = x; });
      d.projects.forEach(function (p) {
        if ((p.pstatus || 'Active') !== 'Active' || !last[p.name]) return; var l = days(last[p.name], t);
        if (l >= 2 && l <= 45) add('site', 'dsr', { id: '' }, p.name, 'Last site report was on ' + fd(last[p.name]), { late: l, sev: l > 4 ? 3 : 2, who: p.manager });
      });
    }
    L.sort(function (a, b) { return b.sev - a.sev || (b.g === 'money') - (a.g === 'money') || b.late - a.late || b.amt - a.amt; });
    return L;
  }

  /* ================= 3. TRACK LINE (pure function) ================= */
  var STEPS = [['pr', 'Indent'], ['quotes', 'Comparison'], ['po', 'Order'], ['grn', 'Received'], ['bills', 'Bill'], ['payments', 'Paid']];
  function track(key, r, d) {
    var g = { pr: [], quotes: [], po: [], grn: [], bills: [], payments: [] }, by = function (k, id) { return (d[k] || []).filter(function (x) { return id && (x.id === id || (x.docNo && x.docNo === id)); })[0]; };
    var put = function (k, x) { if (x && x.id && !g[k].some(function (y) { return y.id === x.id; })) g[k].push(x); }, isPo = function (p, ref) { return ref && (ref === p.id || (p.docNo && ref === p.docNo)); };
    put(key, r);
    if (key === 'payments') put('bills', by('bills', r.billRef));
    if (key === 'grn') put('po', by('po', r.poRef));
    g.bills.slice().forEach(function (b) { put('po', by('po', b.poRef)); });
    if (key === 'quotes' || key === 'pr') (d.po || []).forEach(function (p) { if (dead.test(p.status || '')) return; if (key === 'quotes' ? p.qcRef === r.id : (p.prRef === r.id || isPo(p, r.poRef))) put('po', p); });
    g.po.slice().forEach(function (p) {
      put('quotes', by('quotes', p.qcRef)); put('pr', by('pr', p.prRef));
      (d.grn || []).forEach(function (x) { if (isPo(p, x.poRef) && x.status === 'Posted') put('grn', x); });
      (d.bills || []).forEach(function (x) { if (isPo(p, x.poRef) && !dead.test(x.status || '')) put('bills', x); });
    });
    if (key === 'pr') (d.quotes || []).forEach(function (q) { if (q.prRef === r.id) put('quotes', q); });
    g.quotes.slice().forEach(function (q) { put('pr', by('pr', q.prRef)); });
    g.bills.slice().forEach(function (b) { (d.payments || []).forEach(function (x) { if (x.billRef === b.id && !dead.test(x.status || '')) put('payments', x); }); });
    var far = -1;
    var st = STEPS.map(function (s, i) {
      var k = s[0], x = g[k], o = { k: k, l: s[1], n: x.length, rec: x[0] || null, open: d[k] !== null, state: 'none', sub: '' };
      if (!x.length) return o;
      far = i; o.state = 'done'; var f = x[x.length - 1];
      if (k === 'po') { var p = x[0]; if (/^(Draft|Pending|Amendment|Rejected)/.test(p.status || '')) o.state = 'now'; o.sub = p.status; }
      else if (k === 'pr') { if (!/Approved|PO Created/.test(f.status || '')) o.state = 'now'; o.sub = f.status; }
      else if (k === 'quotes') { o.sub = f.status; if (f.status === 'Open' && !g.po.length) o.state = 'now'; }
      else if (k === 'grn') { var pc = g.po[0] ? n(g.po[0].receivedPct) : 0; o.sub = pc ? Math.round(pc) + '% received' : (x.length > 1 ? pl(x.length, 'receipt') : fd(f.date)); if (pc && pc < 99.5) o.state = 'now'; }
      else if (k === 'bills') { o.sub = x.length > 1 ? pl(x.length, 'bill') : f.status; if (/Pending|Hold/.test(f.status || '')) o.state = 'now'; }
      else if (k === 'payments') { var paid = x.filter(function (z) { return z.status === 'Paid'; }).reduce(function (s2, z) { return s2 + n(z.amount); }, 0), due = g.bills.reduce(function (s2, z) { return s2 + n(z.net); }, 0); o.sub = paid ? inr(paid) + ' paid' : f.status; if (!paid || paid < due - 1) o.state = 'now'; }
      return o;
    });
    /* a comparison or indent that was never made is optional, not missing work */
    st.forEach(function (o, i) { if (o.state === 'none') o.state = i < far ? 'skip' : (i === far + 1 && !st.some(function (z) { return z.state === 'now'; }) ? 'next' : 'none'); });
    return st;
  }
  window.PE_DESK = { scan: scan, twins: twins, track: track, subj: subj, days: days };

  /* ================= data for the signed-in person ================= */
  var KEYS = ['pr', 'quotes', 'vq', 'po', 'grn', 'bills', 'payments', 'approvals', 'dsr', 'projects'];
  function rows(k) {
    if (!P().ent(k)) return Promise.resolve(null);
    var S = P().S; if (S.cache[k]) return Promise.resolve(S.cache[k]);
    return P().call('listRecords', S.token, k).then(function (r) { S.cache[k] = r.rows; S.total[k] = r.total; return r.rows; }).catch(function () { return null; });
  }
  function load(ks) { return Promise.all(ks.map(function (k) { return k === 'dsr' && P().ent(k) && !P().ent(k).all ? null : rows(k); /* own reports alone cannot tell that a site is silent */ })).then(function (a) { var d = {}; KEYS.forEach(function (k) { d[k] = null; }); ks.forEach(function (k, i) { d[k] = a[i]; }); return d; }); }
  window.PE_DESK.rows = rows; window.PE_DESK.load = load; window.PE_DESK.KEYS = KEYS;
  function day() { return P().S.sess ? P().S.sess.today : new Date().toISOString().slice(0, 10); }

  /* ================= Action Desk page ================= */
  var GR = [['money', 'Check before you pay', 'These look entered twice or higher than they should be. Open and check.', 'shield'], ['pay', 'Payments due', 'Late bills, and bills due in the next 7 days.', 'rupee'], ['stuck', 'Purchase work waiting', 'Orders, material and bills that are not moving.', 'cart'], ['site', 'Sites without a report', 'No daily site report for 2 days or more.', 'clipboard']];
  function row(x) {
    return '<button class="dk-r s' + x.sev + '" data-k="' + x.key + '" data-id="' + esc(x.id) + '"><span class="dk-t"><b>' + esc(x.title || x.id) + '</b><span>' + esc(x.why) + '</span>' + (x.id || x.who ? '<small>' + esc([x.id, x.who].filter(Boolean).join(' · ')) + '</small>' : '') + '</span>' +
      '<span class="dk-e">' + (x.amt ? '<b>' + inr(x.amt) + '</b>' : '') + (x.late ? '<em>' + pl(x.late, 'day') + (x.g === 'site' ? '' : x.g === 'pay' && x.key === 'bills' || /late|Needed/.test(x.why) ? ' late' : ' waiting') + '</em>' : '') + '</span></button>';
  }
  function brief(L) {
    var c = function (g) { return L.filter(function (x) { return x.g === g; }); }, late = c('pay').filter(function (x) { return x.key === 'bills' && x.late; }), soon = c('pay').filter(function (x) { return x.key === 'bills' && !x.late; });
    var sum = function (a) { return inr(a.reduce(function (s, x) { return s + x.amt; }, 0)); }, o = ['*Port Energy - ' + fd(day()) + '*'];
    if (late.length) o.push('Late bills: ' + late.length + ' (' + sum(late) + ')');
    if (soon.length) o.push('Due in 7 days: ' + soon.length + ' (' + sum(soon) + ')');
    if (c('money').length) o.push('Check before paying: ' + c('money').length);
    if (c('stuck').length) o.push('Purchase work waiting: ' + c('stuck').length);
    if (c('site').length) o.push('Sites without report: ' + c('site').map(function (x) { return x.title + ' (' + pl(x.late, 'day') + ')'; }).join(', '));
    var top = L.filter(function (x) { return x.sev === 3; }).slice(0, 5);
    if (top.length) o.push('', '*First to do*'), top.forEach(function (x, i) { o.push((i + 1) + '. ' + x.title + ' - ' + x.why + (x.amt ? ' - ' + inr(x.amt) : '')); });
    if (o.length === 1) o.push('Nothing is waiting. All clear.');
    return o.join('\n');
  }
  function page(v) {
    P().setTitle('Action Desk', 'What needs action now'); P().skeleton(v, 6);
    load(KEYS).then(function (d) {
      if (P().S.route.v !== 'desk') return;
      var L = scan(d, day()); badge(L);
      var h = '<div class="lhero"><span class="lh-ic">' + P().icon('target', 24) + '</span><div class="lh-tx"><h2>Action Desk</h2><p>' + (L.length ? '<b>' + L.length + '</b> to look at · ' + L.filter(function (x) { return x.sev === 3; }).length + ' urgent' : 'Nothing is waiting') + '</p></div><button class="btn dk-wa" id="dkWa">Share summary</button></div>';
      if (!L.length) h += '<div class="empty"><b>All clear</b>No late payment, no waiting work and nothing entered twice.</div>';
      GR.forEach(function (g) {
        var a = L.filter(function (x) { return x.g === g[0]; }); if (!a.length) return;
        var t = g[0] === 'pay' ? a.reduce(function (s, x) { return s + (x.key === 'bills' ? x.amt : 0); }, 0) : 0;
        h += '<section class="dk-s"><h3>' + P().icon(g[3], 18) + esc(g[1]) + ' <span class="dk-n">' + a.length + '</span>' + (t ? '<span class="dk-sum">' + inr(t) + '</span>' : '') + '</h3><p class="note">' + esc(g[2]) + '</p><div class="dk-l">' + a.slice(0, 6).map(row).join('') + '</div>' + (a.length > 6 ? '<div class="dk-l dk-x" hidden>' + a.slice(6).map(row).join('') + '</div><button class="btn ghost sm" data-more>Show ' + (a.length - 6) + ' more</button>' : '') + '</section>';
      });
      v.innerHTML = h;
      v.querySelectorAll('.dk-r').forEach(function (b) { b.onclick = function () { if (b.dataset.id) P().openDetail(b.dataset.k, b.dataset.id); else P().go({ v: 'list', k: b.dataset.k }); }; });
      v.querySelectorAll('[data-more]').forEach(function (b) { b.onclick = function () { b.previousElementSibling.hidden = false; b.remove(); }; });
      $('dkWa').onclick = function () {
        P().modal('<h3>Share today\'s summary</h3><p class="note">Internal use only. It has vendor names and amounts. You choose the person in WhatsApp.</p><textarea class="in" id="dkTx" rows="11" style="margin-top:10px">' + esc(brief(L)) + '</textarea><div class="mfoot"><button class="btn soft" data-close>Cancel</button><button class="btn soft" id="dkCp">Copy</button><button class="btn primary" id="dkGo">Open WhatsApp</button></div>');
        $('dkCp').onclick = function () { navigator.clipboard.writeText($('dkTx').value).then(function () { P().toast('Copied.'); }, function () { $('dkTx').select(); }); };
        $('dkGo').onclick = function () { window.open('https://wa.me/?text=' + encodeURIComponent($('dkTx').value), '_blank', 'noopener'); P().closeModal(); };
      };
    });
  }
  window.PE_VIEWS = window.PE_VIEWS || {}; window.PE_VIEWS.desk = page;

  /* ================= menu row, badge and home strip ================= */
  var lastL = null;
  function useful() { return KEYS.some(function (k) { return k !== 'approvals' && k !== 'projects' && P().ent(k); }); }
  function badge(L) { lastL = L; var c = $('dkCt'), u = L.filter(function (x) { return x.sev === 3; }).length; if (c) { c.style.display = u ? '' : 'none'; c.textContent = u; } strip(); }
  function strip() {
    var hx = document.querySelector('.view .hx'), old = $('dkStrip'); if (!hx || !lastL) return; if (old) old.remove(); if (!lastL.length) return;
    var u = lastL.filter(function (x) { return x.sev === 3; }), f = (u.length ? u : lastL)[0], b = document.createElement('button');
    b.id = 'dkStrip'; b.className = 'dk-strip' + (u.length ? ' bad' : ''); b.type = 'button';
    b.innerHTML = '<span class="dk-si">' + P().icon('target', 22) + '</span><span class="dk-st"><b>' + (u.length ? u.length + ' urgent, ' : '') + pl(lastL.length, 'thing') + ' to look at</b><span>' + esc(f.title + ': ' + f.why) + '</span></span><span class="dk-sg">Open Action Desk</span>';
    b.onclick = function () { P().go({ v: 'desk' }); };
    var k = hx.querySelector('.hx-k'); hx.insertBefore(b, k || hx.children[1] || null);
  }
  var tm = null;
  function refresh() { clearTimeout(tm); tm = setTimeout(function () { if (!P() || !P().S.sess || !useful()) return; load(KEYS).then(function (d) { if (P().S.sess) badge(scan(d, day())); }).catch(function () { }); }, 2600); }
  var prev = window.PE_NAV;
  window.PE_NAV = function () {
    if (prev) try { prev(); } catch (x) { }
    try {
      if (!useful()) return;
      var ref = $('nav').querySelector('.ni[data-v="inbox"]'); if (!ref || $('nav').querySelector('[data-v="desk"]')) return;
      var b = document.createElement('button'); b.className = 'ni'; b.dataset.v = 'desk'; b.innerHTML = P().icon('target') + 'Action Desk<span class="ct" id="dkCt" style="display:none"></span>';
      ref.parentNode.insertBefore(b, ref.nextSibling); b.onclick = function () { P().closeSide(); P().go({ v: 'desk' }); };
      P().markNav(); refresh();
    } catch (x) { }
  };
  var c0 = $('content');
  if (c0) new MutationObserver(function () { if (lastL && document.querySelector('.view .hx') && !$('dkStrip') && lastL.length) strip(); }).observe(c0, { childList: true, subtree: true });

  /* ================= track line + warning on an open record ================= */
  window.PE_DETAIL = function (e, r) {
    var body = document.querySelector('#pane .dbody .db'); if (!body) return;
    if (/^(pr|quotes|po|grn|bills|payments)$/.test(e.key)) load(STEPS.map(function (s) { return s[0]; })).then(function (d) {
      if (!document.body.contains(body) || body.querySelector('.tk')) return;
      var st = track(e.key, r, d), nx = { quotes: 'Compare or order', po: 'Make the order', grn: 'Waiting for material', bills: 'Waiting for bill', payments: 'Waiting for payment' };
      var w = document.createElement('div'); w.className = 'sec tk'; w.setAttribute('role', 'list'); w.setAttribute('aria-label', 'Purchase progress');
      w.innerHTML = st.filter(function (s) { return s.open; }).map(function (s) {
        var me = s.k === e.key, sub = s.state === 'next' ? nx[s.k] : s.state === 'skip' ? 'Not used' : s.sub, tag = s.rec && !me ? 'button' : 'div';
        return '<' + tag + ' role="listitem" class="tk-s ' + s.state + (me ? ' tk-me' : '') + '"' + (tag === 'button' ? ' data-tk="' + s.k + '" data-id="' + esc(s.rec.id) + '" title="Open ' + esc(s.rec.id) + '"' : '') + '><i>' + (s.state === 'done' ? P().icon('check', 14) : '') + '</i><b>' + esc(s.l) + '</b><small>' + esc(sub || '') + '</small></' + tag + '>';
      }).join('');
      var ac = body.querySelector('.acts'); body.insertBefore(w, ac ? ac.nextSibling : body.firstChild);
      w.querySelectorAll('[data-tk]').forEach(function (b) { b.onclick = function () { P().openDetail(b.dataset.tk, b.dataset.id); }; });
    }).catch(function () { });
    if (/^(bills|payments|approvals)$/.test(e.key) && !dead.test(r.status || '')) rows(e.key).then(function (l) {
      if (!document.body.contains(body) || body.querySelector('.dk-w')) return;
      var tw = twins(e.key, r, l || [], r.id); if (!tw.length) return;
      var w = document.createElement('div'); w.className = 'dk-w'; w.innerHTML = P().icon('warn', 20) + '<div><b>Check before approving or paying</b>' + tw.slice(0, 3).map(function (x) { return '<p>' + esc(x.id) + ' (' + esc(x.status) + ') has the ' + esc(x.why) + '. <button class="dk-a" data-id="' + esc(x.id) + '">Open it</button></p>'; }).join('') + '</div>';
      body.insertBefore(w, body.firstChild);
      w.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { P().openDetail(e.key, b.dataset.id); }; });
    }).catch(function () { });
  };

  /* approvals list: a doubtful item is opened for review, not approved in one tap */
  window.PE_INBOX = function (el) {
    ['approvals', 'bills', 'payments'].forEach(function (k) {
      var rs = Array.prototype.filter.call(el.querySelectorAll('[data-id]'), function (r) { return r.dataset.k === k; }); if (!rs.length) return;
      rows(k).then(function (l) {
        rs.forEach(function (r) {
          var x = (l || []).filter(function (y) { return y.id === r.dataset.id; })[0]; if (!x || r.querySelector('.dk-i')) return;
          var tw = twins(k, x, l, x.id); if (!tw.length) return;
          var h = document.createElement('div'); h.className = 'dk-i'; h.textContent = 'Possible double: ' + tw[0].id + ' has the ' + tw[0].why; (r.querySelector('.vql-m') || r.querySelector('.t') || r).appendChild(h);
          var b = r.querySelector('button[data-act]'); if (b) { b.removeAttribute('data-act'); b.className = 'btn soft sm'; b.textContent = 'Review'; }
        });
      }).catch(function () { });
    });
  };

  /* ================= before save: ask once if it looks entered already ================= */
  window.PE_GUARD = function (F, go) {
    if (!/^(bills|payments|approvals)$/.test(F.key) || F.guardOk) return false;
    var l = P().S.cache[F.key]; if (!l) return false;
    var tw = twins(F.key, F.rec, l, F.id); if (!tw.length) return false;
    P().modal('<h3>This may be entered already</h3>' + tw.slice(0, 3).map(function (x) { return '<div class="dk-w">' + P().icon('warn', 20) + '<div><b>' + esc(x.id) + ' · ' + esc(x.status) + '</b><p>It has the ' + esc(x.why) + '.</p></div></div>'; }).join('') + '<p class="note">Save only if this is a different one.</p><div class="mfoot"><button class="btn soft" id="dkYes">It is different, save</button><button class="btn primary" data-close>Go back and check</button></div>');
    $('dkYes').onclick = function () { F.guardOk = true; P().closeModal(); go(); };
    return true;
  };
  var prevOpen = window.PE_FORM_OPEN;
  window.PE_FORM_OPEN = function (key, F, isNew, setField) { if (prevOpen) try { prevOpen(key, F, isNew, setField); } catch (x) { } if (/^(bills|payments|approvals)$/.test(key)) rows(key).catch(function () { }); };
})();
