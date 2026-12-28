/* © 2026 Port Energy Private Limited. All rights reserved.
   PORT ENERGY ERP - PRINT PREVIEW (Dec 2026)
   Every print in the app opens here first: real A4 / A5 pages with the letterhead on each page.
   What is seen is what prints and what goes into the PDF, because all three use the same pages.
   Page breaks never cut a table row, a heading from its text, or a line of text.
   A form that is not saved yet can be previewed too; it carries a DRAFT mark. Loaded AFTER wa.js. */
(function () {
  'use strict';
  var P = function () { return window.PE; };
  var MM = 96 / 25.4, MAXP = 40;
  function size(html) {
    var v = String((/@page\s*\{\s*size:\s*([^;}]+)/i.exec(html) || [])[1] || 'A4').toLowerCase(), a5 = /a5/.test(v), land = /landscape/.test(v), w = a5 ? 148 : 210, h = a5 ? 210 : 297;
    var c = /(\d+(?:\.\d+)?)mm\s+(\d+(?:\.\d+)?)mm/.exec(v); if (c) { w = +c[1]; h = +c[2]; land = false; }
    return land ? { w: h, h: w } : { w: w, h: h };
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function imgs(d) { return Promise.race([Promise.all(Array.prototype.map.call(d.images, function (i) { return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; }); })), wait(5000)]); }
  function write(f, html) { var d = f.contentWindow.document; d.open(); d.write(html); d.close(); return d; }

  /* where a page may end: tops of rows, blocks and text lines (px from the top of the content) */
  function breaks(c, y0) {
    var ok = [], must = [], heads = [], win = c.ownerDocument.defaultView;
    var top = function (e) { return e.getBoundingClientRect().top - y0; }, glue = function (e) { return e && (/^H\d$/.test(e.tagName) || /avoid/.test(win.getComputedStyle(e).breakAfter || '')); };
    var walk = function (el, prev) {
      var cs = win.getComputedStyle(el); if (cs.display === 'none' || !el.getClientRects().length) return;
      var r = el.getBoundingClientRect(), t = r.top - y0; if (el.classList.contains('pb')) must.push(t);
      if (!glue(prev)) ok.push(t);
      if (r.height < 60 || /avoid/.test(cs.breakInside || '') || /^(IMG|SVG|CANVAS|STYLE)$/i.test(el.tagName)) return;
      if (el.tagName === 'TABLE') {
        var hd = el.tHead && el.tHead.rows.length ? el.tHead : null, first = true, pw = null;
        if (hd) heads.push({ t: t, b: r.bottom - y0, el: el, h: hd.getBoundingClientRect().height, from: hd.getBoundingClientRect().bottom - y0 });
        Array.prototype.forEach.call(el.rows, function (w) { if (hd && w.parentNode === hd) return; var tot = w.cells[0] && w.cells[0].colSpan > 2 && !w.classList.contains('sech'); if (!first) { if (!tot && !(pw && pw.classList.contains('sech'))) ok.push(top(w)); if (w.getBoundingClientRect().height > 420) Array.prototype.forEach.call(w.cells, lines); } first = false; pw = w; }); return;
      }
      if (/grid|flex/.test(cs.display) && el.children.length > 1 && r.height < 700) return;
      var kids = Array.prototype.filter.call(el.children, function (k) { return !/inline/.test(win.getComputedStyle(k).display) && k.tagName !== 'BR'; });
      if (kids.length) { var p = null; kids.forEach(function (k) { walk(k, p); p = k; }); } else lines(el);
    };
    var lines = function (el) { var g = el.ownerDocument.createRange(); g.selectNodeContents(el); var seen = {}, L = []; Array.prototype.forEach.call(g.getClientRects(), function (q) { var y = Math.round(q.top - y0); if (q.height > 4 && !seen[y]) { seen[y] = 1; L.push(y); } }); L.sort(function (a, b) { return a - b; }); L.slice(2, -1).forEach(function (y) { ok.push(y); }); };
    var p0 = null; Array.prototype.forEach.call(c.children, function (k) { walk(k, p0); p0 = k; });
    return { ok: ok.sort(function (a, b) { return a - b; }), must: must.sort(function (a, b) { return a - b; }), heads: heads };
  }
  /* pure: page cuts from the break list. room = height for content, head(y) = height of a table heading repeated at y */
  function cuts(B, end, room, head) {
    var out = [], y = 0, g = 0;
    while (y < end - 2 && g++ < MAXP + 5) {
      var lim = y + room - head(y), m = B.must.filter(function (v) { return v > y + 2 && v <= lim; })[0], z;
      if (m != null) z = m; else if (end <= lim + 1) z = end; else { z = 0; B.ok.forEach(function (v) { if (v > y + 20 && v <= lim) z = v; }); if (!z) z = lim; }
      out.push([y, z]); y = z;
    }
    /* a signature block never sits alone on the last page: bring the last paragraph with it */
    var n = out.length, L = out[n - 1], q = 0;
    if (n > 1 && !B.ok.some(function (v) { return v > L[0] + 2 && v < end - 2; })) { B.ok.forEach(function (v) { if (v > out[n - 2][0] + 60 && v < L[0] - 2) q = v; }); if (q && end - q <= room - head(q) && B.must.indexOf(L[0]) < 0) { out[n - 2][1] = q; L[0] = q; } }
    return out;
  }
  /* turns the letterhead sheet into separate pages. Book formats (voucher, challan) are pages already. */
  function paginate(d, S, draft) {
    var css = 'table.pg .c,.pgx .c{display:flow-root}.pgx{position:relative;width:' + S.w + 'mm;height:' + (S.h - .2) + 'mm;overflow:hidden;background:#fff;break-after:page;page-break-after:always}.pgx:last-child{break-after:auto;page-break-after:auto}.pgx .hd,.pgx .ft,.pgx .wm,.pgx .wm2{position:absolute!important}.pgx .cw{position:absolute;left:0;right:0;overflow:hidden;z-index:1}.pgn{position:absolute;left:10mm;font:700 7pt Arial;color:#5B6690;z-index:3}' +
      '.drf{position:absolute;left:0;right:0;top:44%;text-align:center;transform:rotate(-32deg);font:800 60pt Arial;letter-spacing:4px;color:rgba(209,26,66,.16);z-index:4;pointer-events:none;white-space:nowrap}.drf2{position:absolute;left:0;right:0;top:0;padding:1mm;text-align:center;background:#B3122E;color:#fff;font:700 8pt Arial;z-index:5}';
    var mark = draft ? '<div class="drf">DRAFT</div><div class="drf2">DRAFT. Not saved in the ERP. Not valid as an order, bill or receipt.</div>' : '';
    var st = d.createElement('style'); st.textContent = css; d.head.appendChild(st);
    var pg = d.querySelector('table.pg'), c = pg && pg.querySelector('.c');
    if (!pg || !c) {   /* own page format */
      var draftZ = 1, lim = S.h * MM, k0 = d.documentElement.scrollHeight, one = d.querySelectorAll('.pg,.w').length < 2;   /* a form meant for one page never spills a few lines to a second page */
      if (one && k0 > lim + 1 && k0 < lim * 1.35) {
        var pgs = d.querySelector('.pg') || d.body, z = 1; pgs.style.minHeight = '0';
        for (var g = 0; g < 30; g++) { d.body.style.zoom = z.toFixed(3); pgs.style.width = (S.w / z).toFixed(2) + 'mm'; if (pgs.getBoundingClientRect().height <= lim - 2) break; z -= .012; }
        d.documentElement.style.cssText += ';height:' + (S.h - .3) + 'mm;overflow:hidden'; draftZ = z;
      }
      if (draft) { var h = d.createElement('div'); h.innerHTML = mark; h.style.cssText = 'position:absolute;left:0;top:0;width:' + S.w + 'mm;height:' + S.h + 'mm;overflow:hidden;pointer-events:none;z-index:9'; d.body.style.position = 'relative'; h.style.zoom = 1 / draftZ; d.body.appendChild(h); }
      return Math.max(1, Math.round(d.documentElement.scrollHeight / (S.h * MM) - .06) || 1);
    }
    var cell = pg.tHead.rows[0].cells[0], foot = pg.tFoot.rows[0].cells[0], hh = cell.getBoundingClientRect().height, fh = foot.getBoundingClientRect().height;
    var box = c.getBoundingClientRect(), y0 = box.top, end = Math.ceil(c.scrollHeight * (parseFloat(c.style.zoom) || 1)); end = Math.max(end, Math.ceil(box.height));
    var B = breaks(c, y0), room = S.h * MM - hh - fh - 20, tb = function (y) { return B.heads.filter(function (t) { return y > t.from + 1 && y < t.b - 4; })[0]; };
    var K = cuts(B, end, room, function (y) { var t = tb(y); return t ? t.h : 0; });
    if (K.length > MAXP) return 0;                                  /* very long list: the browser breaks the pages */
    var keep = function (q) { var e = d.querySelector('body>' + q); return e ? e.outerHTML : ''; }, H = keep('.hd'), F = keep('.ft') + keep('.wm') + keep('.wm2'), zoom = c.style.zoom || 1;
    var heads = B.heads.map(function (t) { return { t: t, html: (function () { var k = t.el.cloneNode(false), w = t.el.getBoundingClientRect(); k.removeAttribute('id'); k.style.cssText += ';margin:0;position:absolute;left:' + ((w.left - box.left) / zoom) + 'px;top:0;width:' + (w.width / zoom) + 'px;table-layout:fixed'; var th = t.el.tHead.cloneNode(true); Array.prototype.forEach.call(t.el.tHead.querySelectorAll('th,td'), function (x, i) { th.querySelectorAll('th,td')[i].style.width = (x.getBoundingClientRect().width / zoom) + 'px'; }); k.appendChild(th); return k.outerHTML; })() }; });
    var body = c.outerHTML, out = K.map(function (k, i) {
      var t = tb(k[0]), rep = t ? heads.filter(function (x) { return x.t === t; })[0].html : '', th = t ? t.h : 0;
      return '<div class="pgx">' + H + F + (rep ? '<div class="cw" style="top:' + hh + 'px;height:' + (th + 1) + 'px"><div style="zoom:' + zoom + ';position:relative;margin-left:' + (box.left / zoom) + 'px">' + rep + '</div></div>' : '') +
        '<div class="cw" style="top:' + (hh + th) + 'px;height:' + (k[1] - k[0] + 1) + 'px"><div style="margin-top:' + (-k[0]) + 'px">' + body + '</div></div>' + (K.length > 1 ? '<div class="pgn" style="bottom:' + (fh + 4) + 'px">Page ' + (i + 1) + ' of ' + K.length + '</div>' : '') + mark + '</div>';
    }).join('');
    d.body.innerHTML = out; return K.length;
  }
  /* a hidden frame that holds the finished pages */
  function build(src, host, draft) {
    var html = '<!doctype html>' + src.outerHTML, S = size(html), f = document.createElement('iframe'); f.className = 'pv-frame'; f.setAttribute('title', 'Print preview');
    f.style.cssText = 'border:0;display:block;width:' + Math.round(S.w * MM) + 'px;height:' + Math.round(S.h * MM) + 'px'; host.appendChild(f);
    var d = write(f, html); return imgs(d).then(function () { return wait(60); }).then(function () {
      var n = 1; try { n = paginate(d, S, draft); } catch (x) { if (window.console) console.error(x); }
      return imgs(d).then(function () { var h = n ? Math.round(n * (S.h - .2) * MM) : d.documentElement.scrollHeight; f.style.height = Math.max(h, d.querySelector('.pgx') ? 0 : d.documentElement.scrollHeight) + 'px'; return { f: f, d: d, n: n || Math.ceil(d.documentElement.scrollHeight / (S.h * MM)), S: S, W: Math.round(S.w * MM) }; });
    });
  }
  function lib(s) { return new Promise(function (ok, no) { if (document.querySelector('script[src="' + s + '"][data-ok]')) return ok(); var e = document.createElement('script'); e.src = s; e.onload = function () { e.setAttribute('data-ok', 1); ok(); }; e.onerror = function () { no(new Error('Could not load the PDF maker. Check the internet.')); }; document.head.appendChild(e); }); }
  function pdfOf(V) {
    return Promise.all([lib('vendor/html2canvas.min.js'), lib('vendor/jspdf.umd.min.js')]).then(function () {
      var S = V.S, land = S.w > S.h, pdf = new window.jspdf.jsPDF({ unit: 'mm', format: [S.w, S.h], orientation: land ? 'landscape' : 'portrait' }), pages = Array.prototype.slice.call(V.d.querySelectorAll('.pgx')), one = !pages.length;
      var o = { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: V.W, logging: false }, H = Math.round(S.h * MM);
      if (one) for (var i = 0; i < V.n; i++) pages.push(i);
      return pages.reduce(function (p, x, i) { return p.then(function () { var q = Object.assign({}, o); if (one) { q.y = i * H; q.height = H; q.width = V.W; } return window.html2canvas(one ? V.d.documentElement : x, q); }).then(function (cv) { if (i) pdf.addPage([S.w, S.h], land ? 'landscape' : 'portrait'); pdf.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, S.w, S.h); }); }, Promise.resolve()).then(function () { return pdf.output('blob'); });
    });
  }
  /* used by "WhatsApp > PDF": same pages, no window */
  function pdfFrom(f) { var h = document.createElement('div'); h.style.cssText = 'position:fixed;left:-20000px;top:0'; document.body.appendChild(h); return build(f.contentWindow.document.documentElement, h, false).then(pdfOf).then(function (b) { h.remove(); return b; }, function (e) { h.remove(); throw e; }); }

  var warn = '';
  function open(f, draft) {
    var note = draft ? warn : ''; warn = ''; var src = f.contentWindow.document.documentElement, t = f.contentWindow.document.title || 'Document', old = document.querySelector('.pv-ov'); if (old) old.remove();
    var back = document.activeElement, ov = document.createElement('div'); ov.className = 'pv-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Print preview');
    ov.innerHTML = '<div class="pv-bar"><b>' + (draft ? 'Preview. Not saved yet' : 'Print preview') + '</b><span class="pv-n"></span><div class="pv-sp"></div><div class="pv-z"><button type="button" data-a="out" aria-label="Smaller">&minus;</button><em>100%</em><button type="button" data-a="in" aria-label="Bigger">+</button></div><button type="button" class="btn soft" data-a="pdf">Save as PDF</button><button type="button" class="btn ' + (draft ? 'soft' : 'primary') + '" data-a="print">' + (draft ? 'Print draft' : 'Print') + '</button><button type="button" class="btn ' + (draft ? 'primary' : 'soft') + '" data-a="x">' + (draft ? 'Back to the form' : 'Close') + '</button></div>' + (note ? '<div class="pv-note" role="status">' + note + '</div>' : '') + '<div class="pv-scroll"><div class="pv-fit"><div class="pv-page"></div></div><div class="pv-w"><span class="spin"></span>Making the pages</div></div>';
    document.body.appendChild(ov);
    var q = function (s) { return ov.querySelector(s); }, V = null, z = 1, sc = q('.pv-scroll'), pg = q('.pv-page');
    var zoom = function (v) { z = Math.max(.25, Math.min(2.5, v)); pg.style.transform = 'scale(' + z + ')'; var h = parseFloat(V.f.style.height); q('.pv-fit').style.cssText = 'width:' + V.W * z + 'px;height:' + h * z + 'px'; q('.pv-z em').textContent = Math.round(z * 100) + '%'; };
    var close = function () { ov.remove(); document.removeEventListener('keydown', key, true); if (back && back.focus) try { back.focus({ preventScroll: true }); } catch (x) { } };
    var key = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } else if ((e.ctrlKey || e.metaKey) && /^[ps]$/i.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (/p/i.test(e.key)) go(); } };
    var go = function () { if (!V) return; try { V.f.contentWindow.focus(); V.f.contentWindow.print(); } catch (x) { P().toast('Printing is not available here. Use Save as PDF.', true); } };
    document.addEventListener('keydown', key, true); q('[data-a="x"]').onclick = close; q('[data-a="print"]').onclick = go; q('[data-a="x"]').focus({ preventScroll: true });
    q('[data-a="in"]').onclick = function () { if (V) zoom(z * 1.2); }; q('[data-a="out"]').onclick = function () { if (V) zoom(z / 1.2); };
    q('[data-a="pdf"]').onclick = function () { if (!V) return; var b = this; P().busy(b, true); pdfOf(V).then(function (blob) { P().busy(b, false); var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = t.replace(/[\\/:*?"<>|]+/g, '-') + (draft ? ' DRAFT' : '') + '.pdf'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); P().toast('PDF saved.'); }).catch(function (x) { P().busy(b, false); P().toast((x && x.message) || 'Could not make the PDF.', true); }); };
    build(src, pg, draft).then(function (v) { f.remove(); if (!document.body.contains(ov)) return; V = v; v.d.addEventListener('keydown', key, true); q('.pv-w').remove(); q('.pv-n').textContent = t + ', ' + v.n + ' page' + (v.n === 1 ? '' : 's'); zoom(Math.min(1, (sc.clientWidth - (sc.clientWidth < 700 ? 16 : 56)) / v.W)); }).catch(function (x) { q('.pv-w').textContent = 'Could not make the preview. ' + ((x && x.message) || ''); });
    return true;
  }
  window.PE_PRINT_GO = function (f) { return open(f, false); }; window.PE_MAKEPDF = pdfFrom;
  window.PE_VIEW = { cuts: cuts, size: size, draft: function (run) { window.__peCapture = function (f) { open(f, true); }; try { run(); } catch (x) { window.__peCapture = null; throw x; } } };

  /* ---------- Preview / Print inside every form, before saving ---------- */
  function words(s) { return String(s || '').trim(); }
  /* an order prints the vendor's address and GSTIN, which the server adds after saving. Look them up here. */
  function vendor(name) {
    var S = P().S, v = {}, add = function (o) { if (o) ['name', 'name2', 'address', 'gstin', 'pan', 'code'].forEach(function (k) { if (!words(v[k]) && words(o[k])) v[k] = o[k]; }); }, vi = S.vi && S.vi[name];
    if (!name) return Promise.resolve(v);
    var row = function (rows) { return (rows || []).filter(function (x) { return x.name === name; })[0]; };
    add(row(S.cache.vendors)); add(P().findOpt('vendors', name)); add(vi && vi.vendor); if (words(v.address)) return Promise.resolve(v);
    var ask = P().ent('vendors') ? P().call('listRecords', S.token, 'vendors').then(function (r) { add(row(r && r.rows)); }) : Promise.resolve();
    return Promise.race([ask.catch(function () { }).then(function () { var last = vi && vi.pos && vi.pos[0]; if (words(v.address) || !last) return; return P().call('getRecord', S.token, 'po', last.id).then(function (g) { add(g && g.extra && g.extra.vendor); }).catch(function () { }); }), wait(6000)]).then(function () { return v; });
  }
  function fromForm(b) {
    var F = P().FORM(); if (!F) return; var d; try { d = P().formDraft(); } catch (x) { if (window.console) console.error(x); return P().toast('Could not make the preview. Check the form and try again.', true); }
    if (d.err) return P().toast(d.err, true);
    P().busy(b, true, 'Preparing');
    var on = function () { P().busy(b, false); }, x = {}; Object.keys(d.x || {}).forEach(function (k) { x[k] = d.x[k]; });
    (F.key === 'po' ? vendor(d.r.vendor) : Promise.resolve(null)).then(function (v) {
      on(); if (P().FORM() !== F) return; if (v) x.vendor = v;
      warn = F.key === 'po' && d.r.vendor && !words(v && v.address) ? 'Vendor address is not in the Vendor master. Add it before you send the order.' : F.key === 'quotes' && !d.r.vendor1 ? 'Add the vendors and rates to see the comparison.' : '';
      if (F.key === 'quotes' && !['1', '2', '3', '4'].some(function (n) { return d.r['vendor' + n]; })) return P().toast('Add the vendors and rates first.', true);
      window.PE_VIEW.draft(function () { P().printRecord(d.e, d.r, x); });
    }).catch(function (z) { on(); P().toast((z && z.message) || 'Could not make the preview.', true); });
  }
  var prev = window.PE_FORM_OPEN;
  window.PE_FORM_OPEN = function (key, F, isNew, setField) {
    if (prev) try { prev(key, F, isNew, setField); } catch (x) { }
    var df = document.querySelector('#pane .df'), sv = document.getElementById('fSave'); if (!df || !sv || document.getElementById('fView')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn soft'; b.id = 'fView'; b.title = 'See how the print will look. Nothing is saved. (Ctrl P)'; b.innerHTML = P().icon('print', 16) + 'Preview / Print'; b.onclick = function () { fromForm(b); };
    df.insertBefore(b, sv);
  };
  document.addEventListener('keydown', function (e) { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'p' || document.querySelector('.pv-ov')) return; var b = document.getElementById('fView'); if (b && P().FORM() && document.getElementById('drawer').classList.contains('open')) { e.preventDefault(); e.stopImmediatePropagation(); if (!b.disabled) b.click(); } }, true);
})();
