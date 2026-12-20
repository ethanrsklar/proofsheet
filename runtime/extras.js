// Cart, checkout, bookings, sign-ups, search and the other parts that need a script. No dependencies.
(function () {
  var d = document, me = d.currentScript || d.querySelector('script[data-mode]'), O = me.dataset, live = O.mode === 'live';
  var $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var E = function (tag, at, kids) { var n = d.createElement(tag); for (var k in at || {}) { if (k === 'text') n.textContent = at[k]; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), at[k]); else if (at[k] === true) n.setAttribute(k, ''); else if (at[k] != null && at[k] !== false) n.setAttribute(k, at[k]); } [].concat(kids || []).forEach(function (c) { if (c != null && c !== false) n.append(c); }); return n; };
  var store = { get: function (k, f) { try { var v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var dig = (function () { try { return new Intl.NumberFormat('en', { style: 'currency', currency: O.cur }).resolvedOptions().maximumFractionDigits; } catch (e) { return 2; } })(), unit = Math.pow(10, dig);
  var money = function (m) { try { return new Intl.NumberFormat(O.lang, { style: 'currency', currency: O.cur, minimumFractionDigits: m % unit ? dig : 0 }).format(m / unit); } catch (e) { return m / unit + ' ' + O.cur; } };
  var send = function (url, body) { return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(function () { throw new Error('The connection dropped. Try again.'); }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'That did not work. Try again.'); return j; }); }); };
  var slug = function (s) { return String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); };
  var dialog = function (cls, label) { var x = E('dialog', { class: cls, 'aria-label': label }); d.body.append(x); x.addEventListener('click', function (e) { if (e.target === x) x.close(); }); return x; };
  var t0 = Date.now();

  /* announcement bar, pop-up, cookies */
  var bar = $('[data-bar]');
  if (bar) { if (store.get('ps-bar') === bar.dataset.bar) bar.remove(); else if ($('button', bar)) $('button', bar).onclick = function () { store.set('ps-bar', bar.dataset.bar); bar.remove(); }; }
  var run = function () { var h = $('#held'); if (!h) return; $$('script', h.content).forEach(function (s) { var n = d.createElement('script'); for (var i = 0; i < s.attributes.length; i++) n.setAttribute(s.attributes[i].name, s.attributes[i].value); n.textContent = s.textContent; s.replaceWith(n); }); d.head.append(h.content); h.remove(); };
  var ck = $('.ckn'), ok = store.get('ps-cookies');
  if (ck) { if (ok === 'yes') run(); else if (!ok) { ck.hidden = false; $$('[data-ck]', ck).forEach(function (b) { b.onclick = function () { store.set('ps-cookies', b.dataset.ck); ck.hidden = true; if (b.dataset.ck === 'yes') run(); }; }); } }
  var pop = $('.pops');
  if (pop) { var seen = store.get('ps-pop', {}); if (!(seen.k === pop.dataset.key && Date.now() - seen.t < pop.dataset.days * 864e5)) setTimeout(function () { if ($('dialog[open]')) return; pop.showModal(); store.set('ps-pop', { k: pop.dataset.key, t: Date.now() }); }, pop.dataset.delay * 1000); $('.px', pop).onclick = function () { pop.close(); }; pop.addEventListener('click', function (e) { if (e.target === pop) pop.close(); }); }

  /* forms that post in the background: newsletter, waitlist, comments */
  $$('form[data-join],form[action="/_ps/comment"]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation(); var msg = $('.fmsg', f), b = $('button:not([type=button])', f), data = { t: Date.now() - t0, list: f.dataset.join, item: f.dataset.item }; new FormData(f).forEach(function (v, k) { data[k] = v; });
      b.disabled = true; send(f.dataset.join ? '/_ps/join' : '/_ps/comment', data).then(function (r) { f.reset(); msg.textContent = r.message || f.dataset.done || 'Done.'; }).catch(function (x) { msg.textContent = x.message; }).then(function () { b.disabled = false; });
    }, true);
  });
  $$('[data-reply]').forEach(function (b) { b.onclick = function () { var f = $('.talk form'); f.parent.value = b.dataset.reply; b.closest('li').append(f); $('button:not([type=button])', f).textContent = 'Reply to ' + b.dataset.name; f.name.focus(); }; });
  $$('fieldset[data-min]').forEach(function (s) { var bx = $$('input', s), up = function () { bx[0].setCustomValidity(bx.some(function (x) { return x.checked; }) ? '' : 'Choose at least one.'); }; up(); s.addEventListener('change', up); });

  /* lists: categories, show more */
  $$('.s-listing').forEach(function (s) {
    var l = $$('.cd2', s), fb = $$('.cfil button', s), moreB = $('[data-more]', s), shown = moreB ? +moreB.dataset.more : Infinity, test = null;
    var draw = function () { var n = 0, left = 0; l.forEach(function (a) { var hit = !test || test(a); if (hit) n++; a.hidden = !hit || n > shown; if (hit && n > shown) left++; }); if (moreB) moreB.parentNode.hidden = !left; $$('.chs section', s).forEach(function (x) { x.hidden = !$$('.cd2', x).some(function (a) { return !a.hidden; }); }); };
    fb.forEach(function (b) { b.onclick = function () { fb.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); test = b.dataset.cat ? function (a) { return a.dataset.cats.split('|').indexOf(b.dataset.cat) >= 0; } : null; draw(); }; });
    if (moreB) moreB.onclick = function () { shown += +moreB.dataset.more; draw(); };
    var hash = function () { var m = /^#(cat|tag|month)-(.+)$/.exec(location.hash); if (!m) return; test = function (a) { return m[1] === 'month' ? a.dataset.month === m[2] : a.dataset[m[1] === 'cat' ? 'cats' : 'tags'].split('|').some(function (x) { return slug(x) === m[2]; }); }; fb.forEach(function (b) { b.setAttribute('aria-pressed', m[1] === 'cat' && slug(b.dataset.cat) === m[2]); }); draw(); s.scrollIntoView(); };
    addEventListener('hashchange', hash); hash();
  });

  /* search */
  var idx, load = function () { return idx || (idx = fetch(O.search).then(function (r) { return r.json(); }).catch(function () { idx = null; throw new Error('Search did not load. Try again.'); })); };
  var root = O.search.replace(/search\.json$/, '');
  function find(q, out) {
    var w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) { out.replaceChildren(); return; }
    load().then(function (l) {
      var r = l.map(function (p) { var t = p.t.toLowerCase(), x = (p.d + ' ' + p.x).toLowerCase(), n = 0; for (var i = 0; i < w.length; i++) { var a = t.indexOf(w[i]) >= 0, b = x.indexOf(w[i]) >= 0; if (!a && !b) return [0]; n += a ? 5 : 1; } return [n, p]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 30);
      out.replaceChildren.apply(out, r.length ? r.map(function (x) { var p = x[1]; return E('a', { class: 'hit', href: root + p.u.replace(/^\//, '') }, [p.i && E('img', { src: live || /^(blob|https?):/.test(p.i) ? p.i : root + p.i, alt: '' }), E('span', {}, [E('strong', { text: p.t }), E('span', { class: 'meta', text: p.d || p.x.slice(0, 140) })])]); }) : [E('p', { class: 'meta', text: 'Nothing matches "' + q + '".' })]);
    }).catch(function (e) { out.textContent = e.message; });
  }
  var wire = function (f, out) { var go = function (e) { if (e) e.preventDefault(); find(f.q.value, out); }, t; f.addEventListener('submit', go); f.addEventListener('input', function () { clearTimeout(t); t = setTimeout(go, 160); }); };
  $$('[data-search]').forEach(function (f) { if (f.tagName === 'FORM') wire(f, f.nextElementSibling); });
  var fb = $('[data-find]'), fd;
  if (fb) fb.onclick = function () { if (!fd) { fd = dialog('fdlg', 'Search'); var out = E('div', { class: 'sr2', 'aria-live': 'polite' }), f = E('form', { class: 'sf', role: 'search' }, [E('input', { type: 'search', name: 'q', placeholder: 'Search', 'aria-label': 'Search' }), E('button', { type: 'button', class: 'alt2', text: 'Close', onclick: function () { fd.close(); } })]); fd.append(f, out); wire(f, out); } fd.showModal(); };

  /* calendar */
  $$('[data-cal]').forEach(function (box) {
    var ev = $$('[data-day]', box).map(function (a) { return { a: a, s: a.dataset.day, e: a.dataset.end }; }), list = $('ul', box); if (!ev.length) return; var mon = box.dataset.cal === '1' ? 1 : 0, lang = box.dataset.lang;
    var iso = function (t) { return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }, now = iso(new Date()); var next = ev.filter(function (x) { return x.e >= now; })[0] || ev[ev.length - 1]; var at = new Date(+next.s.slice(0, 4), +next.s.slice(5, 7) - 1, 1);
    var h = E('h3', { class: 'h3', 'aria-live': 'polite' }), g = E('div', { class: 'calg' }), mv = function (n) { return function () { at = new Date(at.getFullYear(), at.getMonth() + n, 1); draw(); }; };
    function draw() {
      h.textContent = at.toLocaleDateString(lang, { month: 'long', year: 'numeric' }); g.replaceChildren(); for (var i = 0; i < 7; i++) g.append(E('span', { class: 'meta', text: new Date(2023, 0, 1 + i + mon).toLocaleDateString(lang, { weekday: 'short' }) }));
      var st = new Date(at); st.setDate(1 - (at.getDay() - mon + 7) % 7); for (var k = 0; k < 42; k++) { var t = new Date(st.getFullYear(), st.getMonth(), st.getDate() + k), s = iso(t); if (k >= 35 && t.getMonth() !== at.getMonth() && k % 7 === 0) break; g.append(E('div', { class: 'cday' + (t.getMonth() !== at.getMonth() ? ' out' : '') + (s === now ? ' now' : '') }, [E('b', { text: t.getDate() })].concat(ev.filter(function (x) { return x.s <= s && (x.e || x.s) >= s; }).map(function (x) { return E('a', { href: x.a.href, text: $('.ct', x.a).textContent }); })))); }
    }
    draw(); box.prepend(E('div', { class: 'calh' }, [E('button', { type: 'button', class: 'alt2', text: 'Previous', onclick: mv(-1) }), h, E('button', { type: 'button', class: 'alt2', text: 'Next', onclick: mv(1) })]), g); list.classList.add('callist');
  });

  /* countdown, tabs, share, course progress */
  $$('[data-to]').forEach(function (c) { var b = $$('b', c), tick = function () { var l = c.dataset.to - Date.now(); if (l <= 0) { clearInterval(iv); c.replaceChildren(E('p', { class: 'h2', text: c.dataset.over })); return; } [l / 864e5, l / 36e5 % 24, l / 6e4 % 60, l / 1e3 % 60].forEach(function (v, i) { b[i].textContent = ('0' + Math.floor(v)).slice(v >= 100 ? -3 : -2); }); }, iv = setInterval(tick, 1000); tick(); });
  $$('[data-tabs]').forEach(function (t) { var b = $$('[role=tab]', t), p = $$('[role=tabpanel]', t), go = function (i) { b.forEach(function (x, k) { x.setAttribute('aria-selected', k === i); x.tabIndex = k === i ? 0 : -1; p[k].hidden = k !== i; }); }; b.forEach(function (x, i) { x.onclick = function () { go(i); }; x.onkeydown = function (e) { var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null; if (n === null) return; n = (n + b.length) % b.length; go(n); b[n].focus(); }; }); });
  $$('[data-share]').forEach(function (b) { b.onclick = function () { if (navigator.share) navigator.share({ title: d.title, url: location.href }).catch(function () {}); else navigator.clipboard.writeText(location.href).then(function () { b.textContent = 'Link copied'; }); }; });
  var done = store.get('ps-done', {});
  $$('[data-finish]').forEach(function (b) { var k = b.dataset.finish, up = function () { b.textContent = done[k] ? 'Done. Mark as not done' : 'Mark as done'; }; up(); b.onclick = function () { if (done[k]) delete done[k]; else done[k] = 1; store.set('ps-done', done); up(); }; });
  $$('[data-course]').forEach(function (c) { if (c.dataset.finish) return; var l = $$('[data-done]', c), n = 0; l.forEach(function (a) { if (done[a.dataset.done]) { a.classList.add('fin'); n++; } }); if (n) { var p = $('.prog', c); p.hidden = false; p.firstChild.style.setProperty('--p', n / l.length * 100 + '%'); p.lastChild.textContent = n + ' of ' + l.length + ' done'; } });

  /* cart */
  var cart = store.get('ps-cart', []); if (!Array.isArray(cart)) cart = [];
  var cb = $('[data-cart]'), cd, info = store.get('ps-where', {}), quote = null, count = function () { return cart.reduce(function (a, x) { return a + x.q; }, 0); };
  var keep = function () { store.set('ps-cart', cart); if (cb) { var b = $('b', cb); b.textContent = count(); b.hidden = !count(); } };
  keep();
  var sub = function () { return cart.reduce(function (a, x) { return a + x.p * x.q; }, 0); };
  function field(label, at, kids) { var id = 'q' + Math.random().toString(36).slice(2); at.id = id; return E('div', { class: 'fd' + (at.half ? ' half' : '') }, [E('label', { for: id, text: label }), E(kids ? 'select' : at.rows ? 'textarea' : 'input', at, kids)]); }
  function openCart() {
    if (!cd) { cd = dialog('cart', 'Cart'); }
    drawCart(); if (!cd.open) cd.showModal();
  }
  function drawCart() {
    var kids = [E('header', {}, [E('h2', { class: 'h3', text: 'Cart' }), E('button', { type: 'button', class: 'px', 'aria-label': 'Close cart', text: '\u00d7', onclick: function () { cd.close(); } })])];
    if (!cart.length) { cd.replaceChildren.apply(cd, kids.concat(E('p', { class: 'meta', text: 'Your cart is empty.' }))); return; }
    kids.push(E('ul', { class: 'cli' }, cart.map(function (x, i) {
      return E('li', {}, [x.img ? E('img', { src: x.img, alt: '' }) : E('span', { class: 'noim' }), E('div', {}, [E('a', { href: x.url, text: x.t }), x.n && E('span', { class: 'meta', text: x.n }), x.a && E('span', { class: 'meta', text: x.a }), E('div', { class: 'cq' }, [x.one ? null : E('input', { type: 'number', min: 1, max: 99, value: x.q, 'aria-label': 'Quantity of ' + x.t, onchange: function (e) { x.q = Math.max(1, Math.min(99, +e.target.value || 1)); changed(); } }), E('button', { type: 'button', class: 'alt2', text: 'Remove', onclick: function () { cart.splice(i, 1); changed(); } })])]), E('span', { text: money(x.p * x.q) })]);
    })), E('p', { class: 'tot' }, [E('span', { text: 'Subtotal' }), E('strong', { text: money(sub()) })]), E('button', { type: 'button', class: 'btn', text: live ? 'Check out' : 'Order by email', onclick: live ? checkout : byMail }));
    cd.replaceChildren.apply(cd, kids);
  }
  function changed() { keep(); drawCart(); }
  function byMail() { var t = cart.map(function (x) { return x.q + ' x ' + x.t + (x.n ? ' (' + x.n + ')' : '') + (x.a ? ', ' + x.a : '') + ': ' + money(x.p * x.q); }).join('\n'); location.href = 'mailto:' + encodeURIComponent(O.email).replace('%40', '@') + '?subject=' + encodeURIComponent('Order for ' + O.shop) + '&body=' + encodeURIComponent('I would like to order:\n\n' + t + '\n\nTotal before delivery: ' + money(sub()) + '\n\nMy name and address:\n'); }
  var lines = function () { return cart.map(function (x) { return { id: x.id, v: x.v, q: x.q, a: x.a, amount: x.amount, to: x.to }; }); };
  function checkout() {
    var msg = E('p', { class: 'fmsg', role: 'alert' }), sum = E('div', { class: 'sum' }), ship = E('div'), pay = E('div'), form = E('form', { class: 'cf co' }), tm, last = '';
    var val = function () { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = v; }); return o; };
    var ask = function () { var o = val(); store.set('ps-where', { email: o.email, name: o.name, country: o.country, state: o.state, city: o.city, zip: o.zip, line: o.line }); var b = { items: lines(), country: o.country, state: o.state, zip: o.zip, code: o.code, gift: o.gift, ship: o.ship, email: o.email }, k = JSON.stringify(b); if (k === last) return; last = k; send('/_ps/quote', b).then(function (q) { if (last !== k) return; quote = q; draw(q); }).catch(function (e) { msg.textContent = e.message; }); };
    var draw = function (q) {
      msg.textContent = (q.notes || []).join(' ');
      var row = function (a, b, s) { return E('p', { class: 'tot' }, [E('span', { text: a }), E(s ? 'strong' : 'span', { text: b })]); };
      sum.replaceChildren.apply(sum, [row('Subtotal', money(q.subtotal))].concat(q.discounts.map(function (x) { return row(x.name, '-' + money(x.off)); }), q.needsShipping ? [row('Delivery', q.shipping == null ? 'Choose below' : q.shipping ? money(q.shipping) : 'Free')] : [], q.taxes.map(function (x) { return row(x.name, money(x.amount)); }), q.gift ? [row('Gift card', '-' + money(q.gift))] : [], [row('Total', money(q.total), 1)]));
      ship.replaceChildren.apply(ship, !q.needsShipping ? [] : [E('fieldset', { class: 'fd set' }, [E('legend', { text: 'Delivery' })].concat(q.options.length ? q.options.map(function (s) { return E('label', {}, [E('input', { type: 'radio', name: 'ship', value: s.id, required: true, checked: s.id === q.ship }), ' ' + s.name + ', ' + (s.price ? money(s.price) : 'free')]); }) : [E('p', { class: 'meta', text: 'This store does not deliver to that country.' })]))]);
      var was = val().method; pay.replaceChildren.apply(pay, q.total === 0 ? [] : [E('fieldset', { class: 'fd set' }, [E('legend', { text: 'Payment' })].concat(q.methods.length ? q.methods.map(function (m, i) { return E('label', {}, [E('input', { type: 'radio', name: 'method', value: m.id, required: true, checked: was ? was === m.id : !i }), ' ' + m.name]); }) : [E('p', { class: 'meta', text: 'This store is not taking orders yet.' })]))]);
      go.disabled = q.total > 0 && !q.methods.length || q.needsShipping && !q.options.length; go.textContent = q.total === 0 ? 'Place order' : 'Continue, ' + money(q.total);
    };
    var go = E('button', { class: 'btn', text: 'Continue' }); var ph = cart.some(function (x) { return x.kind === 'physical'; });
    var R; try { R = new Intl.DisplayNames([O.lang], { type: 'region' }); } catch (e) {}
    var C = 'US CA GB AU NZ IE DE FR ES IT NL BE AT CH SE NO DK FI PT PL CZ GR HU RO BG HR SI SK EE LV LT LU MT CY IS MX BR AR CL CO PE JP KR CN HK TW SG MY TH VN PH ID IN AE SA IL TR ZA NG KE EG MA UA'.split(' ').map(function (c) { return [c, R ? R.of(c) : c]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
    var here = info.country || (navigator.language.split('-')[1] || 'US');
    form.append.apply(form, [field('Email', { type: 'email', name: 'email', required: true, autocomplete: 'email', value: info.email || '' }), field('Name', { name: 'name', required: true, autocomplete: 'name', maxlength: 120, value: info.name || '' }), field('Country', { name: 'country', autocomplete: 'country' }, C.map(function (c) { return E('option', { value: c[0], text: c[1], selected: c[0] === here }); })), field('State or province', { name: 'state', half: true, autocomplete: 'address-level1', maxlength: 40, value: info.state || '', placeholder: 'PA' }), field('Postal code', { name: 'zip', half: true, autocomplete: 'postal-code', maxlength: 20, value: info.zip || '' })]
      .concat(ph ? [field('Street address', { name: 'line', required: true, autocomplete: 'street-address', maxlength: 200, value: info.line || '' }), field('City', { name: 'city', required: true, autocomplete: 'address-level2', maxlength: 80, value: info.city || '' })] : [], [ship, field('Discount code', { name: 'code', half: true, autocomplete: 'off', maxlength: 60 }), field('Gift card', { name: 'gift', half: true, autocomplete: 'off', maxlength: 60 })], [O.note != null ? field('Note for this order (optional)', { name: 'note', rows: 2, maxlength: 1000 }) : '', E('div', { class: 'fd' }, [E('label', { class: 'tick1' }, [E('input', { type: 'checkbox', name: 'news', value: '1' }), ' Email me news and offers'])]), sum, pay, go, O.terms ? E('p', { class: 'meta fd' }, [E('a', { href: O.terms, target: '_blank', rel: 'noopener', text: 'Store policies' })]) : '', msg]));
    form.addEventListener('input', function (e) { clearTimeout(tm); tm = setTimeout(ask, 450); }); form.addEventListener('change', function () { clearTimeout(tm); tm = setTimeout(ask, 50); });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var o = val(); go.disabled = true; msg.textContent = 'One moment';
      send('/_ps/checkout', Object.assign({ items: lines(), expect: quote && quote.total }, o)).then(function (r) { if (r.clear) { cart = []; keep(); } store.set('ps-paying', 1); location.href = r.url; }).catch(function (x) { msg.textContent = x.message; go.disabled = false; last = ''; ask(); });
    });
    cd.replaceChildren(E('header', {}, [E('button', { type: 'button', class: 'alt2', text: 'Back to cart', onclick: drawCart }), E('button', { type: 'button', class: 'px', 'aria-label': 'Close cart', text: '\u00d7', onclick: function () { cd.close(); } })]), form); ask();
  }
  if (cb) cb.onclick = openCart;
  if ($('[data-order=ok]') && store.get('ps-paying')) { cart = []; keep(); store.set('ps-paying', 0); }
  $$('[data-buy]').forEach(function (f) {
    var p = JSON.parse(f.dataset.buy), sel = $$('[data-opt]', f), btn = $('button', f), pr = $('[data-price]'), msg = $('.fmsg', f), wait = f.nextElementSibling, v;
    var pick = function () {
      if (!sel.length) return; var n = sel.map(function (s) { return s.value; }).join(' / '); v = p.v.filter(function (x) { return x.n === n; })[0]; var out = !v || v.s === 0;
      btn.disabled = out; btn.textContent = out ? 'Sold out' : 'Add to cart'; if (wait && wait.dataset.join) wait.hidden = !out; if (v && pr) pr.textContent = money(v.p); if (v && v.img) { var im = $('.pdg img'); if (im) { im.removeAttribute('srcset'); im.src = v.img; } }
    };
    sel.forEach(function (s) { s.addEventListener('change', pick); }); if (sel.length) { var first = p.v.filter(function (x) { return x.s !== 0; })[0]; if (first) first.n.split(' / ').forEach(function (x, i) { if (sel[i]) sel[i].value = x; }); pick(); }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var q = f.qty ? Math.max(1, Math.min(99, +f.qty.value || 1)) : 1, amt = f.amount ? +f.amount.value : 0, ask = f.ask ? f.ask.value.trim() : '', to = f.to ? f.to.value.trim() : '', one = p.kind === 'gift' || p.kind === 'digital' || p.repeat !== 'once';
      var max = v ? v.s : p.stock, key = [p.id, v && v.k, ask, amt, to].join('|'), old = cart.filter(function (x) { return x.key === key; })[0];
      if (max != null && (old ? old.q : 0) + q > max) { msg.textContent = 'Only ' + max + ' in stock.'; return; } msg.textContent = '';
      if (old) { if (!one) old.q = Math.min(99, old.q + q); } else cart.push({ key: key, id: p.id, v: v && v.k, t: p.title, n: [v && v.n, p.repeat !== 'once' && 'Renews every ' + p.repeat, to && 'For ' + to].filter(Boolean).join(', '), a: ask, p: amt || (v ? v.p : p.price), q: q, one: one, amount: amt || undefined, to: to || undefined, kind: p.kind, url: new URL(p.url, location).href, img: (v && v.img || p.img) && new URL(v && v.img || p.img, location).href });
      keep(); openCart();
    });
  });

  /* donations */
  $$('[data-donate]').forEach(function (f) { if (f.own) f.own.addEventListener('input', function () { $$('[name=amount]', f).forEach(function (r) { r.checked = false; }); }); f.addEventListener('submit', function (e) { e.preventDefault(); var r = $('[name=amount]:checked', f), a = f.own && f.own.value ? Math.round(f.own.value * unit) : r ? +r.value : 0, msg = $('.fmsg', f); msg.textContent = 'One moment'; send('/_ps/donate', { page: f.dataset.page, section: f.dataset.donate, amount: a, monthly: !!(f.monthly && f.monthly.checked) }).then(function (x) { location.href = x.url; }).catch(function (x) { msg.textContent = x.message; }); }); });

  /* appointments */
  $$('[data-booking]').forEach(function (box) {
    var out = $('.bkt', box), tabs = $$('[data-service]', box), id, ask, zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    tabs.forEach(function (b) { b.onclick = function () { tabs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); id = b.dataset.service; ask = b.dataset.ask; out.hidden = false; week(''); }; });
    function week(from) {
      out.textContent = 'Looking for times'; fetch('/_ps/slots?service=' + id + '&from=' + from).then(function (r) { return r.json(); }).then(function (r) {
        if (r.error) throw new Error(r.error); var by = {}; r.slots.forEach(function (t) { var k = new Date(t).toLocaleDateString(O.lang, { weekday: 'long', month: 'long', day: 'numeric' }); (by[k] = by[k] || []).push(t); }); var ks = Object.keys(by);
        out.replaceChildren.apply(out, [E('div', { class: 'calh' }, [E('button', { type: 'button', class: 'alt2', text: 'Earlier', disabled: !r.prev, onclick: function () { week(r.prev); } }), E('span', { class: 'meta', text: 'Times shown in ' + zone.replace(/_/g, ' ') }), E('button', { type: 'button', class: 'alt2', text: 'Later', disabled: !r.next, onclick: function () { week(r.next); } })])].concat(ks.length ? ks.map(function (k) { return E('div', { class: 'bkd' }, [E('h3', { class: 'h3', text: k }), E('div', {}, by[k].map(function (t) { return E('button', { type: 'button', text: new Date(t).toLocaleTimeString(O.lang, { hour: 'numeric', minute: '2-digit' }), onclick: function () { details(t); } }); }))]); }) : [E('p', { class: 'meta', text: 'No free times this week.' })]));
      }).catch(function (e) { out.textContent = e.message; });
    }
    function details(t) {
      var msg = E('p', { class: 'fmsg', role: 'alert' }), go = E('button', { class: 'btn', text: 'Book it' });
      var f = E('form', { class: 'cf' }, [E('p', { class: 'fd' }, [E('strong', { text: new Date(t).toLocaleString(O.lang, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) }), ' ', E('button', { type: 'button', class: 'alt2', text: 'Change', onclick: function () { week(''); } })]), field('Name', { name: 'name', required: true, half: true, autocomplete: 'name', maxlength: 120 }), field('Email', { name: 'email', type: 'email', required: true, half: true, autocomplete: 'email' }), field('Phone (optional)', { name: 'phone', type: 'tel', autocomplete: 'tel', maxlength: 40 }), ask ? field(ask, { name: 'answer', maxlength: 500 }) : null, field('Anything else? (optional)', { name: 'note', rows: 3, maxlength: 2000 }), E('div', { class: 'fd' }, [go, msg])]);
      f.addEventListener('submit', function (e) { e.preventDefault(); go.disabled = true; var o = { service: id, at: t }; new FormData(f).forEach(function (v, k) { o[k] = v; }); send('/_ps/book', o).then(function (r) { location.href = r.url; }).catch(function (x) { msg.textContent = x.message; go.disabled = false; }); });
      out.replaceChildren(f); $('input', f).focus();
    }
  });
})();
