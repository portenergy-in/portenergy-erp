/* © 2026 Port Energy Private Limited. All rights reserved. Proprietary and confidential. */
/* PORT ENERGY ERP - easy quotation comparison (Dec 2026)
   1. match()   - finds the same item when vendors word it differently. Sizes / grades must agree.
   2. summary() - who is lowest, how much more the others are, what is missing.
   3. html()    - the simple result screen (winner line, vendor cards, item-wise rates).
   No server calls here. app.js passes the data and the money calculation (cmpCalc). */
(function (root) {
  'use strict';
  function num(v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rs(n) { n = r2(n); return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  /* ---------- item matching ---------- */
  var STOP = { of: 1, 'for': 1, 'with': 1, and: 1, the: 1, as: 1, per: 1, to: 1, 'in': 1, size: 1, dia: 1, diameter: 1, make: 1, type: 1, grade: 1, gr: 1, no: 1, nos: 1, thk: 1, thick: 1, thickness: 1, x: 1 };
  var SAME = { inches: 'inch', inch: 'inch', 'in.': 'inch', nb: 'nb', millimeter: 'mm', millimetre: 'mm', mtr: 'm', mtrs: 'm', meter: 'm', metre: 'm', meters: 'm', metres: 'm', coated: 'coat', coating: 'coat' };
  /* words of an item name. A number stays with its unit, so "8 mm x 12 m" is not "12 mm x 8 m". */
  function tokens(s) {
    var t = String(s || '').toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/''|["”″“]/g, ' inch ').replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1 x ')
      .replace(/(\d)\s*(millimet(?:er|re)s?|mm)\b/g, '$1mm ').replace(/(\d)\s*(inches|inch)\b/g, '$1inch ').replace(/(\d)\s*(met(?:er|re)s?|mtrs?|m)\b/g, '$1m ').replace(/(\d)\s*(nb|kgs?|mt)\b/g, '$1$2 ');
    var out = [];
    (t.match(/[a-z]*\d+(?:\.\d+)?[a-z]*|[a-z]+/g) || []).forEach(function (w) {
      w = SAME[w] || w; if (STOP[w]) return;
      var m = /^(\d+(?:\.\d+)?)([a-z]*)$/.exec(w); if (m) w = (+m[1]) + m[2];
      else if (!/\d/.test(w) && w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) w = w.replace(/s$/, '');
      out.push(w);
    });
    return out;
  }
  function near(a, b) {                    /* one spelling mistake in a longer word */
    if (a === b) return true; if (/^\d/.test(a) && /^\d/.test(b)) { var na = /^([\d.]+)([a-z]*)$/.exec(a), nb = /^([\d.]+)([a-z]*)$/.exec(b); return !!(na && nb && na[1] === nb[1] && (!na[2] || !nb[2])); }   /* 24 and 24 inch */
    if (/\d/.test(a + b) || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a[i] === b[i]) i++;
    var j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }
  /* s: 0..1. sure: nothing left over on either side. clash: both sides have a different word (LR / SR, ERW / seamless), so a person must choose. */
  function score(a, b) {
    var A = tokens(a), B = tokens(b); if (!A.length || !B.length) return { s: 0, sure: false };
    var left = B.slice(), hit = 0, la = [];
    var fuzzy = false;
    A.forEach(function (w) { var k = left.indexOf(w); if (k < 0) for (var i = 0; i < left.length; i++) if (near(w, left[i])) { k = i; fuzzy = true; break; } if (k > -1) { left.splice(k, 1); hit++; } else la.push(w); });
    var dig = function (w) { return /\d/.test(w); };
    if (la.some(dig) && left.some(dig)) return { s: 0, sure: false };           /* 24 inch is never 16 inch, X52 is never X60 */
    if (!hit) return { s: 0, sure: false };
    var words = A.concat(B).filter(function (w) { return !dig(w); }), wordHit = A.some(function (w) { return !dig(w) && B.some(function (z) { return near(w, z); }); });
    if (words.length && !wordHit) return { s: 0, sure: false };                 /* only the number is common */
    var s = 0.5 * (2 * hit / (A.length + B.length)) + 0.5 * (hit / Math.min(A.length, B.length));
    return { s: s, sure: !la.length && !left.length && !fuzzy, clash: !!(la.length && left.length) };
  }
  /* names: [text], cands: [{id, t}] -> [{id, sure, s}] ; each candidate is used once */
  function match(names, cands) {
    var all = [], out = names.map(function () { return { id: '', sure: false, s: 0 }; }), used = {}, done = {};
    names.forEach(function (n, i) { cands.forEach(function (c) { var r = score(n, c.t); if (r.s >= 0.55) all.push({ i: i, id: c.id, s: r.s + (r.sure ? 1 : 0), sure: r.sure, clash: r.clash }); }); });
    all.sort(function (a, b) { return b.s - a.s; });
    all.forEach(function (x) { if (used[x.id] || done[x.i]) return; used[x.id] = done[x.i] = 1; out[x.i] = { id: x.id, sure: x.sure, clash: x.clash, s: x.s }; });
    return out;
  }
  function unit(u) { u = String(u || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return ({ mtr: 'm', mtrs: 'm', meter: 'm', metre: 'm', meters: 'm', metres: 'm', rmt: 'm', rm: 'm', no: 'nos', each: 'nos', ea: 'nos', pcs: 'nos', pc: 'nos', nos: 'nos', ton: 'mt', tons: 'mt', tonne: 'mt', tonnes: 'mt', kgs: 'kg', ltr: 'l', ltrs: 'l', litre: 'l', sets: 'set' })[u] || u; }

  /* ---------- result ---------- */
  function summary(r, calc) {
    var lines = (r.lines || []).filter(function (l) { return l.item || [1, 2, 3, 4].some(function (n) { return num(l['r' + n]) > 0; }); });
    var q = lines.reduce(function (t, l) { return t + num(l.qty); }, 0);
    var vs = [1, 2, 3, 4].filter(function (n) { return r['vendor' + n]; }).map(function (n) {
      var c = calc(r, n, 'n', lines, q), miss = [];
      lines.forEach(function (l, i) { if (c.rates[i] == null) miss.push(l.item || 'Line ' + (i + 1)); });
      return { n: n, name: String(r['vendor' + n]), off: String(r['off' + n] || ''), c: c, net: r2(c.net), miss: miss, got: lines.length - miss.length, full: !!lines.length && !miss.length && c.net > 0, pay: r['pay' + n] || '', dly: r['dly' + n] || '', needFx: r['_needFx' + n] || '' };
    });
    var ok = vs.filter(function (v) { return v.full; }).sort(function (a, b) { return a.net - b.net; });
    ok.forEach(function (v, i) { v.rank = i + 1; v.more = r2(v.net - ok[0].net); });
    var rest = vs.filter(function (v) { return !v.full; }).sort(function (a, b) { return b.got - a.got; }), order = ok.concat(rest);
    var low = lines.map(function (l, i) { var m = Infinity, n = 0; vs.forEach(function (v) { var x = v.c.rates[i]; if (x != null) { n++; if (x < m) m = x; } }); return n > 1 ? m : null; });
    var tips = [];
    if (ok[0]) lines.forEach(function (l, i) { var a = ok[0].c.rates[i]; if (low[i] == null || !(a > low[i])) return; var o = vs.filter(function (v) { return v.c.rates[i] === low[i]; })[0]; tips.push({ item: l.item, d: r2(a - low[i]), t: r2((a - low[i]) * num(l.qty)), uom: l.uom || 'unit', other: tag(o) }); });
    tips.sort(function (a, b) { return b.t - a.t; });
    return { lines: lines, vs: order, ok: ok, low: low, tips: tips, l1: ok[0] || null };
  }
  function tag(v) { return v.name + (v.off ? ' (' + v.off + ')' : ''); }
  function headline(m) {
    var fx = m.vs.filter(function (v) { return v.needFx; })[0];
    if (fx) return { cls: 'wait', t: 'Enter the exchange rate for ' + tag(fx), s: 'The lowest vendor is shown after that.' };
    if (!m.l1) {
      var any = m.vs.some(function (v) { return v.got; });
      return any ? { cls: 'wait', t: 'Lowest vendor cannot be decided yet', s: 'No vendor has a rate for every item. See the missing items below.' } : null;
    }
    var k = m.ok.length, two = m.ok[1];
    var skip = m.vs.length - k, s = two ? (two.more ? rs(two.more) + ' less than ' + tag(two) + '.' : 'Same amount as ' + tag(two) + '. Compare payment and delivery.') : m.vs.length > 1 ? 'The other vendors have items without a rate. Ask them before you decide.' : 'Add one more vendor to compare.';
    if (two && skip) s += ' ' + skip + ' vendor' + (skip > 1 ? 's' : '') + ' not ranked: items missing.';
    return { cls: two ? 'ok' : 'wait', t: tag(m.l1) + (m.vs.length > 1 ? two && !two.more ? ' is lowest (tie)' : two ? ' is lowest' : ' is the only complete quotation' : ''), s: s };
  }
  function html(m, o) {
    o = o || {}; if (!m.vs.length || !m.lines.length) return '';
    var h = headline(m); if (!h) return '';
    var out = '<div class="qc"><div class="qc-top ' + h.cls + '" aria-live="polite"><div><b>' + esc(h.t) + '</b><span>' + esc(h.s) + '</span></div>' + (o.action || '') + '</div><div class="qc-cards">';
    m.vs.forEach(function (v) {
      var win = m.l1 === v;
      out += '<div class="qc-card' + (win ? ' win' : '') + '"><div class="qc-h"><b>' + esc(v.name) + (v.off ? '<small>' + esc(v.off) + '</small>' : '') + '</b><em>' + (v.rank ? 'L' + v.rank : 'Not ranked') + '</em></div>' +
        '<div class="qc-amt">' + (v.needFx || !v.got ? '-' : rs(v.net)) + '</div><div class="qc-more ' + (win ? 'q-g' : v.rank ? (v.more ? 'q-r' : 'q-g') : 'q-y') + '">' + (win ? 'Lowest' : v.rank ? (v.more ? rs(v.more) + ' more' : 'Same as lowest') : v.needFx ? 'Exchange rate needed' : v.miss.length + ' item' + (v.miss.length > 1 ? 's' : '') + ' without rate') + '</div>' +
        '<dl><dt>Items</dt><dd>' + v.got + ' of ' + m.lines.length + '</dd><dt>Payment</dt><dd>' + esc(v.pay || '-') + '</dd><dt>Delivery</dt><dd>' + esc(v.dly || '-') + '</dd></dl></div>';
    });
    out += '</div><div class="qc-scroll"><table class="qc-t"><thead><tr><th scope="col">Item</th>' + m.vs.map(function (v) { return '<th scope="col">' + esc(v.name) + (v.off ? '<small>' + esc(v.off) + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    var sec = null, any = m.lines.some(function (l) { return l.sec; });
    m.lines.forEach(function (l, i) {
      if (any && (l.sec || 'General') !== sec) { sec = l.sec || 'General'; out += '<tr class="qc-sec"><td colspan="' + (m.vs.length + 1) + '">' + esc(sec) + '</td></tr>'; }
      out += '<tr><td>' + esc(l.item) + '<small>' + esc(l.qty) + ' ' + esc(l.uom) + ', rate per ' + esc(l.uom || 'unit') + '</small></td>' + m.vs.map(function (v) {
        var x = v.c.rates[i]; if (x == null) return '<td class="nq">No rate</td>';
        return '<td class="' + (m.low[i] != null && x === m.low[i] ? 'low' : '') + '">' + rs(x) + (v.c.chg[i] && o.was ? '<small>was ' + rs(o.was(v.n, l)) + '</small>' : '') + '</td>';
      }).join('') + '</tr>';
    });
    var row = function (t, f, c) { return '<tr class="' + (c || 'qc-sub') + '"><td>' + t + '</td>' + m.vs.map(function (v) { return '<td>' + (v.needFx || !v.got ? '-' : f(v)) + '</td>'; }).join('') + '</tr>'; };
    out += row('Basic total', function (v) { return rs(v.c.sub); }) + row('GST', function (v) { return v.c.gst ? rs(v.c.gst) : '-'; }) + row('Freight / transport', function (v) { return v.c.tamt ? rs(v.c.tamt) : '-'; }) + row('Final amount', function (v) { return rs(v.net) + (v.full ? '' : ' *'); }, 'qc-tot') + '</tbody></table></div>';
    if (m.vs.some(function (v) { return v.got && !v.full; })) out += '<p class="note">* Not the full amount. This vendor has no rate for: ' + m.vs.filter(function (v) { return v.got && !v.full; }).map(function (v) { return '<b>' + esc(tag(v)) + '</b> - ' + esc(v.miss.slice(0, 5).join(', ') + (v.miss.length > 5 ? ' and ' + (v.miss.length - 5) + ' more' : '')); }).join('; ') + '</p>';
    if (m.l1 && m.tips.length) out += '<div class="qc-tip"><b>Ask ' + esc(tag(m.l1)) + ' to reduce</b>' + m.tips.slice(0, 3).map(function (t) { return '<div>' + esc(t.item) + ': ' + rs(t.d) + ' per ' + esc(t.uom) + ' above ' + esc(t.other) + ' (' + rs(t.t) + ' in total before GST)</div>'; }).join('') + '</div>';
    return out + '</div>';
  }
  root.PE_CMP = { tokens: tokens, score: score, match: match, unit: unit, summary: summary, html: html, headline: headline, rs: rs };
})(typeof window === 'undefined' ? globalThis : window);
