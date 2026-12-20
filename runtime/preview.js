// Runs inside the sandboxed preview frame. It only talks to the editor through postMessage.
(function () {
  // Only runs sandboxed. Opened any other way, a page elsewhere could use it to run code as Proofsheet.
  if (self.origin !== 'null') return;
  var d = document, cur = {}, opts = {}, editing = null, sel = null, hov = null, composing = false;
  var post = function (m) { parent.postMessage(Object.assign({ ps: 1 }, m), '*'); };
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var css = d.createElement('style'); d.head.appendChild(css);
  var hdr = $('#h'), main = $('#main'), ftr = $('#f');
  var I = { up: 'M12 19V6M6 12l6-6 6 6', down: 'M12 5v13M6 12l6 6 6-6', dup: 'M8 8h11v11H8zM5 16V5h11', del: 'M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13', eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z' };
  var names = { up: 'Move up', down: 'Move down', dup: 'Duplicate', del: 'Delete', eye: 'Hide or show' };

  var ic = function (k) { return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + k + '"/></svg>'; };
  var o = d.createElement('div'); o.className = 'ps-o';
  o.innerHTML = '<div class="ps-bar"><button class="ps-t ps-edit" data-a="edit">' + ic('M4 20l1-5L16 4l4 4L9 19z') + 'Edit section</button><button class="ps-t ps-blk" data-a="addBlock">' + ic('M12 5v14M5 12h14') + 'Add block</button>' + Object.keys(I).map(function (k) { return '<button class="ps-t" data-a="' + k + '" title="' + names[k] + '" aria-label="' + names[k] + '">' + ic(I[k]) + '</button>'; }).join('') + '</div><button class="ps-add top" data-a="addTop"><span>+</span> Add section</button><button class="ps-add" data-a="add"><span>+</span> Add section</button>';
  var os = d.createElement('div'); os.className = 'ps-o sel';
  var fmt = d.createElement('div'); fmt.className = 'ps-fmt';
  fmt.innerHTML = '<button data-c="bold"><b>B</b></button><button data-c="italic"><i>I</i></button><button data-c="h2">H</button><button data-c="h3">h</button><button data-c="insertUnorderedList">List</button><button data-c="link">Link</button><button data-c="clear">Clear</button>';
  d.body.append(o, os, fmt);

  function place(el, box) {
    if (!el || !el.isConnected || opts.thumb || opts.browse) { box.style.display = 'none'; return; }
    var r = el.getBoundingClientRect();
    box.style.cssText = 'display:block;left:' + (r.left + scrollX) + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
  }
  var bySid = function (id) { return id && $('[data-s="' + id + '"]'); };
  function outline() {
    place(bySid(sel), os); var h = bySid(hov); place(h, o); o.classList.toggle('mini', hov === 'itop' || hov === 'iend'); o.classList.toggle('noedit', hov === 'iend');
    if (h) {
      var hd = $('.hd.over'); o.firstChild.style.top = hd && h === main.firstElementChild ? hd.offsetHeight + 'px' : '0';
      var add = $('.ps-add:not(.top)', o); add.style.bottom = h.getBoundingClientRect().bottom > innerHeight - 18 && h.getBoundingClientRect().bottom < innerHeight + 18 || h === main.lastElementChild && !ftr.firstElementChild ? '8px' : '';
      $('.top', o).style.display = h === main.firstElementChild && h.getBoundingClientRect().top + scrollY > 20 ? '' : 'none'; }
  }

  // headings set to fill the width
  function fit() { d.querySelectorAll('.sz-fit,.fbig').forEach(function (h) { var p = h.parentNode, cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); h.style.fontSize = '100px'; h.style.display = 'inline-block'; var k = h.offsetWidth; h.style.display = ''; if (k && w) h.style.fontSize = Math.min(100 * w / k * 0.995, innerHeight * 0.5) + 'px'; }); }
  addEventListener('resize', fit); if (d.fonts) d.fonts.addEventListener('loadingdone', fit);

  /* the block grid: select, drag, resize, and draw the cells */
  var was = [], typed = false, fx = d.createElement('div'), gl = d.createElement('div'), mq = d.createElement('div'), rw = d.createElement('button'), blk = [], drag = null, hush = false, gridOn = false;
  var B = { edit: ['Edit', 'M4 20l1-5L16 4l4 4L9 19z'], dup: ['Duplicate', I.dup], up: ['Move up', I.up], down: ['Move down', I.down], fwd: ['Bring forward', 'M4 4h11v11H4zM9 20h11V9'], bwd: ['Send backward', 'M9 9h11v11H9zM15 4H4v11'], del: ['Delete', I.del] };
  fx.className = 'ps-fx'; gl.className = 'ps-grid'; mq.className = 'ps-mq'; rw.className = 'ps-rows ps-t'; rw.title = rw.ariaLabel = 'Drag to add or remove rows'; rw.innerHTML = ic('M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4');
  fx.innerHTML = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'].map(function (h) { return '<i data-h="' + h + '"></i>'; }).join('') + '<span></span><div class="ps-bb">' + Object.keys(B).map(function (k) { return '<button class="ps-t" data-bb="' + k + '" title="' + B[k][0] + '" aria-label="' + B[k][0] + '">' + ic(B[k][1]) + '</button>'; }).join('') + '</div>';
  d.body.append(gl, fx, mq, rw); var tag = $('span', fx);
  var at = function (box, r) { box.style.cssText = 'display:block;left:' + (r.left + scrollX) + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; };
  var el = function (id) { return id && $('[data-b="' + id + '"]'); };
  var els = function () { return blk.map(el).filter(Boolean); };
  var onPhone = function () { return matchMedia('(max-width:720px)').matches; };
  var idOf = function (n) { return n.closest('[data-s]').dataset.s; };
  function frame() {
    d.querySelectorAll('.ps-sel').forEach(function (n) { n.classList.remove('ps-sel'); }); var l = els(), off = opts.thumb || opts.browse;
    if (!l.length || off) fx.style.display = 'none';
    else {
      var r = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 }; l.forEach(function (n) { var q = n.getBoundingClientRect(); r.left = Math.min(r.left, q.left); r.top = Math.min(r.top, q.top); r.right = Math.max(r.right, q.right); r.bottom = Math.max(r.bottom, q.bottom); if (l.length > 1) n.classList.add('ps-sel'); });
      at(fx, { left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top }); fx.className = 'ps-fx' + (l.length > 1 ? ' many' : '') + (onPhone() ? ' onph' + (l[0].closest('.ph-auto') ? ' st' : '') : '') + (editing ? ' typing' : '') + (r.top + scrollY < 60 ? ' low' : '') + (r.left + 260 > innerWidth ? ' lft' : '');
    }
    var s = bySid(sel), g = s && $('.fg', s); if (!g || off || onPhone()) rw.style.display = 'none'; else { var b = g.getBoundingClientRect(); rw.style.cssText = 'display:flex;left:' + (scrollX + 14) + 'px;top:' + (b.bottom + scrollY - 21) + 'px'; }
    d.body.classList.toggle('has-blk', fx.style.display === 'block'); cells();
  }
  // Rows grow when text needs the room, so positions come from the real lines on the page rather than from arithmetic.
  function geo(g) {
    var p = onPhone(), auto = p && g.classList.contains('ph-auto'), cs = getComputedStyle(g), r = g.getBoundingClientRect(), n = p ? 8 : 24, X = [], Y = [], i;
    var run = function (t, gap, from, out) { t.forEach(function (w) { out.push([from, from + w]); from += w + gap; }); };
    if (auto) { var pl = parseFloat(cs.paddingLeft), w = (r.width - 2 * pl) / 8; X.push([0, pl]); for (i = 0; i < 8; i++) X.push([pl + i * w, pl + (i + 1) * w]); X.push([r.width - pl, r.width]); }
    else run(cs.gridTemplateColumns.split(' ').map(parseFloat), parseFloat(cs.columnGap) || 0, 0, X);
    var rg = auto ? 0 : parseFloat(cs.rowGap) || 0, rh = Math.max(6, (X[n][1] - X[1][0]) * (p ? 0.06 : 0.025) - rg);
    var loose = false;
    if (!auto) { var t = cs.gridTemplateRows.split(' ').map(parseFloat).filter(function (x) { return x >= 0; }), sum = t.reduce(function (a, b) { return a + b + rg; }, -rg), spare = Math.max(0, g.clientHeight - sum), from = cs.alignContent === 'center' ? spare / 2 : /end/.test(cs.alignContent) ? spare : 0;
      /* Content has stretched some rows. Work on an even grid instead, and note where each block really is. */
      loose = t.some(function (x) { return x > rh * 1.3; }); if (loose) Y.push([from, from + rh]); else run(t, rg, from, Y); }
    i = Y.length ? Y[Y.length - 1][1] + rg : 0; while (Y.length < 620) { Y.push([i, i + rh]); i += rh + rg; }
    return { g: g, p: p, auto: auto, loose: loose, rh: rh, rg: rg, n: n, X: X, Y: Y, l: r.left + scrollX, t: r.top + scrollY };
  }
  // The index of the line nearest to v. k is 0 for where cells start and 1 for where they end.
  function near(L, k, v) { var b = 0; for (var i = 1; i < L.length; i++) if (Math.abs(L[i][k] - v) < Math.abs(L[b][k] - v)) b = i; return b; }
  function cell(b, G) {
    if (G.auto || G.loose) { var r = b.getBoundingClientRect(), l = r.left + scrollX - G.l, t = r.top + scrollY - G.t, x = near(G.X, 0, l), y = near(G.Y, 0, t); return { x: x - 1, y: y, w: Math.max(1, near(G.X, 1, l + r.width) - x + 1), h: Math.max(1, G.auto ? near(G.Y, 1, t + r.height) - y + 1 : Math.ceil((r.height - 3 + G.rg) / (G.rh + G.rg))) }; }
    var v = function (k) { return +b.style.getPropertyValue('--' + (G.p ? 'm' : '') + k); }; return { x: v('x') - 2, y: v('y') - 1, w: v('w'), h: v('h') };
  }
  var box = function (G, c) { return { l: G.X[c.x + 1][0], t: G.Y[c.y][0], r: G.X[c.x + c.w][1], b: G.Y[c.y + c.h - 1][1] }; };
  function commit(G, list) {
    var pos = {}; if (G.auto || G.loose) G.g.querySelectorAll('[data-b]').forEach(function (n) { pos[n.dataset.b] = cell(n, G); });
    list.forEach(function (q) { var c = q.c; c.x = Math.max(-1, Math.min(G.n, c.x)); c.w = Math.max(1, Math.min(G.n + 1 - c.x, c.w)); c.y = Math.max(0, c.y); c.h = Math.max(1, c.h); pos[q.b.dataset.b] = c; });
    post({ type: 'blocks', id: idOf(G.g), phone: G.p, pos: pos });
  }
  // Blocks in a group are chosen together. A second click picks just the one.
  var mates = function (b) { var l = [b.dataset.b]; if (b.dataset.g) b.closest('.fg').querySelectorAll('[data-g="' + b.dataset.g + '"]').forEach(function (n) { if (n !== b) l.push(n.dataset.b); }); return l; };
  // The fewest rows that hold what is in the block.
  function least(b, G) { if (/image|shape/.test(b.dataset.k)) return 1; var s = b.style, a = s.alignSelf; s.alignSelf = 'start'; var h = b.offsetHeight; s.alignSelf = a; return Math.max(1, Math.ceil((h - 3 + G.rg) / (G.rh + G.rg))); }
  // After typing, blocks below keep the place the text pushed them to, so the rows stay even.
  function settle(g) { if (!g || onPhone() || innerWidth < 1000) return; var G = geo(g); if (G.loose) commit(G, []); }
  function choose(ids, sid, o) { blk = ids; sel = sid; outline(); frame(); post(Object.assign({ type: 'select', id: sid, block: ids.length === 1 ? ids[0] : '', blocks: ids }, o)); }
  function cells() {
    var g = drag && drag.G ? drag.G.g : null, s; if (!g && !opts.thumb && !opts.browse) { if (gridOn) { s = bySid(sel) || bySid(hov); g = s && $('.fg', s); } else { s = bySid(hov); g = s && $('.fg.guide', s); } }
    if (!g || (onPhone() && g.classList.contains('ph-auto') && !drag)) { gl.style.display = 'none'; return; }
    var G = drag && drag.G ? drag.G : geo(g), r = g.getBoundingClientRect(); at(gl, r); var h = r.height, o = ''; G.X.forEach(function (x, i) { if (i && i <= G.n) o += '<i style="left:' + x[0] + 'px;width:' + (x[1] - x[0]) + 'px;top:0;bottom:0"></i>'; });
    var l = G.X[1][0], w = G.X[G.n][1] - l; for (var i = 1; i < G.Y.length && G.Y[i][0] < h - 2; i++) o += '<b style="top:' + (G.Y[i - 1][1] + G.Y[i][0]) / 2 + 'px;left:' + l + 'px;width:' + w + 'px"></b>'; gl.innerHTML = o; gl.classList.toggle('strong', gridOn || !!(drag && drag.on));
  }
  function grab(e, b, h) { var G = geo(b.closest('.fg')); drag = { G: G, h: h, b: b, px: e.pageX, py: e.pageY, list: (h ? [b] : els()).map(function (n) { return { b: n, c: cell(n, G) }; }), c: cell(b, G), min: h ? least(b, G) : 1 }; }
  d.addEventListener('pointerdown', function (e) {
    hush = false; if (opts.thumb || opts.browse || e.button || o.contains(e.target) || fmt.contains(e.target)) return;
    if (rw.contains(e.target)) { e.preventDefault(); var g = $('.fg', bySid(sel)); drag = { G: geo(g), rows: true, py: e.pageY, y0: g.clientHeight }; return; }
    var h = e.target.closest('.ps-fx i'); if (h) { e.preventDefault(); return grab(e, els()[0], h.dataset.h); } if (fx.contains(e.target)) return;
    var b = e.target.closest('[data-b]'), sc = e.target.closest('[data-s]');
    if (b && e.shiftKey && !b.contains(editing)) { e.preventDefault(); var id = b.dataset.b, same = blk.length && idOf(b) === idOf(els()[0] || b), l = same ? blk.slice() : []; if (l.indexOf(id) < 0) l.push(id); else l = l.filter(function (x) { return x !== id; }); hush = true; return choose(l, idOf(b)); }
    if (b) { was = blk.slice(); if (b.contains(editing)) return; if (blk.indexOf(b.dataset.b) < 0) blk = mates(b); frame(); return grab(e, b, ''); }
    if (sc && $('.fg', sc) && !e.target.closest('[contenteditable]')) drag = { mq: sc, px: e.pageX, py: e.pageY };
  });
  addEventListener('pointermove', function (e) {
    if (!drag) return; var q = drag, dx = e.pageX - q.px, dy = e.pageY - q.py, G = q.G;
    if (!q.on) { if (Math.abs(dx || 0) + Math.abs(dy) < 5) return; q.on = true; if (editing) editing.blur(); getSelection().removeAllRanges(); d.body.classList.add('dragging'); }
    e.preventDefault(); if (e.clientY < 36) scrollBy(0, -14); if (e.clientY > innerHeight - 36) scrollBy(0, 14);
    if (q.mq) { q.r = { l: Math.min(q.px, e.pageX), t: Math.min(q.py, e.pageY), r: Math.max(q.px, e.pageX), b: Math.max(q.py, e.pageY) }; mq.style.cssText = 'display:block;left:' + q.r.l + 'px;top:' + q.r.t + 'px;width:' + (q.r.r - q.r.l) + 'px;height:' + (q.r.b - q.r.t) + 'px'; return; }
    if (q.rows) { q.to = near(G.Y, 1, q.y0 + dy) + 1; rw.style.top = G.t + G.Y[q.to - 1][1] - 21 + 'px'; return; }
    var c = { x: q.c.x, y: q.c.y, w: q.c.w, h: q.c.h }, r = box(G, q.c);
    if (!q.h) {
      var lo = 99, hi = -99, top = 9999; q.list.forEach(function (n) { lo = Math.min(lo, n.c.x); hi = Math.max(hi, n.c.x + n.c.w); top = Math.min(top, n.c.y); });
      var mx = Math.max(-1 - lo, Math.min(G.n + 1 - hi, near(G.X, 0, r.l + dx) - 1 - c.x)), my = Math.max(-top, near(G.Y, 0, r.t + dy) - c.y); q.to = [mx, my]; c.x += mx; c.y += my;
    } else {
      var x1 = c.x + c.w, y1 = c.y + c.h; if (/e/.test(q.h)) c.w = Math.max(1, near(G.X, 1, r.r + dx) - c.x); if (/w/.test(q.h)) { c.x = Math.min(x1 - 1, near(G.X, 0, r.l + dx) - 1); c.w = x1 - c.x; }
      if (/s/.test(q.h)) c.h = Math.max(q.min, near(G.Y, 1, r.b + dy) - c.y + 1); if (/n/.test(q.h)) { c.y = Math.min(y1 - q.min, near(G.Y, 0, r.t + dy)); c.h = y1 - c.y; } q.to = c;
    }
    var z = box(G, c); if (!q.h) q.list.forEach(function (n) { n.b.style.translate = z.l - r.l + 'px ' + (z.t - r.t) + 'px'; });
    if (q.list.length < 2) { var s = fx.style; s.left = G.l + z.l + 'px'; s.top = G.t + z.t + 'px'; s.width = z.r - z.l + 'px'; s.height = z.b - z.t + 'px'; tag.textContent = c.w + ' x ' + c.h; } else frame();
    cells();
  }, { passive: false });
  function drop() {
    if (!drag) return; var q = drag; drag = null; d.body.classList.remove('dragging'); mq.style.display = 'none'; tag.textContent = ''; (q.list || []).forEach(function (n) { n.b.style.translate = ''; }); if (!q.on) return;
    hush = true; setTimeout(function () { hush = false; }, 60);
    if (q.mq) { if (!q.r) return; var ids = []; q.mq.querySelectorAll('[data-b]').forEach(function (n) { var r = n.getBoundingClientRect(), l = r.left + scrollX, t = r.top + scrollY; if (l < q.r.r && l + r.width > q.r.l && t < q.r.b && t + r.height > q.r.t) ids.push(n.dataset.b); }); return choose(ids, q.mq.dataset.s, { quiet: ids.length < 2 }); }
    if (q.rows) return q.to && post({ type: 'rows', id: idOf(q.G.g), rows: q.to }); if (!q.to) return frame();
    choose(blk, idOf(q.G.g), { quiet: true }); if (q.h) commit(q.G, [{ b: q.b, c: q.to }]); else if (q.to[0] || q.to[1]) commit(q.G, q.list.map(function (n) { return { b: n.b, c: { x: n.c.x + q.to[0], y: n.c.y + q.to[1], w: n.c.w, h: n.c.h } }; })); else frame();
  }
  d.addEventListener('dragstart', function (e) { if (!opts.thumb) e.preventDefault(); });
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  var cmd = function (c, x) { var s = els()[0] ? idOf(els()[0]) : sel; if (s) post(Object.assign({ type: 'blockcmd', cmd: c, id: s, ids: blk }, x)); };
  // How tall the section is in grid rows, so it keeps its size when it becomes a grid.
  var tall = function (s) { var i = $('.in', s), cs = getComputedStyle(i), w = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return w > 0 ? Math.round(i.clientHeight / (w * (onPhone() ? 0.06 : 0.025))) : 8; };

  function arm(el) {
    el.querySelectorAll('[data-e]').forEach(function (n) { n.contentEditable = 'true'; n.spellcheck = true; });
    el.querySelectorAll('[data-r]').forEach(function (n) { n.contentEditable = 'true'; });
  }
  var files = {};
  var local = function (h) { return h.replace(/blob:https?:[^"'\s),]+/g, function (u) { return files[u] || u; }); };
  function render(m) {
    for (var k in m.blobs) files[k] = URL.createObjectURL(m.blobs[k]);
    if (m.blobs) { m.css = local(m.css); m.header = local(m.header); m.footer = local(m.footer); m.sections.forEach(function (s) { s.html = local(s.html); }); }
    opts = m; d.body.className = m.bodyClass + (m.thumb ? ' thumb' : '') + (m.browse ? ' browse' : '') + (m.covered ? ' covered' : ''); if (m.browse && editing) editing.blur(); css.textContent = m.css;
    if (cur.header !== m.header) { hdr.innerHTML = m.header; cur.header = m.header; }
    if (cur.footer !== m.footer) { ftr.innerHTML = m.footer; cur.footer = m.footer; }
    var old = {}; Array.prototype.forEach.call(main.children, function (n) { if (n.dataset.s) old[n.dataset.s] = n; });
    var page = cur.page !== m.page; var prev = cur.html || {}; cur.html = {}; cur.page = m.page;
    var keep = [];
    m.sections.forEach(function (s) {
      cur.html[s.id] = s.html;
      var n = old[s.id];
      if (n && (prev[s.id] === s.html || (editing && n.contains(editing)))) { keep.push(n); return; }
      var t = d.createElement('template'); t.innerHTML = s.html; n = t.content.firstElementChild;
      if (n) { if (!m.thumb) arm(n); keep.push(n); }
    });
    if (!keep.length && !m.thumb) { var e = d.createElement('div'); e.className = 'ps-empty'; e.innerHTML = '<div>This page is empty.<br><button data-a="add">Add a section</button></div>'; keep = [e]; }
    keep.forEach(function (n, i) { if (main.children[i] !== n) main.insertBefore(n, main.children[i] || null); });
    while (main.children.length > keep.length) main.lastChild.remove();
    sel = m.selected || null;
    if (page) scrollTo(0, 0);
    if (m.scroll) { var t = bySid(m.scroll) || el(m.scroll); if (t) t.scrollIntoView({ block: 'nearest' }); }
    if (!drag) blk = m.blocks || []; fit(); outline(); frame(); requestAnimationFrame(function () { outline(); frame(); });
  }
  addEventListener('message', function (e) {
    // The button in the top bar: add to the chosen section, or to the one in the middle of the screen.
    if (e.source === parent && e.data && e.data.ps && e.data.type === 'where') { var here = bySid(sel), best = 1e9; if (!here) d.querySelectorAll('main > [data-s]').forEach(function (n) { var r = n.getBoundingClientRect(), far = r.top > innerHeight / 2 ? r.top - innerHeight / 2 : r.bottom < innerHeight / 2 ? innerHeight / 2 - r.bottom : 0; if (far < best) { best = far; here = n; } }); if (here) settle($('.fg', here)); return post({ type: 'action', action: 'addBlock', id: here ? here.dataset.s : '', rows: here ? tall(here) : 1 }); } if (e.source === parent && e.data && e.data.ps) { if (e.data.type === 'render') render(e.data); if (e.data.type === 'link') applyLink(e.data.url); } });
  addEventListener('resize', function () { outline(); frame(); }); d.addEventListener('load', function () { outline(); frame(); }, true);

  d.addEventListener('mouseover', function (e) { if (opts.thumb) return; if (o.contains(e.target)) return; var s = e.target.closest('[data-s]'); hov = s && s.dataset.s; outline(); if (!drag) cells(); });
  d.documentElement.addEventListener('mouseleave', function () { hov = null; outline(); if (!drag) cells(); });
  function menus(e) { var b = e.target.closest('.mb'); if (b) { var on = !d.body.classList.contains('menu-open'); d.body.classList.toggle('menu-open', on); b.firstChild.textContent = on ? 'Close' : 'Menu'; } else { b = e.target.closest('button'); b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); } }
  d.addEventListener('mousedown', function (e) { if (opts.browse) e.preventDefault(); }, true);
  d.addEventListener('submit', function (e) { e.preventDefault(); });
  d.addEventListener('click', function (e) {
    var bt = e.target.closest('[data-bb]'); if (bt) { e.preventDefault(); return bt.dataset.bb === 'edit' ? choose(blk, idOf(els()[0])) : cmd(bt.dataset.bb); }
    if (hush || fx.contains(e.target) || rw.contains(e.target)) { e.preventDefault(); return; }
    if (opts.thumb) { e.preventDefault(); return; }
    if (opts.browse) { e.preventDefault(); var lk = e.target.closest('a[data-page]'), sc = e.target.closest('[data-s]'); if (e.target.closest('.mb,.fold>button')) return menus(e); return lk && (!sc || opts.look) ? post({ type: 'page', id: lk.dataset.page }) : post({ type: 'enter', id: sc && sc.dataset.s }); }
    var a = e.target.closest('[data-a]');
    if (e.target.closest('.mb,.fold>button')) { e.preventDefault(); return menus(e); }
    if (a && a.dataset.a === 'addBlock' && bySid(hov)) settle($('.fg', bySid(hov)));
    if (a) { e.preventDefault(); return post({ type: 'action', action: a.dataset.a, id: hov, rows: a.dataset.a === 'addBlock' && bySid(hov) ? tall(bySid(hov)) : 0 }); }
    if (fmt.contains(e.target)) return;
    var l = e.target.closest('a'); if (l) e.preventDefault();
    if (l && l.dataset.page && (!l.closest('[data-s]') || e.metaKey || e.ctrlKey)) return post({ type: 'page', id: l.dataset.page });
    if (e.target.closest('header.hd')) return post({ type: 'header' }); if (e.target.closest('.abar')) return post({ type: 'bar' });
    if (e.target.closest('footer.ft')) return post({ type: 'footer' });
    var s = e.target.closest('[data-s]');
    var bb = e.target.closest('[data-b]'); var gm = bb ? mates(bb) : []; if (gm.length > 1 && was.length === gm.length && gm.every(function (x) { return was.indexOf(x) >= 0; })) gm = [bb.dataset.b]; if (s) choose(gm, s.dataset.s, { text: !!e.target.closest('[contenteditable]') }); else { blk = []; frame(); }
  });
  d.addEventListener('keydown', function (e) {
    if (editing) {
      if (e.key === 'Escape') editing.blur();
      if (e.key === 'Enter' && editing.dataset.e && !/heading|quote|body|words/.test(editing.dataset.e)) { e.preventDefault(); editing.blur(); }
      return;
    }
    if (opts.browse || opts.thumb) return; var l = els(), k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (l.length && ar) { e.preventDefault(); var G = geo(l[0].closest('.fg')); return commit(G, l.map(function (b) { var c = cell(b, G); if (e.shiftKey) { c.w += ar[0]; c.h += ar[1]; } else { c.x = Math.max(-1, Math.min(G.n + 1 - c.w, c.x + ar[0])); c.y += ar[1]; } return { b: b, c: c }; })); }
    if (l.length && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); return cmd('del'); }
    if (l.length && e.key === 'Escape') { blk = []; frame(); return post({ type: 'select', id: sel, block: '', blocks: [], quiet: true }); }
    if (l.length && !mod && (k === '[' || k === ']')) { e.preventDefault(); return cmd(k === ']' ? 'fwd' : 'bwd'); }
    if (k === 'g' && !mod) { gridOn = !gridOn; return cells(); }
    if (mod && (l.length && /^[cxd]$/.test(k) || k === 'v' && sel)) { if (!getSelection().isCollapsed) return; e.preventDefault(); return cmd({ c: 'copy', x: 'cut', d: 'dup', v: 'paste' }[k], { rows: bySid(sel) ? tall(bySid(sel)) : 8 }); }
    if (mod && k === 'a' && l.length) { e.preventDefault(); var all = []; l[0].closest('.fg').querySelectorAll('[data-b]').forEach(function (n) { all.push(n.dataset.b); }); return choose(all, idOf(l[0])); }
    if ((e.metaKey || e.ctrlKey) && /^[zys]$/i.test(e.key)) { e.preventDefault(); post({ type: 'key', key: e.key.toLowerCase(), shift: e.shiftKey }); }
  });

  // inline editing
  d.addEventListener('focusin', function (e) { var n = e.target.closest('[contenteditable]'); if (n) { typed = false; editing = n; frame(); try { d.execCommand('defaultParagraphSeparator', false, 'p'); } catch (x) {} } });
  d.addEventListener('focusout', function (e) { if (editing && e.target === editing) { var fgrid = editing.closest('.fg'); editing = null; fmt.style.display = 'none'; post({ type: 'done' }); if (typed && !drag) settle(fgrid); frame(); } });
  function send() {
    var s = editing.closest('[data-n],[data-s]'), id = s && (s.dataset.n || s.dataset.s); if (!s) return;
    if (editing.dataset.r) post({ type: 'text', id: id, key: editing.dataset.r, rich: true, value: editing.innerHTML });
    else post({ type: 'text', id: id, key: editing.dataset.e, value: editing.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '') });
  }
  d.addEventListener('input', function (e) { typed = true; if (e.target === editing) { if (editing.innerHTML === '<br>') editing.innerHTML = ''; send(); fit(); outline(); frame(); } });
  d.addEventListener('paste', function (e) { if (!editing) return; e.preventDefault(); d.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  d.addEventListener('selectionchange', function () {
    var s = getSelection();
    if (!editing || !editing.dataset.r || !s.rangeCount || s.isCollapsed) { fmt.style.display = 'none'; return; }
    var r = s.getRangeAt(0).getBoundingClientRect();
    fmt.style.display = 'block'; fmt.style.left = Math.max(6, Math.min(innerWidth - fmt.offsetWidth - 6, r.left + r.width / 2 - fmt.offsetWidth / 2)) + scrollX + 'px'; fmt.style.top = Math.max(scrollY + 4, r.top + scrollY - 44) + 'px';
  });
  var range = null;
  fmt.addEventListener('mousedown', function (e) {
    e.preventDefault(); var b = e.target.closest('button'); if (!b || !editing) return; var c = b.dataset.c;
    if (c === 'link') { range = { r: getSelection().getRangeAt(0).cloneRange(), n: editing }; return post({ type: 'askLink' }); }
    if (c === 'h2' || c === 'h3') { var v = String(d.queryCommandValue('formatBlock')).toLowerCase(); d.execCommand('formatBlock', false, v === c ? 'p' : c); }
    else if (c === 'clear') { d.execCommand('removeFormat'); d.execCommand('unlink'); d.execCommand('formatBlock', false, 'p'); }
    else d.execCommand(c);
    send();
  });
  function applyLink(url) {
    if (!range || !range.n.isConnected) return;
    window.focus(); range.n.focus(); var s = getSelection(); s.removeAllRanges(); s.addRange(range.r);
    if (url) d.execCommand('createLink', false, url); else d.execCommand('unlink');
    editing = range.n; range = null; send();
  }
  d.addEventListener('change', function (e) { if (e.target.closest('.cmp')) e.target.parentNode.style.setProperty('--x', e.target.value + '%'); });
  post({ type: 'ready' });
})();
