/* © 2026 Port Energy Private Limited. All rights reserved. Proprietary and confidential. */
/* PORT ENERGY ERP - PO terms that follow the material (Dec 2026)
   Base: company standard purchase order (PEPL/SMT/A001/26-27) + the clauses approved in the MD review.
   build()  - writes the supply terms for the items, qty, freight, site and payment terms of the order.
   sync()   - keeps the form up to date. A box that a person has changed is never overwritten.
   LD, Indemnity, Arbitration and Taxes are not touched here. Work / Service Orders are not touched.
   TO ADD A MATERIAL TYPE: add one object to CATS (first match wins, so keep the narrow ones on top). */
(function (root) {
  'use strict';
  var DUR = 'life', CON = 'use', EXP = 'shelf';      /* warranty style: durable / consumable / has expiry date */
  var CATS = [
    { k: 'machine', l: 'Machinery and equipment', re: /\b(machines?|pumps?|compressors?|generators?|gen ?set|dg set|motors?|gear ?box|blasting (?:pot|unit|hopper)|cranes?|winch|hoists?|tank mixer|mixers?|rectifiers?)\b/, w: DUR,
      pack: 'Pack the equipment on a rigid base or in a crate, with all accessories, spares and tools in a marked box.', chk: 'model, rating, serial number and accessories',
      load: 'Fix the equipment firmly to the truck bed and cover it from rain. Lift it only from the lifting points.', insp: 'model, serial number, rating plate, accessories and a trial run',
      cert: 'Submit the manufacturer test report, operation manual and warranty card with the serial number.', basis: 'the delivery challan and a successful trial run' },
    { k: 'valve', l: 'Valves', re: /\b(valves?|actuators?|strainers?)\b/, w: DUR,
      pack: 'Close both ends of every valve with end caps, protect the flange faces and the spindle, and pack in a wooden box.', chk: 'type, size, pressure class, end connection and material grade',
      load: 'Do not lift a valve by its hand wheel or spindle.', insp: 'size, pressure class, tag / serial number, flange drilling, body condition and smooth operation',
      cert: 'Submit the manufacturer test certificate with the hydro test and seat leak test report and the serial number of each valve.', basis: 'the quantity accepted at site' },
    { k: 'abrasive', l: 'Blasting abrasive', re: /\b(copper slags?|slags?|garnet|steel grit|steel shots?|grit|abrasives?|blasting (?:sand|media))\b/, w: CON, use: 'for blasting work',
      pack: 'Supply the material filtered, dry and free from dust, oil and foreign matter, in sound bags. Mark the net weight on every bag.', chk: 'grade, grain size, bag weight and dryness',
      load: 'Stack the bags evenly and cover the load with a tarpaulin, so that no bag gets wet, torn or falls in transit.', insp: 'grain size, dryness, dust content, bag condition and total weight',
      cert: 'Submit the latest batch certificate of the material with the grain size (sieve) analysis and your internal test report.', basis: 'the final weighbridge slip' },
    { k: 'weld', l: 'Welding consumables', re: /\b(electrodes?|welding rods?|filler (?:wires?|rods?)|welding wires?|flux|e ?7018|e ?6013|e ?6010|e ?8018|er ?70s)\b/, w: EXP,
      pack: 'Supply in the original sealed packets with the batch number and size readable on every packet.', chk: 'brand, AWS classification, size and batch number',
      load: 'Keep the packets dry and do not drop or bend them.', insp: 'brand, classification, size, batch number and packet seal. Wet, open or damaged packets will be rejected',
      cert: 'Submit the manufacturer batch test certificate for every batch supplied.', basis: 'the quantity accepted at site' },
    { k: 'paint', l: 'Paint and coating material', re: /\b(paints?(?! brush)|primers?|epoxy|epoxies|thinners?|enamel|zinc phosphate|polyurethane|coal tar|wrapping tape|coating tape|glass flakes?|coating material|adhesives?|hardeners?|putty)\b/, w: EXP,
      pack: 'Supply in the original sealed containers with the brand, shade, batch number, manufacturing date and expiry date readable.', chk: 'brand, shade, batch number, expiry date and matching base and hardener quantity',
      load: 'Load the containers upright, away from heat and flame, and follow the safety rules for inflammable material.', insp: 'seal, brand, shade, batch number, expiry date and leakage',
      cert: 'Submit the manufacturer batch test certificate, the technical data sheet (TDS) and the material safety data sheet (MSDS).', basis: 'the quantity accepted at site' },
    { k: 'hdpe', l: 'HDPE pipes and fittings', re: /\b(hdpe|pe ?100|pe ?80|electro ?fusion|pvc|upvc|cpvc)\b/, w: DUR,
      pack: 'Close the pipe ends with caps and tie coils and bundles with soft straps, not with wire.', chk: 'grade, outer diameter, pressure rating (PN / SDR), length and marking',
      load: 'Support the pipes along the full length. Do not drag them or place them on sharp edges, and use soft slings.', insp: 'marking, outer diameter, wall thickness, ovality, length and surface scratches',
      cert: 'Submit the manufacturer test certificate with the batch number, as per the standard stated in this order.', basis: 'the length and quantity measured and accepted at site' },
    { k: 'fitting', l: 'Pipe fittings and flanges', re: /\b(flanges?|bends?|elbows?|tees?|reducers?|gaskets?|stud ?bolts?|studs?|bolts?|nuts?|fasteners?|couplings?|end caps?|pipe fittings?|fittings?|olets?|weldolets?|spools?)\b/, w: DUR,
      pack: 'Protect the bevel ends, threads and flange faces, and pack size-wise in marked boxes or bundles.', chk: 'size, schedule / class, material grade and heat number',
      load: 'Load size-wise, so that the machined faces do not rub against each other.', insp: 'size, schedule / class, heat number marking, bevel or face finish and dimensions',
      cert: 'Submit the mill / manufacturer test certificate that matches the heat number marked on the material.', basis: 'the quantity accepted at site' },
    { k: 'pipe', l: 'Steel pipes', re: /\b(pipes?|pipelines?|tubes?|api ?5l|3lpe|erw|ssaw|lsaw|seamless)\b/, w: DUR,
      pack: 'Close both ends of every pipe with end caps and protect the bevel ends. Write the pipe number, heat number, size and length on every pipe.', chk: 'grade, outer diameter, wall thickness, length and heat number',
      load: 'Use padded supports and nylon slings, and lock the pipes on both sides so that they do not roll. Do not use bare wire rope on the pipe or its coating.', insp: 'outer diameter, wall thickness, length, straightness, bevel ends, heat number and coating condition (if coated)',
      cert: 'Submit the mill test certificate that matches the heat number of every pipe. For coated pipe, submit the coating inspection report also.', basis: 'the length and quantity measured and accepted at site' },
    { k: 'steel', l: 'Structural steel and plates', re: /\b(plates?|angles?|channels?|beams?|ismb|ismc|isa|h ?beams?|i ?beams?|rebars?|tmt|chequered|gratings?|(?:gi|ms|ss|steel|roofing|aluminium|corrugated|metal) sheets?|flats?|structural steel|purlins?|round bars?|square bars?)\b/, w: DUR,
      pack: 'Bundle the material size-wise and tag every bundle with the size, grade and heat number.', chk: 'section size, thickness, grade, length and heat number',
      load: 'Use wooden packing between the layers, so that the material does not bend in transit.', insp: 'size, thickness, straightness, rust or pitting, heat number and total weight',
      cert: 'Submit the mill test certificate that matches the heat number of the material.', basis: 'the final weighbridge slip' },
    { k: 'electrical', l: 'Electrical items', re: /\b(cables?|wires?(?! ?rope)|switch(?:es|gear)?|panels?|mcbs?|mccbs?|lights?|lamps?|led|luminaires?|earthing|conduits?|transformers?|lugs|glands?|db box|sockets?)\b/, w: DUR,
      pack: 'Supply in the original company packing. Seal the cable ends and supply cable on drums or in coils.', chk: 'make, rating, size, length and model number',
      load: 'Keep the material dry and do not drop the drums.', insp: 'make, rating, length, physical damage and, for cables, insulation resistance',
      cert: 'Submit the manufacturer test certificate / routine test report and the warranty card, if any.', basis: 'the quantity accepted at site' },
    { k: 'cement', l: 'Cement and concrete', re: /\b(cement|concrete|rmc|ready ?mix|grout|admixtures?|mortar)\b/, w: EXP,
      pack: 'Supply fresh and dry material. The week / date of manufacture and the grade shall be readable on every bag. Ready-mix concrete shall reach the site within its workable time.', chk: 'brand, grade and manufacturing date',
      load: 'Protect the material from rain and moisture during transit and unloading.', insp: 'brand, grade, manufacturing date, lumps and bag condition. For ready-mix concrete, slump and cube samples at site',
      cert: 'Submit the manufacturer test certificate for the week / batch supplied. For ready-mix concrete, submit the batch report with every truck.', basis: 'the quantity accepted at site' },
    { k: 'civil', l: 'Sand, aggregate and civil material', re: /\b(m ?sand|p ?sand|river sand|sand|aggregates?|jelly|metal 20 ?mm|gravel|gsb|wmm|murram|bricks?|blocks?|boulders?|filling earth|red earth|quarry dust)\b/, w: CON,
      pack: 'Supply clean material, free from clay, roots and foreign matter.', chk: 'grade, size and cleanliness',
      load: 'Cover the load with a tarpaulin and do not overload the vehicle.', insp: 'size, cleanliness, moisture and quantity in every vehicle',
      cert: 'Submit the sieve analysis / quality test report of the source and the valid transit pass, where it applies.', basis: 'the weighbridge slip or the volume measured at site' },
    { k: 'gas', l: 'Industrial gases', re: /\b(oxygen|acetylene|argon|nitrogen|lpg|co2|da gas|industrial gas(?:es)?)\b/, w: CON,
      pack: 'Supply in tested cylinders with valve caps, clear colour marking and a readable test due date.', chk: 'gas type, purity, filled weight / pressure and cylinder test due date',
      load: 'Transport the cylinders upright, tied and with valve caps, as per the gas cylinder safety rules.', insp: 'gas type, filled weight / pressure, valve leakage and cylinder test date',
      cert: 'Submit the gas purity / batch certificate.', basis: 'the filled cylinders accepted at site' },
    { k: 'ppe', l: 'Safety items / PPE', re: /\b(helmets?|safety shoes?|gum ?boots?|gloves?|goggles?|harness|safety belts?|reflective jackets?|jackets?|coveralls?|ear ?plugs?|masks?|respirators?|ppe|fire extinguishers?|safety nets?|barricad\w+)\b/, w: DUR,
      pack: 'Pack size-wise, with the size and quantity marked on every box.', chk: 'make, model, size and the valid ISI / CE marking',
      load: 'Keep the material dry and clean.', insp: 'make, size, ISI / CE marking, manufacturing date and damage',
      cert: 'Submit the manufacturer conformity certificate that shows the valid ISI / CE standard.', basis: 'the quantity accepted at site' },
    { k: 'tools', l: 'Tools and small consumables', re: /\b(tools?|wire ropes?|pp ropes?|ropes?|grinders?|drill\w*|cutting (?:wheels?|discs?)|grinding (?:wheels?|discs?)|spanners?|wrench\w*|brush(?:es)?|rollers?|emery|sand ?papers?|hoses?|nozzles?|slings?|shackles?|chain blocks?|ladders?|tarpaulins?)\b/, w: DUR,
      pack: 'Supply in the original company packing.', chk: 'make, model, size and rating',
      load: 'Pack loose items in boxes, so that nothing is lost or damaged.', insp: 'make, size, rating and working condition',
      cert: 'Submit the warranty card. For lifting tools, submit the valid load test certificate.', basis: 'the quantity accepted at site' },
    { k: 'general', l: 'General material', re: null, w: DUR,
      pack: 'Pack the material properly for safe transport.', chk: 'part number, brand, size, dimension and quantity',
      load: 'Protect the material from rain and damage in transit.', insp: 'specification, size, quantity and physical condition',
      cert: 'Submit the manufacturer / batch test certificate of the material, where it applies.', basis: 'the quantity accepted at site' }
  ];
  var KEYS = ['tAddScope', 'tDelivery', 'tTransport', 'tPayment', 'tTestCert', 'tInspection', 'tWarranty'];
  var LABEL = { tAddScope: 'Additional Scope', tDelivery: 'Delivery', tTransport: 'Transportation', tPayment: 'Payment', tTestCert: 'Test Certificate', tInspection: 'Inspection', tWarranty: 'Warranty' };
  function num(v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
  function money(n) { return 'Rs. ' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function cat(k) { return CATS.filter(function (c) { return c.k === k; })[0]; }
  function detect(t) { t = ' ' + String(t || '').toLowerCase().replace(/[_\-\/,()]/g, ' ') + ' '; return CATS.filter(function (c) { return c.re && c.re.test(t); })[0] || null; }
  function join(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function clean(s) { return String(s || '').replace(/^\s*supply\s*(and\s*(delivery|transportation)\s*)?of\s*/i, '').replace(/\s+/g, ' ').trim(); }
  /* short name for sentences: a long description is cut to the material word */
  function short(item, c) {
    var s = clean(item); if (s.length <= 45) return s;
    var m = c && c.re && c.re.exec(s.toLowerCase()); return m ? s.substr(m.index, m[0].length) : s.slice(0, 45).replace(/\s+\S*$/, '');
  }
  function read(r, lines, pick) {
    var L = (lines || []).filter(function (l) { return clean(l.item); }), sub = detect(String(r.subject || '').replace(/^\s*order for supply of/i, '')), cs = [];
    L.forEach(function (l) { var c = pick ? cat(pick) : detect(l.item) || detect(l.desc) || (sub || cat('general')); if (cs.indexOf(c) < 0) cs.push(c); l = null; });
    if (!L.length) { if (pick) cs = [cat(pick)]; else if (sub) cs = [sub]; else return null; }
    if (cs.length > 1) cs = cs.filter(function (c) { return c.k !== 'general'; });
    var names = []; L.forEach(function (l) { var n = short(l.item, pick ? cat(pick) : detect(l.item)); if (names.indexOf(n) < 0) names.push(n); });
    var mat = !names.length ? cs[0].l.toLowerCase().replace(/hdpe/, 'HDPE').replace(/ppe/, 'PPE') : names.length <= 3 && names.join('').length < 100 ? join(names) : names[0] + ' and other items';
    var u = {}; L.forEach(function (l) { u[String(l.uom || '')] = 1; });
    var one = Object.keys(u).length === 1 && Object.keys(u)[0], q = L.reduce(function (t, l) { return t + num(l.qty); }, 0);
    return { cs: cs, mat: mat, uom: one || '', qty: one ? q : 0, names: names };
  }
  /* one line for one material type; "Valves: ..." for each type when the order has several */
  function per(cs, f) { return cs.length === 1 ? f(cs[0]) : cs.map(function (c) { return c.l + ': ' + f(c); }).join('\n'); }
  function low(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function build(r, lines, o) {
    o = o || {}; var x = read(r, lines, o.pick); if (!x) return null;
    var cs = x.cs, mat = x.mat, site = r.project ? 'our site (' + r.project + ')' : 'our site', months = num(o.months) || 18, t = {};
    t.tAddScope = per(cs, function (c) { return c.pack; }) + '\nBefore dispatch, the supplier shall check every item against this order for ' + (cs.length === 1 ? cs[0].chk : 'the correct product, size, grade and quantity') + '.\nIf any material is found wrong, damaged or short on receipt, the supplier shall take it back at their own cost and replace it free of cost.';
    t.tDelivery = 'Please process this order for ' + mat + ' immediately from the date of receipt of the order and complete the delivery at ' + site + ' within the period stated above.';
    var fr = num(r.freight), rate = fr && x.qty ? fr / x.qty : 0, exact = rate && Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-6;
    t.tTransport = 'Unless stated otherwise in this order, the supplier shall arrange the transport of ' + mat + ' from their works to ' + site + '.' +
      (fr ? ' Transport charges are ' + money(fr) + (exact ? ' (' + money(rate) + ' per ' + x.uom + ' x ' + x.qty + ' ' + x.uom + ')' : '') + ', as included in this order, and are payable as per the payment terms.' : ' No separate transport charge is payable unless it is shown in this order.') +
      '\nLoad the material only after QAP / QC clearance. Before dispatch, share the truck number, driver name and driver phone number by WhatsApp and email.\n' + per(cs, function (c) { return c.load; }) +
      '\nThe supplier is responsible for the material until it is safely received at site, and shall generate the e-way bill for the transport, where it applies.\nIf wrong material is supplied, the supplier shall bear all expenses, including the return transport and the re-supply.';
    var pay = String((r.paymentTerms === 'Customize' ? r.payCustom : r.paymentTerms) || ''), bs = cs.map(function (c) { return c.basis; }).filter(function (b, i, a) { return a.indexOf(b) === i; }), basis = bs.length === 1 ? bs[0] : 'the quantity / weight of each material accepted at site';
    var part = /\d\s*%|\bbalance\b/i.test(pay) && /advance/i.test(pay), full = !part && (/against po/i.test(pay) || /^\s*(100\s*%\s*)?advance\s*$/i.test(pay));
    t.tPayment = full ? 'Payment is released against this order after your acceptance of the order. The supplier remains responsible for quantity and quality until the material is accepted at our site. Any shortage found against ' + basis + ' shall be supplied or refunded.'
      : (part ? 'The advance is calculated on the basic value of the material only (without GST and transport) and is paid after your acceptance of this order.\nThe balance payment' : 'Payment') + ' will be processed after the material reaches our site and the quality check and unloading are completed, against ' + basis + '. The tax invoice and all certificates shall be submitted for payment.';
    var base = String(o.defs && o.defs.tTestCert || '').trim();
    t.tTestCert = per(cs, function (c) { return c.cert; }) + (base ? '\n' + base : '');
    t.tInspection = 'PEPL will engage our QC team as per our client requirement. ' + (cs.length === 1 ? 'At site, ' + mat + ' will be checked for ' + cs[0].insp + '.' : 'At site, the material will be checked as below.\n' + per(cs, function (c) { return c.insp.charAt(0).toUpperCase() + c.insp.slice(1) + '.'; })) +
      '\nThe batch / manufacturer certificate and the test parameters will be verified against the approved QAP, where it applies. Material that does not meet this order will be rejected.';
    t.tWarranty = per(cs, function (c) {
      if (c.w === CON) return 'This is a consumable material, so a period warranty does not apply. The supplier guarantees the quality and quantity as per this order and the batch certificate. Material that does not meet the order will be replaced free of cost.';
      if (c.w === EXP) return 'The material shall be fresh stock with enough balance shelf life for our use at site. Expired, set or defective material will be replaced free of cost.';
      return months + ' months replacement warranty from the date of supply, against the invoice. Any manufacturing defect found in this period will be replaced free of cost, including transport. Warranty is not AMC.';
    });
    t.subject = 'Order for supply of ' + mat + (cs.length === 1 && cs[0].use ? ' ' + cs[0].use : '') + (r.project ? ' at ' + r.project : '');
    return { t: t, cs: cs, mat: mat, dur: cs.some(function (c) { return c.w === DUR; }) };
  }
  root.PE_TERMS = { build: build, detect: detect, CATS: CATS, KEYS: KEYS };

  /* ---------- order form ---------- */
  if (typeof document === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); }, tm = 0, cur = null;
  function same(a, b) { return String(a == null ? '' : a).replace(/\r/g, '').trim() === String(b == null ? '' : b).replace(/\r/g, '').trim(); }
  function supply(F) { return !/^(Work|Service) Order$/.test(F.rec.orderType || ''); }
  function esc(s) { return window.PE.esc(s); }
  function grow(k) { var el = $('pane').querySelector('.fgrid [data-k="' + k + '"]'); if (el && el.scrollHeight) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, 420) + 'px'; } }
  function run(F, force) {
    var st = F.tt; if (!st || !$('ptBox')) return;
    var on = supply(F); $('ptBox').style.display = on ? '' : 'none';
    var b = on ? build(F.rec, F.lines, { pick: st.pick, months: st.months, defs: st.defs }) : null, edited = [];
    KEYS.concat('subject').forEach(function (k) {
      if (!(k in F.rec) || (force && k === 'subject')) return;
      var v = F.rec[k], mine = st.auto && (same(v, st.last[k]) || same(v, st.defs[k]) || same(v, '')), want = b ? b.t[k] : st.defs[k];
      if (!mine && !(force && b)) { if (k !== 'subject') edited.push(k); return; }
      if (want == null || document.activeElement && document.activeElement.dataset && document.activeElement.dataset.k === k && !force) return;
      st.last[k] = want; if (!same(v, want)) { st.set(k, want); grow(k); }
    });
    if (force && b) { st.auto = true; edited = []; }
    var sel = $('ptSel'), nm = b ? b.cs.map(function (c) { return c.l; }).join(', ') : '';
    sel.options[0].textContent = 'Automatic' + (!st.pick && nm ? ': ' + nm : '');
    $('ptMw').style.display = b && b.dur ? '' : 'none';
    $('ptNote').innerHTML = !b ? 'Add the items. The terms will be written for that material.' : !st.auto ? 'This order keeps its saved terms. Tap the button to write them again for ' + esc(b.mat) + '.' :
      'Terms are written for <b>' + esc(b.mat) + '</b>. Read them once before you submit.' + (edited.length ? ' Not changed, because you edited: ' + edited.map(function (k) { return LABEL[k]; }).join(', ') + '.' : '');
    st.edited = edited; var bt = $('ptGo'); bt.style.display = b && (edited.length || !st.auto) ? '' : 'none'; bt.textContent = 'Write the terms again'; st.sure = false;
  }
  var prev = window.PE_FORM_OPEN;
  window.PE_FORM_OPEN = function (key, F, isNew, setField) {
    if (prev) try { prev.apply(this, arguments); } catch (x) { }
    cur = null; if (key !== 'po' || !$('fg2') || !('tInspection' in F.rec)) return;
    try {
      var defs = {}, T = (window.PE.S.sess.config || {}).poTerms || {}; KEYS.forEach(function (k) { defs[k] = T[k] || ''; });
      var sf = F.e.fields.filter(function (f) { return f.k === 'subject'; })[0]; defs.subject = sf && sf.def || 'Order for supply of ';
      F.tt = { defs: defs, last: {}, auto: !!isNew, pick: '', months: 18, set: setField, edited: [] };
      $('fg2').insertAdjacentHTML('beforebegin', '<div id="ptBox" class="pt"><div class="pt-r"><label class="f" for="ptSel">Material type for the terms</label><select class="in" id="ptSel"><option value="">Automatic</option>' + CATS.map(function (c) { return '<option value="' + c.k + '">' + esc(c.l) + '</option>'; }).join('') + '</select></div>' +
        '<div class="pt-r" id="ptMw"><label class="f" for="ptM">Warranty (months)</label><input class="in" id="ptM" type="number" min="1" max="120" value="18"></div><button class="btn soft sm" id="ptGo" type="button"></button><p class="note" id="ptNote" aria-live="polite"></p></div>');
      $('ptSel').onchange = function () { F.tt.pick = this.value; run(F); };
      $('ptM').oninput = function () { F.tt.months = this.value; run(F); };
      $('ptGo').onclick = function () {
        if (!F.tt.sure) { F.tt.sure = true; this.textContent = 'Replace the present text? Tap again'; return; }
        run(F, true); window.PE.toast('Terms are written again for this material.');
      };
      cur = F; run(F);
    } catch (x) { console.error(x); }
  };
  window.PE_TERMS.sync = function (F, now) { clearTimeout(tm); if (!F || F !== cur || !F.tt) return; if (now) return run(F); tm = setTimeout(function () { if (F === cur && $('ptBox')) run(F); }, 350); };
})(typeof window === 'undefined' ? globalThis : window);
