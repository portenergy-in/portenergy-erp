/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - OFFICE FILES: find a paper file by cupboard, row and position (Dec 2026)
   - the cupboard is drawn as it stands: row 1 on top, files from left to right, in the colour of the real file
   - search by file name, year, month, company or colour; small spelling mistakes are fine
   - the list comes from the server module "officefiles". No file name is kept in this code. Loaded BEFORE app.js. */
(function () {
  'use strict';
  var P = function () { return window.PE; }, KEY = 'officefiles';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function str(v) { return String(v == null ? '' : v).trim(); }

  /* ================= place (pure) ================= */
  var MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function ord(n) { var a = n % 100, b = n % 10; return n + (a > 10 && a < 14 ? 'th' : b === 1 ? 'st' : b === 2 ? 'nd' : b === 3 ? 'rd' : 'th'); }
  function rackName(r) { r = str(r); return !r ? 'No cupboard' : /rack|cupboard|almirah|shelf|room|table|locker/i.test(r) ? r : r + ' Rack'; }
  function posText(p) { p = str(p); return /^\d+$/.test(p) ? ord(+p) + ' from left' : p; }
  function place(x) { var s = str(x.shelf), p = posText(x.position); return { rack: rackName(x.rack), row: s ? 'Row ' + s : '', pos: p, full: s && p }; }
  function placeText(x) { var p = place(x); return [p.rack, p.row || 'row not noted', p.pos || 'position not noted'].join(', '); }
  /* left to right: numbers, then described places as entered, then "from right" */
  function sortKey(x, i) {
    var p = str(x.position).toLowerCase(), m;
    if (/^\d+$/.test(p)) return [0, +p, i];
    if ((m = /(\d+)\s*(?:st|nd|rd|th)?\s*from\s*(?:the\s*)?right/.exec(p))) return [2, -m[1], i];
    if (/last|right end/.test(p)) return [2, -1, i];
    return [p ? 1 : 3, 0, i];
  }
  function shelves(list, rack) {
    var S = {}, idx = list.filter(function (x) { return str(x.rack) === rack; }).slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id), 'en', { numeric: true }); });
    idx.forEach(function (x, i) { var s = str(x.shelf); (S[s] = S[s] || []).push({ x: x, k: sortKey(x, i) }); });
    return Object.keys(S).sort(function (a, b) { return !a ? 1 : !b ? -1 : a - b || a.localeCompare(b); }).map(function (s) {
      return { row: s, files: S[s].sort(function (a, b) { return a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2]; }).map(function (z) { return z.x; }) };
    });
  }
  function racks(list) { var c = {}; list.forEach(function (x) { var r = str(x.rack); c[r] = (c[r] || 0) + 1; }); return Object.keys(c).sort(function (a, b) { return a.localeCompare(b, 'en', { numeric: true }); }).map(function (r) { return { r: r, n: c[r] }; }); }
  function company(c) { c = str(c); return /^(dspt|ds port ?tech)$/i.test(c) ? 'DS Port Tech' : /^(pepl|port energy)$/i.test(c) ? 'Port Energy' : /^not on label$|^-$/i.test(c) ? '' : c; }

  /* ================= search (pure) ================= */
  var SAME = [['bill', 'bills', 'invoice', 'invoices'], ['gst', 'gstr', 'gstr-3b'], ['pf', 'epf', 'epfo', 'provident'], ['po', 'purchase order'], ['dc', 'delivery challan', 'challan'], ['tc', 'test certificate'], ['expense', 'expenses', 'exp'], ['quotation', 'quote', 'quotations'], ['staff', 'employee', 'salary'], ['vehicle', 'car', 'bike'], ['ticket', 'tickets', 'travel'], ['bank', 'statement'], ['wo', 'work order'], ['register', 'book']];
  var SKIP = /^(files?|the|a|of|for|in|la|le|enga|engaya|iruku|irukku|irukunu|where|is|my|our|and|to|from|cupboard|rack|year|month|fy|ku|oda|venum|thedu|find)$/;
  function months(t) {
    var f = [], re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g, m, s = str(t).toLowerCase(); while ((m = re.exec(s))) f.push({ i: MON.map(function (x) { return x.slice(0, 3); }).indexOf(m[1]), e: re.lastIndex });
    var out = {}; f.forEach(function (x, k) { out[x.i] = 1; var n = f[k + 1]; if (n && /\bto\b|-|–/.test(s.slice(x.e, n.e - 3).replace(/[-'’]\s*\d+/g, ''))) for (var j = x.i, g = 0; j !== n.i && g < 12; g++) { j = (j + 1) % 12; out[j] = 1; } }); return Object.keys(out).map(function (i) { return MON[i]; });
  }
  function years(t) {
    var s = str(t), out = {}, m, re = /\b(20\d\d)\s*-\s*(\d\d)\b/g; while ((m = re.exec(s))) { out[m[1]] = out[m[1].slice(0, 2) + m[2]] = out[m[1] + '-' + m[1].slice(0, 2) + m[2]] = out[m[1].slice(2) + '-' + m[2]] = 1; }
    if ((m = /\b(20\d\d)\s*to\s*(20\d\d)\b/.exec(s))) for (var y = +m[1]; y <= +m[2]; y++) out[y] = 1;
    (s.match(/\b20\d\d\b/g) || []).forEach(function (q) { out[q] = 1; }); return Object.keys(out);
  }
  function index(x) {
    var t = [x.name, x.name, company(x.company), x.company === 'Not on label' ? '' : x.company, x.fy, years(x.fy).join(' '), x.period, months(x.period).join(' '), x.fileNo, x.spot, x.words, rackName(x.rack), str(x.shelf) ? 'row' + x.shelf : ''].join(' ').toLowerCase();
    SAME.forEach(function (g) { if (g.some(function (w) { return new RegExp('(^|[^a-z])' + w + '($|[^a-z])').test(t); })) t += ' ' + g.join(' '); });
    return { t: t, w: t.split(/[^a-z0-9]+/).filter(Boolean), n: ' ' + str(x.name).toLowerCase() + ' ', r: str(x.remarks).toLowerCase() };
  }
  function near(a, b, max) {   /* spelling distance, stops early */
    if (Math.abs(a.length - b.length) > max) return false; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0], lo = p[0] = i; for (j = 1; j <= b.length; j++) { var o = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = o; if (p[j] < lo) lo = p[j]; } if (lo > max) return false; }
    return p[b.length] <= max;
  }
  function score(ix, q) {
    if (/^\d+-\d+$/.test(q)) return ix.t.indexOf(q) > -1 ? 5 : 0;
    if (ix.w.indexOf(q) > -1) return ix.n.indexOf(q) > -1 ? 9 : 5;
    if (q.length > 1 && ix.w.some(function (w) { return w.indexOf(q) === 0; })) return ix.n.indexOf(' ' + q) > -1 ? 7 : 4;
    if (q.length > 3 && ix.t.indexOf(q) > -1) return 2;
    if (q.length > 3 && !/\d/.test(q)) { var mx = q.length > 6 ? 2 : 1; if (ix.w.some(function (w) { return w.length > 3 && w[0] === q[0] && near(q, w, mx); })) return 1; }
    return q.length > 3 && ix.r.indexOf(q) > -1 ? .5 : 0;
  }
  function find(list, query) {
    var q = str(query).toLowerCase().replace(/\brow\s*(\d)/g, 'row$1').split(/[\s,\/]+/).map(function (s) { return s.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''); }).filter(function (s) { return s && !SKIP.test(s); }); if (!q.length) return [];
    return list.map(function (x, i) { var ix = index(x), s = 0; for (var k = 0; k < q.length; k++) { var a = score(ix, q[k]); if (!a) return null; s += a; } return { x: x, s: s, i: i }; }).filter(Boolean).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (z) { return z.x; });
  }
  /* colour of the real file, from "How to spot it" */
  function look(x) {
    var s = str(x.spot).toLowerCase().replace(/(red|blue|pink|green)( bold)? (writing|label|file no)/g, '').replace(/[a-z]+ (sabena|ajantha|aarav|abi|diamond) label/g, ''), C = [['maroon', '#7B1E34'], ['dark blue', '#1D3C86'], ['brown', '#5B3A25'], ['black', '#262B3A'], ['red', '#BE2632'], ['green', '#1D7A4C'], ['yellow', '#E0A400'], ['cream', '#D8C9A0'], ['pink', '#D94C86'], ['orange', '#D96B12'], ['blue', '#2A6FD0'], ['white', '#AEB9CF']], best = null;
    C.forEach(function (c) { var i = s.indexOf(c[0]); if (i > -1 && (!best || i < best[0] || (i === best[0] && c[0].length > best[2].length))) best = [i, c[1], c[0]]; });
    return { c: best ? best[1] : '#6A7796', thin: /thin|flat|register|pouch|folder/.test(s) };
  }

  /* ================= reading the Excel list in this browser ================= */
  function unzip(buf) {
    var d = new DataView(buf), n = buf.byteLength, e = -1, i; for (i = n - 22; i >= 0 && i > n - 66000; i--) if (d.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) return Promise.reject(new Error('This is not an Excel (.xlsx) file.'));
    var cnt = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true), F = {}, td = new TextDecoder();
    for (i = 0; i < cnt; i++) { var nl = d.getUint16(p + 28, true); F[td.decode(new Uint8Array(buf, p + 46, nl))] = { m: d.getUint16(p + 10, true), z: d.getUint32(p + 20, true), o: d.getUint32(p + 42, true) }; p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
    return Promise.resolve({ names: Object.keys(F), text: function (k) {
      var f = F[k]; if (!f) return Promise.resolve(''); var s = f.o + 30 + d.getUint16(f.o + 26, true) + d.getUint16(f.o + 28, true), raw = new Uint8Array(buf, s, f.z);
      if (!f.m) return Promise.resolve(td.decode(raw)); if (!window.DecompressionStream) return Promise.reject(new Error('Update your browser to import an Excel file.'));
      return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    } });
  }
  function xml(t) { return new DOMParser().parseFromString(t, 'application/xml'); }
  function tags(n, t) { return Array.prototype.slice.call(n.getElementsByTagNameNS('*', t)); }
  function readBook(buf) {
    return unzip(buf).then(function (z) {
      return Promise.all([z.text('xl/sharedStrings.xml'), Promise.all(z.names.filter(function (n) { return /^xl\/worksheets\/[^\/]+\.xml$/.test(n); }).map(z.text))]).then(function (a) {
        var ss = a[0] ? tags(xml(a[0]), 'si').map(function (s) { return tags(s, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }) : [];
        return a[1].map(function (t) { return tags(xml(t), 'row').map(function (r) { var o = []; tags(r, 'c').forEach(function (c) { var m = /^[A-Z]+/.exec(c.getAttribute('r') || ''), k = 0; if (!m) return; m[0].split('').forEach(function (h) { k = k * 26 + h.charCodeAt(0) - 64; }); var v = tags(c, 'v')[0], ty = c.getAttribute('t'); o[k - 1] = ty === 's' ? ss[+(v || {}).textContent] : ty === 'inlineStr' ? tags(c, 't').map(function (q) { return q.textContent; }).join('') : v ? v.textContent : ''; }); return o; }); });
      });
    });
  }
  var HEAD = { name: /^file name$/, rack: /^(rack|cupboard|cupboard \/ rack)$/, shelf: /^row$/, position: /^position$/, company: /^company$/, fy: /^(financial year|fy|year)$/, period: /^period$/, fileNo: /^file no\.?$/, spot: /^how to spot it$/, words: /^(extra|other) search words$/, labelOk: /^label( status)?$/, remarks: /^remarks$/ };
  function rowsOf(sheets) {
    var best = null; sheets.forEach(function (rows) {
      for (var i = 0; i < Math.min(rows.length, 15); i++) { var h = {}, r = rows[i] || []; for (var c = 0; c < r.length; c++) Object.keys(HEAD).forEach(function (k) { if (h[k] == null && HEAD[k].test(str(r[c]).toLowerCase())) h[k] = c; }); if (h.name != null && h.rack != null) { var n = Object.keys(h).length; if (!best || n > best.n) best = { n: n, h: h, rows: rows.slice(i + 1) }; break; } }
    });
    if (!best) return null;
    return best.rows.map(function (r) { var o = {}; Object.keys(HEAD).forEach(function (k) { var v = best.h[k] == null ? '' : str(r[best.h[k]]); o[k] = /^(fy|period)$/.test(k) ? v.replace(/ \((as written|end year blank|end month blank|end blank|overwritten)\)/g, '').trim() : v; }); o.position = o.position.replace(/^(\d+)(st|nd|rd|th)$/, '$1'); if (/^(not on label|-)$/i.test(o.company)) o.company = ''; o.remarks = o.remarks.replace(/\s*\bRow( and position)? not given yet\.?/gi, '').trim(); o.labelOk = /check/i.test(o.labelOk) ? 'Check' : 'Clear'; return o; }).filter(function (o) { return o.name && o.rack; });
  }
  function same(x) { return [x.rack, x.shelf, x.position, x.name, company(x.company), x.fy, x.period, x.fileNo].map(function (v) { return str(v).toLowerCase(); }).join('|'); }
  /* rows that are not in the app yet. Equal rows are counted, so two real copies are both kept */
  function fresh(rows, list) { var c = {}; list.forEach(function (x) { var k = same(x); c[k] = (c[k] || 0) + 1; }); return rows.filter(function (r) { var k = same(r); if (c[k]) { c[k]--; return false; } return true; }); }

  /* ================= page ================= */
  var U = { q: '', rack: null, sel: '' };
  function rowsNow() { return P().S.cache[KEY] || []; }
  function page(v) {
    var S = P().S, e = P().ent(KEY), can = !!e.canCreate; P().setTitle('Office Files', 'Which cupboard, row and position');
    v.innerHTML = '<div class="of"><div class="of-top"><label class="of-s">' + P().icon('search', 20) + '<input id="ofQ" type="search" autocomplete="off" placeholder="File name, year, month or company" aria-label="Find a file" value="' + esc(U.q) + '"></label><div class="of-a">' +
      (can ? '<button class="btn primary" id="ofNew">' + P().icon('plus', 16) + 'Add file</button>' : '') + '<button class="btn soft" id="ofPr">' + P().icon('print', 16) + 'Print list</button>' + (can ? '<button class="btn soft" id="ofIm">Import Excel</button>' : '') + '</div></div><div id="ofB"><div class="empty"><span class="spin"></span></div></div></div>';
    var qi = document.getElementById('ofQ'), t = 0;
    qi.oninput = function () { U.q = qi.value; clearTimeout(t); t = setTimeout(function () { pick(true); draw(); }, 90); };
    qi.onkeydown = function (ev) { if (ev.key === 'Enter') { var r = find(rowsNow(), U.q)[0]; if (r) { choose(r.id, true); qi.blur(); } } };
    if (can) { document.getElementById('ofNew').onclick = function () { P().openForm(KEY, null, U.rack ? { rack: U.rack } : null); }; document.getElementById('ofIm').onclick = chooseFile; chooser(); }
    document.getElementById('ofPr').onclick = printRack;
    var load = function () { return P().call('listRecords', S.token, KEY).then(function (r) { S.cache[KEY] = r.rows; S.total[KEY] = r.total; if (on()) { pick(); draw(); } }).catch(function (x) { if (on() && !rowsNow().length) document.getElementById('ofB').innerHTML = '<div class="empty"><b>Could not load the file list</b>' + esc(x.message) + '</div>'; }); };
    S.reloadList = load; S.redrawList = function () { if (on()) { pick(); draw(); } }; if (S.cache[KEY]) { pick(); draw(); } load(); if (window.innerWidth > 960) qi.focus({ preventScroll: true });
  }
  /* kept outside the page, so a refresh while the file window is open does not lose the chosen file */
  function chooser() { var f = document.getElementById('ofF'); if (f) return f; f = document.createElement('input'); f.type = 'file'; f.id = 'ofF'; f.accept = '.xlsx'; f.hidden = true; document.body.appendChild(f); f.onchange = function () { var x = f.files[0]; if (x) importFile(x).then(function () { f.value = ''; }); }; return f; }
  function chooseFile() { chooser().click(); }
  function on() { return !!document.getElementById('ofB'); }
  function pick(typed) {
    var L = rowsNow(), R = racks(L), hit = U.q ? find(L, U.q) : []; if (!R.some(function (r) { return r.r === U.rack; })) U.rack = R.length ? R[0].r : null;
    if (typed) { if (hit.length && !hit.some(function (x) { return str(x.rack) === U.rack; })) U.rack = str(hit[0].rack); U.sel = hit.length === 1 ? hit[0].id : hit.some(function (x) { return x.id === U.sel; }) ? U.sel : ''; }
  }
  function choose(id, go) { var x = rowsNow().filter(function (r) { return r.id === id; })[0]; if (!x) return; U.sel = id; U.rack = str(x.rack); draw(); if (go) { var b = document.querySelector('.of-f.on'); if (b) { b.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); } } }
  function card(x) {
    var p = place(x), e = P().ent(KEY), pairs = [['Company', company(x.company)], ['Year', x.fy], ['Period', x.period], ['File No.', x.fileNo], ['Looks like', x.spot]].filter(function (a) { return str(a[1]); });
    var ph = (x.photos || []).slice(0, 3).map(function (u) { var m = /\/d\/([^\/]+)/.exec(u); return m ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img loading="lazy" alt="Photo of the file" src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(m[1]) + '&sz=w300"></a>' : ''; }).join('');
    return '<section class="of-d"><button class="of-x" id="ofX" aria-label="Close">&times;</button><h3>' + esc(x.name) + '</h3><div class="of-p"><div><small>Cupboard</small><b>' + esc(p.rack) + '</b></div><div class="' + (p.row ? '' : 'no') + '"><small>Row (1 = top)</small><b>' + (p.row ? esc(str(x.shelf)) : 'Not noted') + '</b></div><div class="' + (p.pos ? '' : 'no') + '"><small>Position</small><b>' + esc(p.pos || 'Not noted') + '</b></div></div>' +
      (pairs.length ? '<dl>' + pairs.map(function (a) { return '<div><dt>' + a[0] + '</dt><dd>' + esc(a[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + (x.labelOk === 'Check' || str(x.remarks) ? '<p class="of-n' + (x.labelOk === 'Check' ? ' ck' : '') + '">' + (x.labelOk === 'Check' ? '<b>Check this label.</b> ' : '') + esc(x.remarks) + '</p>' : '') + (ph ? '<div class="of-ph">' + ph + '</div>' : '') +
      (e.canCreate ? '<button class="btn soft" id="ofEd">' + (p.full ? 'Edit or move this file' : 'Enter the row and position') + '</button>' : '') + '</section>';
  }
  function draw() {
    var B = document.getElementById('ofB'); if (!B) return; var L = rowsNow(), e = P().ent(KEY);
    if (!L.length) { B.innerHTML = '<div class="empty of-0"><b>No files in the list yet</b>' + (e.canCreate ? 'Choose your Office File Master List to add all files together.<br><button class="btn primary" id="ofIm2">Choose the Excel file</button>' : 'Ask the office team to add the file list.') + '</div>'; if (e.canCreate) document.getElementById('ofIm2').onclick = chooseFile; return; }
    var hit = U.q ? find(L, U.q) : [], on = {}, R = racks(L), any = U.q && find(L, U.q + '').length, sel = L.filter(function (x) { return x.id === U.sel; })[0]; hit.forEach(function (x) { on[x.id] = 1; });
    var tabs = '<div class="of-t" role="tablist">' + R.map(function (r) { var n = hit.filter(function (x) { return str(x.rack) === r.r; }).length; return '<button role="tab" aria-selected="' + (r.r === U.rack) + '" class="' + (r.r === U.rack ? 'on' : '') + '" data-r="' + esc(r.r) + '"><b>' + esc(rackName(r.r)) + '</b><span>' + (U.q ? n + ' found' : r.n + (r.n === 1 ? ' file' : ' files')) + '</span></button>'; }).join('') + '</div>';
    var cup = '<div class="of-c" role="tabpanel">' + shelves(L, U.rack).map(function (s) {
      var no = any && !s.files.some(function (x) { return on[x.id] || x.id === U.sel; });
      return '<div class="of-r' + (s.row ? '' : ' un') + (no ? ' none' : '') + '"><div class="of-l">' + (s.row ? '<b>Row ' + esc(s.row) + '</b>' + (no ? '<small>Not here</small>' : s.row === '1' ? '<small>Top</small>' : '') : '<b>Row not noted yet</b><small>Tap a file to enter its row and position</small>') + '</div><div class="of-sh">' + s.files.map(function (x) {
        var k = look(x), lab = x.name + ', ' + placeText(x), p = str(x.position), sub = [company(x.company) === 'DS Port Tech' ? 'DSPT' : company(x.company) === 'Port Energy' ? 'PEPL' : company(x.company), x.fy].filter(Boolean).join(' · ');
        return '<button class="of-f' + (k.thin ? ' thin' : '') + (any && !on[x.id] ? ' dim' : '') + (on[x.id] ? ' hit' : '') + (x.id === U.sel ? ' on' : '') + '" style="--c:' + k.c + '" data-id="' + esc(x.id) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '"><span class="of-lb"><b>' + esc(x.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><i>' + (/^\d+$/.test(p) ? p : p ? '•' : '?') + '</i>' + (x.labelOk === 'Check' ? '<u title="Label to be checked">!</u>' : '') + '</button>';
      }).join('') + '</div></div>';
    }).join('') + '</div>';
    var res = !U.q ? '' : hit.length ? '<section class="of-h"><h3>' + hit.length + (hit.length === 1 ? ' file found' : ' files found') + '</h3>' + hit.slice(0, 60).map(function (x) { var p = place(x); return '<button class="of-i' + (x.id === U.sel ? ' on' : '') + '" data-id="' + esc(x.id) + '"><span><b>' + esc(x.name) + '</b><small>' + esc([company(x.company), x.fy, x.period].filter(function (z) { return str(z); }).join(', ')) + '</small></span><em class="' + (p.full ? '' : 'no') + '">' + esc(p.rack) + '<strong>' + esc(p.row || 'Row not noted') + '</strong>' + esc(p.pos) + '</em></button>'; }).join('') + '</section>' : '<section class="of-h"><h3>No file matches "' + esc(U.q) + '"</h3><p>Try fewer words, for example only the file name or only the year.</p></section>';
    B.innerHTML = tabs + '<div class="of-g' + (sel || res ? ' two' : '') + '">' + cup + (sel || res ? '<aside class="of-side">' + (sel ? card(sel) : '') + res + '</aside>' : '') + '</div>';
    B.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { U.rack = b.dataset.r; if (sel && str(sel.rack) !== U.rack) U.sel = ''; draw(); }; });
    B.querySelectorAll('.of-f').forEach(function (b) { b.onclick = function () { U.sel = U.sel === b.dataset.id ? '' : b.dataset.id; var y = window.scrollY, sh = Array.prototype.map.call(B.querySelectorAll('.of-sh'), function (n) { return n.scrollLeft; }); draw(); B.querySelectorAll('.of-sh').forEach(function (n, i) { n.scrollLeft = sh[i] || 0; }); window.scrollTo(0, y); var f = B.querySelector('.of-f[data-id="' + (window.CSS ? CSS.escape(b.dataset.id) : b.dataset.id) + '"]'); if (f) f.focus({ preventScroll: true }); }; });
    B.querySelectorAll('.of-i').forEach(function (b) { b.onclick = function () { choose(b.dataset.id, true); }; });
    var X = document.getElementById('ofX'); if (X) X.onclick = function () { U.sel = ''; draw(); };
    var E = document.getElementById('ofEd'); if (E) E.onclick = function () { var b = E; P().busy(b, true, 'Opening'); P().call('getRecord', P().S.token, KEY, sel.id).then(function (g) { P().openForm(KEY, g.rec); }).catch(P().fail).then(function () { P().busy(b, false); }); };
  }
  function printRack() {
    var L = rowsNow(), hit = U.q ? find(L, U.q) : null, F = hit ? hit : []; if (!L.length) return P().toast('No files to print.', true);
    if (!hit) shelves(L, U.rack).forEach(function (s) { F = F.concat(s.files); }); if (!F.length) return P().toast('No files to print.', true);
    P().printHtml('<p class="ct b" style="font-size:14pt;margin:0 0 4mm">OFFICE FILE LIST: ' + esc(hit ? 'SEARCH "' + U.q + '"' : rackName(U.rack)).toUpperCase() + '</p><table class="t" style="font-size:9pt"><thead><tr><th style="width:9mm">No</th>' + (hit ? '<th>Cupboard</th>' : '') + '<th style="width:12mm">Row</th><th style="width:26mm">Position</th><th>File name</th><th>Company</th><th>Year</th><th>Period</th></tr></thead><tbody>' +
      F.map(function (x, i) { return '<tr><td class="ct">' + (i + 1) + '</td>' + (hit ? '<td>' + esc(rackName(x.rack)) + '</td>' : '') + '<td class="ct">' + esc(x.shelf || '-') + '</td><td>' + esc(/^\d+$/.test(str(x.position)) ? ord(+x.position) : x.position || '-') + '</td><td><b>' + esc(x.name) + '</b></td><td>' + esc(company(x.company) || '-') + '</td><td>' + esc(x.fy || '-') + '</td><td>' + esc(x.period || '-') + '</td></tr>'; }).join('') + '</tbody></table><p style="font-size:8.5pt">Row 1 is the top row. Position is counted from the left.</p>', { title: 'Office files ' + (hit ? 'search' : rackName(U.rack)) });
  }

  /* ================= import: shows what will be added, the person confirms ================= */
  function importFile(f) {
    if (!/\.xlsx$/i.test(f.name)) { P().toast('Choose an Excel file (.xlsx).', true); return Promise.resolve(); }
    P().toast('Reading the Excel file'); return f.arrayBuffer().then(readBook).then(function (sh) {
      var rows = rowsOf(sh); if (!rows || !rows.length) throw new Error('No list found. The sheet needs the headings File Name and Rack.');
      return P().call('listRecords', P().S.token, KEY).then(function (r) { P().S.cache[KEY] = r.rows; ask(rows, fresh(rows, r.rows)); });
    }).catch(function (x) { P().toast((x && x.message) || 'Could not read this Excel file.', true); });
  }
  function ask(rows, add) {
    var R = racks(add), nr = add.filter(function (x) { return !x.shelf; }).length;
    P().modal('<h3>' + (add.length ? 'Add ' + add.length + ' files to the app?' : 'Nothing new to add') + '</h3>' + (add.length ? '<table class="tb" style="margin-top:10px"><tbody>' + R.map(function (r) { return '<tr><td>' + esc(rackName(r.r)) + '</td><td class="num"><b>' + r.n + '</b></td></tr>'; }).join('') + '</tbody></table>' : '') + '<p class="note" style="margin-top:10px">' + (rows.length - add.length ? (rows.length - add.length) + ' already in the app, left as they are. ' : '') + (nr ? nr + ' have no row noted. You can enter it later from the page.' : '') + '</p><p class="note" id="ofM" role="status"></p><div class="mfoot"><button class="btn soft" data-close id="ofNo">' + (add.length ? 'Cancel' : 'Close') + '</button>' + (add.length ? '<button class="btn primary" id="ofGo">Add ' + add.length + ' files</button>' : '') + '</div>');
    var g = document.getElementById('ofGo'); if (!g) return;
    g.onclick = function () {
      var i = 0, no = document.getElementById('ofNo'), stop = false; P().busy(g, true, 'Adding'); no.textContent = 'Stop'; no.addEventListener('click', function () { stop = true; });
      var end = function (msg, bad) { P().S.cache[KEY] = null; if (document.getElementById('ofGo')) P().closeModal(); P().toast(msg, bad); if (P().S.reloadList && on()) P().S.reloadList(); };
      var step = function () {
        if (stop) return end(i + ' files added. Import the same Excel again to add the rest.'); if (i >= add.length) return end(add.length + ' files added.');
        var m = document.getElementById('ofM'); if (m) m.textContent = (i + 1) + ' of ' + add.length + ': ' + add[i].name;
        P().call('saveRecord', P().S.token, KEY, add[i]).then(function (r) { if (r && r.offline) { i++; return end('No internet. ' + i + ' files added or waiting on this device. Import again when online.', true); } i++; step(); }).catch(function (x) { end(i + ' files added, then stopped: ' + ((x && x.message) || 'error') + ' Import the same Excel again to add the rest.', true); });
      }; step();
    };
  }
  window.PE_FILES = { page: page, find: find, shelves: shelves, racks: racks, place: place, months: months, years: years, look: look, rowsOf: rowsOf, fresh: fresh, readBook: readBook, near: near, company: company };
})();
