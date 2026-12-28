/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - QUOTATION READER (Dec 2026)
   Upload a quotation (PDF, or photos of its pages) and the form fills by itself.
   How it stays accurate:
     1. The document is read twice, separately: once for items and terms, once only for the figures.
     2. Every row is proved by arithmetic: quantity x rate (less discount) must give the amount printed in that row.
     3. The total worked out in the form must give the grand total printed on the quotation.
   What is proved is filled quietly. What is not proved is shown in yellow for the person to check. It never saves. */
(function () {
  'use strict';
  var P = function () { return window.PE; };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { var x = Number(String(v == null ? '' : v).replace(/[₹,\s]/g, '').replace(/^(rs\.?|inr)/i, '')); return isFinite(x) ? x : 0; }
  function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function r4(v) { return Math.round((v + Number.EPSILON) * 1e4) / 1e4; }
  function m(v) { return n(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }

  /* ================= second reading: figures only ================= */
  var ASK = 'You are checking the figures of a vendor quotation. Read the attached document again from the start and return ONLY one JSON object. No other words, no code fence.\n' +
    '{"cur":"INR","total":0,"sub":0,"disc":0,"pf":0,"fr":0,"frGst":0,"gst":0,"round":0,"incl":false,"validDays":0,"unclear":[],"rows":[["1","item name as printed, max 40 letters",qty,rate,discountPercent,gstPercent,amount]]}\n' +
    'rows = every priced item row, in the printed order, on every page. Do not add totals, tax rows or headings. rate = unit rate exactly as printed. amount = the amount printed in that row, 0 if none is printed. discountPercent and gstPercent = 0 if not printed for the row.\n' +
    'sub = total of the items before discount and GST. disc = overall discount in money. pf = packing and forwarding in money. fr = freight or transport in money, 0 if it is extra at actuals or free. frGst = GST charged on freight and packing in money. gst = total GST in money (CGST + SGST or IGST). round = round off. total = final grand total. incl = true only if the rates already include GST.\n' +
    'cur = currency code. validDays = validity in days if printed as days.\n' +
    'Copy digits exactly. Indian commas: 1,25,000.50 is 125000.5. Never calculate, never guess: use 0 for anything not printed. If a digit is hard to read, put that row number in unclear.';
  /* tolerant: a long list can be cut at the end, the rows before the cut are still good */
  function parse(t) {
    t = String(t || ''); var o = null, a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a > -1 && b > a) try { o = JSON.parse(t.slice(a, b + 1)); } catch (x) { }
    if (!o && a > -1) {
      o = { rows: [], cut: true };
      ['total', 'sub', 'disc', 'pf', 'fr', 'frGst', 'gst', 'round', 'validDays'].forEach(function (k) { var q = new RegExp('"' + k + '"\\s*:\\s*"?(-?[\\d.,]+)').exec(t); if (q) o[k] = n(q[1]); });
      var c = /"cur"\s*:\s*"(\w{3})"/.exec(t); if (c) o.cur = c[1]; o.incl = /"incl"\s*:\s*true/.test(t);
      var r = t.slice(Math.max(0, t.indexOf('"rows"') + 6)), re = /\[\s*("(?:[^"\\]|\\.)*"\s*,\s*"(?:[^"\\]|\\.)*"(?:\s*,\s*"?-?[\d.,]*"?){5})\s*\]/g, q2;
      while ((q2 = re.exec(r))) try { o.rows.push(JSON.parse('[' + q2[1] + ']')); } catch (x) { }
    }
    if (!o || typeof o !== 'object') return null;
    o.rows = (Array.isArray(o.rows) ? o.rows : []).map(function (x) {
      if (Array.isArray(x)) return { no: String(x[0]), name: String(x[1] || ''), qty: n(x[2]), rate: n(x[3]), disc: n(x[4]), gst: n(x[5]), amt: n(x[6]) };
      return { no: String(x.no || x.sno || ''), name: String(x.name || x.item || ''), qty: n(x.qty), rate: n(x.rate), disc: n(x.disc || x.discountPercent), gst: n(x.gst || x.gstPercent), amt: n(x.amt || x.amount) };
    }).filter(function (x) { return x.qty || x.rate || x.amt; });
    return o;
  }

  /* unit as printed -> unit in the list */
  var UNIT = { nos: 'nos no no. number numbers pcs pc piece pieces each ea unit units', mtr: 'm mtr mtrs mt. meter meters metre metres rmt rm running meter', kg: 'kg kgs kilogram kilograms kg.', mt: 'mt mts ton tons tonne tonnes metric ton', ltr: 'l ltr ltrs litre litres liter liters', set: 'set sets', bag: 'bag bags', box: 'box boxes', roll: 'roll rolls', sqm: 'sqm sq.m sqmtr sq.mtr m2 m² square meter', cum: 'cum cu.m m3 m³ cubic meter', pair: 'pair pairs', job: 'job jobs', ls: 'ls l.s lumpsum lump sum', day: 'day days', month: 'month months' };
  function unit(u, opts) {
    var s = String(u || '').toLowerCase().trim(), k = s.replace(/\.$/, ''), hit = ''; if (!s || !opts || !opts.length) return u || '';
    opts.some(function (o) { if (String(o).toLowerCase() === s || String(o).toLowerCase() === k) { hit = o; return true; } return false; }); if (hit) return hit;
    Object.keys(UNIT).some(function (c) { var l = UNIT[c]; if ((' ' + l + ' ').indexOf(' ' + s + ' ') > -1 || (' ' + l + ' ').indexOf(' ' + k + ' ') > -1) { opts.some(function (o) { if (String(o).toLowerCase() === c) { hit = o; return true; } return false; }); return !!hit; } return false; });
    return hit;
  }
  function near(a, b, amt) { return Math.abs(a - b) <= Math.max(1, Math.abs(amt || b) * 0.0005); }

  /* the item list may hold "LR bend 24 inch" when the paper says only "LR bend": a size that is not on the paper is a clash */
  function clash(item, spec, printed) {
    var C = window.PE_CMP; if (!C || !printed || printed.length > 37) return false;
    var on = C.tokens(printed + ' ' + (spec || '')); return C.tokens(item).some(function (w) { return /\d/.test(w) && !on.some(function (z) { return z === w || parseFloat(z) === parseFloat(w); }); });
  }
  /* ================= put both readings together (pure function, tested) ================= */
  /* A: first reading {data, lines, flags, vendor}. B: second reading or null. o: {uom, gst (lists), score(a,b)} */
  function join(A, B, o) {
    o = o || {}; var data = JSON.parse(JSON.stringify(A.data || {})), marks = [], notes = [], fix = [], L = (A.lines || []).map(function (l) { return JSON.parse(JSON.stringify(l)); });
    var mark = function (i, k, w) { if (!marks.some(function (z) { return z.i === i && z.k === k; })) marks.push({ i: i, k: k, why: w }); };
    var gl = (o.gst || ['0', '5', '12', '18', '28']).map(String), nm = function (i) { return 'Item ' + (i + 1) + ' (' + String(L[i].item || '').slice(0, 40) + ')'; };
    L.forEach(function (l, i) { var u = unit(l.uom, o.uom); if (l.uom && !u) mark(i, 'uom', nm(i) + ': unit "' + l.uom + '" is not in the list. Choose the unit.'); l.uom = u; });
    var cur = String((B && B.cur) || 'INR').toUpperCase().replace(/^(RS|RS\.|₹)$/, 'INR'), R = B ? B.rows.slice() : [];
    if (!R.length) {
      L.forEach(function (l, i) { if (!n(l.qty)) mark(i, 'qty', nm(i) + ': quantity was not found.'); if (!n(l.rate)) mark(i, 'rate', nm(i) + ': rate was not found.'); if (!n(l.gst) && cur === 'INR') mark(i, 'gst', nm(i) + ': GST % was not found.'); });
      return { data: data, lines: L, marks: marks, notes: notes, fix: fix, state: 'single', cur: cur, ours: 0, printed: 0, count: L.length };
    }
    /* pair the rows of the two readings: same place when both have the same number of rows, else by name and figures */
    var used = {}, pair = L.map(function (l, i) { return L.length === R.length ? i : -1; });
    if (L.length !== R.length) L.forEach(function (l, i) {
      var best = -1, bs = 0; R.forEach(function (r, j) { if (used[j]) return; var s = (r.qty === n(l.qty) ? 2 : 0) + (r.rate === n(l.rate) ? 2 : 0) + (r.amt && near(n(l.qty) * n(l.rate), r.amt) ? 2 : 0) + (o.score && r.name ? o.score(l.item + ' ' + (l.desc || ''), r.name) * 2 : 0) - Math.abs(i - j) * 0.01; if (s > bs) { bs = s; best = j; } });
      if (bs >= 2) { pair[i] = best; used[best] = 1; }
    });
    if (R.length > L.length) R.forEach(function (r, j) {
      if (used[j] || !r.name) return; var at = L.length; L.push({ sec: '', item: r.name, desc: '', hsn: '', qty: r.qty, uom: '', rate: r.rate, gst: r.gst ? String(r.gst) : '' }); pair.push(j); used[j] = 1;
      mark(at, 'item', 'Item ' + (at + 1) + ' (' + r.name + ') was found only in the second reading. Check the name and unit.');
    });
    L.forEach(function (l, i) {
      var r = pair[i] > -1 ? R[pair[i]] : null, q = n(l.qty), p = n(l.rate);
      if (!r) { mark(i, 'rate', nm(i) + ' was found in only one reading. Check it with the quotation.'); return; }
      /* a short printed name must not become another size of the same item */
      if (r.name && o.clash && o.clash(l.item, l.desc, r.name)) { notes.push('Item ' + (i + 1) + ': the name is kept as printed, "' + r.name + '".'); l.item = r.name; }
      var g = r.gst || n(l.gst), ok = null;
      if (r.amt > 0) {
        [[q, p, 0], [q, p, r.disc], [r.qty, r.rate, 0], [r.qty, r.rate, r.disc], [q, r.rate, 0], [q, r.rate, r.disc], [r.qty, p, 0], [r.qty, p, r.disc]].some(function (c) {
          var v = c[0] * c[1] * (1 - c[2] / 100); if (!(v > 0)) return false;
          if (near(v, r.amt)) { ok = { q: c[0], p: c[1], d: c[2] }; return true; }
          if (g && near(v * (1 + g / 100), r.amt)) { ok = { q: c[0], p: c[1], d: c[2] }; return true; }
          return false;
        });
      } else if (q && p && q === r.qty && p === r.rate) ok = { q: q, p: p, d: r.disc };
      if (ok) {
        if (ok.q !== q) fix.push(nm(i) + ': quantity corrected from ' + m(q) + ' to ' + m(ok.q) + '.');
        if (ok.p !== p) fix.push(nm(i) + ': rate corrected from ' + m(p) + ' to ' + m(ok.p) + '. ' + m(ok.q) + ' x ' + m(ok.p) + ' gives the printed amount ' + m(r.amt) + '.');
        l.qty = ok.q; l.rate = ok.d ? r4(ok.p * (1 - ok.d / 100)) : ok.p;
        if (ok.d) notes.push('Item ' + (i + 1) + ': rate is after the ' + ok.d + '% discount (' + m(ok.p) + ' less ' + ok.d + '%).');
      } else {
        if (!q && r.qty) l.qty = r.qty; if (!p && r.rate) l.rate = r.rate;
        if (r.amt > 0) { var w = nm(i) + ': ' + m(l.qty) + ' x ' + m(l.rate) + ' does not give the printed amount ' + m(r.amt) + '.'; mark(i, 'rate', w); mark(i, 'qty', w); }
        else { if (q !== r.qty) mark(i, 'qty', nm(i) + ': quantity was read as ' + m(q) + ' and ' + m(r.qty) + '. Check it.'); if (p !== r.rate) mark(i, 'rate', nm(i) + ': rate was read as ' + m(p) + ' and ' + m(r.rate) + '. Check it.'); }
        if (!n(l.qty)) mark(i, 'qty', nm(i) + ': quantity was not found.'); if (!n(l.rate)) mark(i, 'rate', nm(i) + ': rate was not found.');
      }
      if ((B.unclear || []).map(String).indexOf(r.no) > -1 && !(ok && r.amt > 0)) mark(i, 'rate', nm(i) + ': a digit is hard to read on the paper. Check it.');
      if (r.gst && n(l.gst) && r.gst !== n(l.gst)) mark(i, 'gst', nm(i) + ': GST was read as ' + l.gst + '% and ' + r.gst + '%. Check it.');
      if (!n(l.gst) && r.gst) l.gst = String(r.gst);
    });
    var frei = n(B.fr) || n(data.freight), pf = n(B.pf), fr = r2(frei + pf), D = n(B.disc), foreign = cur !== 'INR';
    if (pf) notes.push('Freight / Other Charges has packing and forwarding ' + m(pf) + (frei ? ' and freight ' + m(frei) : '') + '.');
    var sub = function () { return L.reduce(function (s, l) { return s + r2(n(l.qty) * n(l.rate)); }, 0); }, tax = function () { return foreign ? 0 : L.reduce(function (s, l) { return s + r2(r2(n(l.qty) * n(l.rate)) * n(l.gst) / 100); }, 0); };
    /* GST % not printed row by row: take it from the GST money when it fits one of the usual rates */
    var blank = L.filter(function (l) { return !n(l.gst); });
    if (!foreign && blank.length === L.length && n(B.gst) > 0) {
      var s0 = sub(), pc = 0; [s0 - D, s0, s0 - D + fr, s0 + fr].some(function (b) { return gl.some(function (g) { if (n(g) && b > 0 && Math.abs(b * n(g) / 100 - n(B.gst)) <= Math.max(2, n(B.gst) * 0.002)) { pc = n(g); return true; } return false; }); });
      if (pc) L.forEach(function (l) { l.gst = String(pc); });
    }
    if (B.incl === true && !foreign) { var did = 0; L.forEach(function (l) { if (n(l.gst)) { l.rate = r4(n(l.rate) / (1 + n(l.gst) / 100)); did++; } }); if (did) notes.push('The quotation rates include GST. The form has the rates without GST.'); }
    L.forEach(function (l, i) { if (foreign) { l.gst = '0'; return; } if (l.gst !== '' && l.gst != null && gl.indexOf(String(n(l.gst))) > -1) { l.gst = String(n(l.gst)); if (n(l.gst)) return; } else if (n(l.gst)) { mark(i, 'gst', nm(i) + ': GST ' + l.gst + '% is not in the list. Choose the right one.'); return; } l.gst = '0'; });
    if (!foreign && L.every(function (l) { return !n(l.gst); })) L.forEach(function (l, i) { mark(i, 'gst', 'GST % is not printed on the quotation. Ask the vendor if GST is extra, then choose the %.'); });
    /* the grand total must agree. Discount and GST on freight are tried only when they explain the printed total exactly */
    var T = n(B.total), tol = Math.max(2, Math.abs(n(B.round)) + 1), s1 = sub(), g1 = tax(), top = L.reduce(function (x, l) { return Math.max(x, n(l.gst)); }, 0), fg = foreign ? 0 : n(B.frGst) || r2(fr * top / 100), state = 'nototal', ours = r2(s1 + g1 + fr);
    var hit = function (v) { return Math.abs(v - T) <= tol; }, k = s1 > 0 && D > 0 && D < s1 ? 1 - D / s1 : 1;
    if (T > 0) {
      state = 'diff';
      var tryIt = [[1, 0], [1, fg], [k, 0], [k, fg]];
      for (var z = 0; z < tryIt.length && state === 'diff'; z++) {
        var kk = tryIt[z][0], ff = tryIt[z][1]; if ((z === 1 && !fg) || (z === 2 && k === 1) || (z === 3 && (k === 1 || !fg))) continue;
        if (!hit(r2(s1 * kk + g1 * kk + fr + ff))) continue;
        state = 'match';
        if (kk !== 1) { L.forEach(function (l) { l.rate = r4(n(l.rate) * kk); }); notes.push('Discount ' + m(D) + ' is already taken off in the rates.'); }
        if (ff) { fr = r2(fr + ff); notes.push('Freight / Other Charges includes its GST ' + m(ff) + '.'); }
      }
      if (state === 'diff' && n(B.gst) === 0 && g1 > 0 && (hit(r2(s1 + fr)) || hit(r2(s1 * k + fr)))) { state = 'match'; if (!hit(r2(s1 + fr))) { L.forEach(function (l) { l.rate = r4(n(l.rate) * k); }); notes.push('Discount ' + m(D) + ' is already taken off in the rates.'); } notes.push('The quotation total ' + m(T) + ' is without GST. The form total has GST.'); }
      ours = r2(sub() + tax() + fr);
    }
    data.freight = fr || '';
    if (!data.validTill && n(B.validDays) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(data.date || '')) { var d = new Date(data.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n(B.validDays)); data.validTill = d.toISOString().slice(0, 10); notes.push('Valid till is ' + n(B.validDays) + ' days from the quotation date.'); }
    if (B.cut) notes.push('The list is long. The second reading covered the first ' + R.length + ' rows.');
    return { data: data, lines: L, marks: marks, notes: notes, fix: fix, state: state, cur: cur, ours: ours, printed: T, count: L.length };
  }

  /* ================= files ================= */
  function load(src) { return new Promise(function (ok, no) { if (window.jspdf) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Could not load the PDF tool. Check the internet.')); }; document.head.appendChild(s); }); }
  function shot(f, px, q) {   /* bigger and sharper than the usual photo upload: small print must stay readable */
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function () { var s = Math.min(1, px / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ d: c.toDataURL('image/jpeg', q), w: c.width, h: c.height }); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error(f.name + ': this photo format is not supported. Use JPG, PNG or PDF.')); }; im.src = u;
    });
  }
  function b64(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { no(new Error('Could not read ' + f.name)); }; r.readAsDataURL(f); }); }
  function isPdf(f) { return f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''); }
  /* one PDF, or up to 8 photos joined as the pages of one document */
  function prep(files) {
    files = Array.prototype.slice.call(files);
    var pdf = files.filter(isPdf), im = files.filter(function (f) { return /^image\//.test(f.type); });
    if (pdf.length + im.length < files.length) return Promise.reject(new Error('Use a PDF or photos (JPG, PNG).'));
    if (pdf.length > 1 || (pdf.length && im.length)) return Promise.reject(new Error('Upload one quotation at a time: one PDF, or the photos of its pages.'));
    if (im.length > 8) return Promise.reject(new Error('Choose up to 8 photos.'));
    if (pdf.length) { if (pdf[0].size > 8 * 1048576) return Promise.reject(new Error('This PDF is larger than 8 MB. Upload a smaller PDF or photos of the pages.')); return b64(pdf[0]).then(function (d) { return { name: pdf[0].name, mime: 'application/pdf', b64: d.split(',')[1], keep: ['data:application/pdf;base64,' + d.split(',')[1]] }; }); }
    if (!im.length) return Promise.reject(new Error('Choose a file.'));
    if (im.length === 1) return Promise.all([shot(im[0], 2600, .9), shot(im[0], 1800, .82)]).then(function (a) { return { name: im[0].name || 'photo.jpg', mime: 'image/jpeg', b64: a[0].d.split(',')[1], keep: [a[1].d] }; });
    return Promise.all([load('vendor/jspdf.umd.min.js'), Promise.all(im.map(function (f) { return shot(f, 2200, .85); }))]).then(function (a) {
      var doc = null; a[1].forEach(function (p) { var o = p.w > p.h ? 'landscape' : 'portrait'; if (!doc) doc = new window.jspdf.jsPDF({ unit: 'px', format: [p.w, p.h], orientation: o, compress: false }); else doc.addPage([p.w, p.h], o); doc.addImage(p.d, 'JPEG', 0, 0, p.w, p.h); });
      var d = doc.output('datauristring').split(',')[1]; if (d.length > 10.9e6) throw new Error('The photos are too large together. Use fewer photos or a PDF.');
      return { name: 'quotation-' + im.length + '-pages.pdf', mime: 'application/pdf', b64: d, keep: ['data:application/pdf;base64,' + d] };
    });
  }
  function read(x) {
    var S = P().S, file = { name: x.name, mime: x.mime, b64: x.b64 };
    var one = function () { return P().call('aiExtract', S.token, 'vq', file); };
    var first = one().catch(function (e) { if (/clearly|did not answer|took too long/i.test(e.message || '')) return one(); throw e; });
    var second = P().call('aiChat', S.token, [], ASK, { file: file }).then(function (r) { return parse(r && r.text); }).catch(function () { return null; });
    return Promise.all([first, second]).then(function (a) {
      var C = window.PE_CMP, e = P().ent('vq'), col = function (k) { return ((e && e.lines && e.lines.cols) || []).filter(function (c) { return c.k === k; })[0] || {}; };
      var J = join(a[0] || {}, a[1], { uom: col('uom').opts, gst: col('gst').opts, score: C && function (x, y) { return C.score(x, y).s; }, clash: C && clash });
      J.vendor = (a[0] && a[0].vendor) || ''; J.flags = (a[0] && a[0].flags) || []; return J;
    });
  }
  window.PE_READ = { clash: clash, parse: parse, join: join, unit: unit, prep: prep, read: read, ASK: ASK };

  /* ================= Vendor Quotation form ================= */
  var busyNow = false;
  function box(F) {
    var db = document.querySelector('#pane .dbody .db'); if (!db || $('qrB')) return;
    var d = document.createElement('div'); d.className = 'sec qr'; d.id = 'qrB';
    d.innerHTML = '<label class="qr-d" id="qrD"><input type="file" id="qrF" accept="application/pdf,image/*" multiple><span class="qr-i">' + P().icon('scale', 26) + '</span><span class="qr-t"><b>Upload the quotation and the form fills itself</b><small>One PDF, or photos of all its pages. You can also drop the file here or paste a screenshot.</small></span><span class="btn primary">Choose file</span></label><div id="qrR" aria-live="polite"></div>';
    db.insertBefore(d, db.firstChild);
    $('qrF').onchange = function () { var f = Array.prototype.slice.call(this.files); this.value = ''; if (f.length) go(F, f); };
    ['dragover', 'dragenter'].forEach(function (z) { d.addEventListener(z, function (e) { e.preventDefault(); d.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (z) { d.addEventListener(z, function (e) { e.preventDefault(); d.classList.remove('over'); }); });
    d.addEventListener('drop', function (e) { var f = Array.prototype.slice.call((e.dataTransfer || {}).files || []); if (f.length) go(F, f); });
  }
  document.addEventListener('paste', function (e) { if (!$('qrB') || busyNow || !P().FORM) return; var f = Array.prototype.slice.call((e.clipboardData || {}).files || []); if (f.length && /^image\/|pdf$/.test(f[0].type)) { e.preventDefault(); go(P().FORM(), f); } });
  function go(F, files) {
    if (busyNow) return P().toast('Please wait. The quotation is being read.', true);
    var filled = F.lines.some(function (l) { return l.item; });
    if (filled && !F.qrAsk) { P().modal('<h3>Replace the items in this form?</h3><p>The items typed in this form will be replaced by the items in the file.</p><div class="mfoot"><button class="btn soft" data-close>Keep them</button><button class="btn primary" id="qrY">Replace</button></div>'); $('qrY').onclick = function () { P().closeModal(); F.qrAsk = 1; go(F, files); }; return; }
    F.qrAsk = 0; busyNow = true; var R = $('qrR'), t0 = Date.now(), here = function () { return document.body.contains(R); };
    var STEP = ['Opening the file', 'Reading items, rates and terms', 'Reading the figures a second time', 'Checking quantity x rate with each amount', 'Checking the total with the quotation'], i = 0;
    var show = function () { if (here()) R.innerHTML = '<div class="qr-w"><span class="spin"></span><div><b>' + STEP[i] + '</b><small>This takes up to a minute. ' + Math.round((Date.now() - t0) / 1000) + ' s</small></div></div>'; }; show();
    var tm = setInterval(function () { i = Math.min(STEP.length - 1, 1 + Math.floor((Date.now() - t0) / 7000)); show(); }, 1000);
    prep(files).then(function (x) { return read(x).then(function (J) { return [x, J]; }); }).then(function (a) { if (here() && P().FORM() === F) fill(F, a[0], a[1]); }).catch(function (e) {
      if (here()) R.innerHTML = '<div class="qr-m bad"><b>Could not read this file</b><p>' + esc(e.message || e) + '</p></div>';
    }).then(function () { busyNow = false; clearInterval(tm); });
  }
  function fill(F, x, J) {
    var set = P().setField, d = J.data, lines = J.lines.filter(function (l) { return l.item; }), dup = J.flags.filter(function (t) { return /^DUPLICATE/.test(t); })[0];
    if (!lines.length) { $('qrR').innerHTML = '<div class="qr-m bad"><b>No items were found in this file</b><p>Upload a sharper photo or the original PDF.</p></div>'; return; }
    if (J.vendor) set('vendor', J.vendor);
    ['date', 'quoteNo', 'offerRef', 'validTill', 'subject', 'paymentTerms', 'deliveryTerms', 'freight'].forEach(function (k) { if (d[k] !== '' && d[k] != null && k in F.rec) set(k, d[k]); });
    if (J.cur !== 'INR') { F.fx = F.fx || {}; F.fx[1] = { cur: J.cur, market: '', margin: 0, date: new Date().toISOString().slice(0, 10) }; }
    F.lines = lines; F.qr = J.marks;
    if (Array.isArray(F.rec.files)) x.keep.forEach(function (k, i) { if (F.rec.files.length < 6) F.rec.files.push({ data: k, name: x.name }); });
    P().redraw(F);
    var need = J.marks.map(function (z) { return z.why; }).filter(function (w, i, a) { return a.indexOf(w) === i; });
    if (!J.vendor) need.unshift((J.flags.filter(function (t) { return /not in the Vendor master/.test(t); })[0] || 'Choose the vendor.').replace(/ Create it first.*$/, ' Add it in Vendors, or choose the right vendor.'));
    J.flags.forEach(function (t) { if (/GSTIN|not approved|quotation number was not found/i.test(t)) need.push(t); });
    if (J.cur !== 'INR') need.push('The quotation is in ' + J.cur + '. Enter the exchange rate below.');
    if (J.state === 'diff') need.unshift('Total does not agree: the form has ' + m(J.ours) + ', the quotation has ' + m(J.printed) + '. Check the items, GST and freight.');
    if (J.state === 'single') need.unshift('The second check did not finish. Compare every figure with the quotation.');
    var ok = !need.length && !dup, good = J.state === 'match', cur = J.cur === 'INR' ? '₹' : J.cur + ' ';
    $('qrR').innerHTML = (dup ? '<div class="qr-m bad"><b>Entered already</b><p>' + esc(dup.replace(/^DUPLICATE QUOTATION:\s*/, 'This quotation is ')) + '</p></div>' : '') +
      '<div class="qr-m ' + (ok && good ? 'ok' : 'chk') + '"><b>' + (good ? 'Total agrees with the quotation: ' + cur + m(J.printed) : J.state === 'nototal' ? 'No grand total is printed. The form total is ' + cur + m(J.ours) : 'Filled. Please check the points below') + '</b><p>' + J.count + ' item' + (J.count === 1 ? '' : 's') + ' filled from ' + esc(x.name) + '. ' + (ok ? 'Look once, then save.' : dup && !need.length ? 'Do not save it again.' : need.length + ' point' + (need.length === 1 ? '' : 's') + ' to check:') + '</p>' +
      (need.length ? '<ul>' + need.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      (J.fix.length + J.notes.length ? '<details' + (J.fix.length ? ' open' : '') + '><summary>What the app worked out</summary><ul>' + J.fix.concat(J.notes).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<button type="button" class="btn soft sm" id="qrV">' + (window.innerWidth < 1000 ? 'Open the quotation' : 'Show the quotation beside the form') + '</button></div>';
    $('qrV').onclick = function () { side(x); };
    P().toast(ok && good ? 'Filled. The total agrees with the quotation.' : 'Filled. Check the yellow points.');
  }
  /* yellow cells; cleared when the person edits that cell */
  function paint(F) {
    if (!F || !F.qr || !$('ln')) return;
    F.qr.forEach(function (z) { var c = $('ln').querySelector('tr[data-i="' + z.i + '"] [data-c="' + z.k + '"]'); if (!c) return; c.classList.add('qr-y'); c.title = z.why; c.addEventListener('input', function () { c.classList.remove('qr-y'); c.title = ''; F.qr = F.qr.filter(function (q) { return q !== z; }); }, { once: true }); });
  }
  window.PE_READ.paint = paint;
  /* the paper next to the form, to compare line by line */
  function side(x) {
    var b = document.querySelector('#pane .dbody'), old = $('qrS'); if (old) { old.remove(); $('drawer').classList.remove('qr-wide'); $('qrV').textContent = 'Show the quotation beside the form'; return; } if (!b) return;
    var by = atob(x.b64), u = new Uint8Array(by.length); for (var i = 0; i < by.length; i++) u[i] = by.charCodeAt(i); var url = URL.createObjectURL(new Blob([u], { type: x.mime }));
    if (window.innerWidth < 1000) { window.open(url, '_blank'); return; }
    var a = document.createElement('aside'); a.id = 'qrS'; a.className = 'qr-s'; a.innerHTML = x.mime === 'application/pdf' ? '<iframe title="Quotation" src="' + url + '#view=FitH"></iframe>' : '<img alt="Quotation" src="' + url + '">';
    b.appendChild(a); $('drawer').classList.add('qr-wide'); $('qrV').textContent = 'Hide the quotation';
  }
  var prev = window.PE_FORM_OPEN;
  window.PE_FORM_OPEN = function (key, F, isNew, setField) { if (prev) try { prev(key, F, isNew, setField); } catch (x) { } $('drawer').classList.remove('qr-wide'); if (key === 'vq') try { box(F); } catch (x) { } };
})();
