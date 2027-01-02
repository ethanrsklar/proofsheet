// Runs inside the sandboxed preview frame. It only talks to the editor through postMessage.
(function () {
  // Only runs sandboxed. Opened any other way, a page elsewhere could use it to run code as Proofsheet.
  if (self.origin !== 'null') return;
  var d = document, cur = {}, opts = {}, editing = null, sel = null, hov = null, composing = false;
  var post = function (m) { parent.postMessage(Object.assign({ ps: 1 }, m), '*'); };
  var $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return (r || d).querySelectorAll(s); };
  var css = d.createElement('style'); d.head.appendChild(css);
  var hdr = $('#h'), main = $('#main'), ftr = $('#f');
  var I = { up: 'M12 19V6M6 12l6-6 6 6', down: 'M12 5v13M6 12l6 6 6-6', dup: 'M8 8h11v11H8zM5 16V5h11', del: 'M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13', eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z' };
  var names = { up: 'Move up', down: 'Move down', dup: 'Duplicate', del: 'Delete', eye: 'Hide or show' };

  var ic = function (k) { return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + k + '"/></svg>'; };
  var o = d.createElement('div'); o.className = 'ps-o';
  o.innerHTML = '<div class="ps-bar"><button class="ps-t ps-edit" data-a="edit">' + ic('M4 20l1-5L16 4l4 4L9 19z') + 'Edit section</button><button class="ps-t ps-blk" data-a="addBlock">' + ic('M12 5v14M5 12h14') + 'Add block</button>' + Object.keys(I).map(function (k) { return '<button class="ps-t" data-a="' + k + '" title="' + names[k] + '" aria-label="' + names[k] + '">' + ic(I[k]) + '</button>'; }).join('') + '</div><button class="ps-add top" data-a="addTop"><span>+</span> Add section</button><button class="ps-add" data-a="add"><span>+</span> Add section</button>';
  var os = d.createElement('div'); os.className = 'ps-o sel';
  var fmt = d.createElement('div'); fmt.className = 'ps-fmt';
  // The text toolbar. Rich text gets styles, emphasis, alignment, color, lists and links. A heading or quote block gets its size and alignment.
  var svg = function (p, f) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (f ? 'currentColor' : 'none') + '" stroke="' + (f ? 'none' : 'currentColor') + '" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="' + p + '"/></svg>'; };
  var AL = { L: 'M4 6h16M4 10h10M4 14h16M4 18h10', C: 'M4 6h16M7 10h10M4 14h16M7 18h10', R: 'M4 6h16M10 10h10M4 14h16M10 18h10', J: 'M4 6h16M4 10h16M4 14h16M4 18h16' };
  var TC = [['', 'Default'], ['accent', 'Accent'], ['accent2', 'Second accent'], ['muted', 'Muted'], ['dark', 'Darkest'], ['light', 'Lightest']];
  var tb = function (c, label, inner, cls) { return '<button type="button" data-c="' + c + '" title="' + label + '" aria-label="' + label + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</button>'; };
  fmt.innerHTML = '<div class="ps-rich"><select data-c="block" aria-label="Text style" title="Text style"><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="h4">Heading 4</option><option value="p1">Paragraph 1</option><option value="p">Paragraph 2</option><option value="p3">Paragraph 3</option><option value="blockquote">Quote</option><option value="code">Monospace</option></select><i></i>' +
    tb('bold', 'Bold', '<b>B</b>') + tb('italic', 'Italic', '<i>I</i>') + tb('underline', 'Underline', '<u>U</u>') + tb('strikeThrough', 'Strikethrough', '<s>S</s>') + '<i></i>' +
    tb('justifyLeft', 'Align left', svg(AL.L)) + tb('justifyCenter', 'Align center', svg(AL.C)) + tb('justifyRight', 'Align right', svg(AL.R)) + tb('justifyFull', 'Justify', svg(AL.J)) + '<i></i>' +
    '<span class="ps-col">' + tb('color', 'Text color', '<span class="ps-sw"></span>A') + '<span class="ps-pal">' + TC.map(function (t) { return '<button type="button" data-tc="' + t[0] + '" title="' + t[1] + '" aria-label="' + t[1] + '" class="tcb' + (t[0] ? ' tc-' + t[0] : '') + '">' + (t[0] ? '' : '&times;') + '</button>'; }).join('') + '</span></span>' + tb('mark', 'Highlight', svg('M5 19h14M8 15l7-9 3 3-7 9H8z')) +
    tb('insertUnorderedList', 'Bulleted list', svg('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01')) + tb('insertOrderedList', 'Numbered list', svg('M10 6h10M10 12h10M10 18h10M4 5l1-1v4M4 11h2l-2 3h2M4 17h2l-1 1 1 1H4')) + '<i></i>' +
    tb('link', 'Link', svg('M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1')) + tb('clear', 'Clear formatting', svg('M6 6h12M12 6l-3 12M5 19L19 5')) + '<i></i>' + tb('v-top', 'Align to top', svg('M5 4h14M12 8v12M8 12l4-4 4 4')) + tb('v-mid', 'Align to middle', svg('M5 12h14M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3')) + tb('v-end', 'Align to bottom', svg('M5 20h14M12 4v12M8 12l4 4 4-4')) + '</div>' +
    '<div class="ps-plain"><select data-c="size" aria-label="Size" title="Size"><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option><option value="xl">Huge</option><option value="xxl">Giant</option></select><i></i>' +
    tb('a-left', 'Align left', svg(AL.L)) + tb('a-center', 'Align center', svg(AL.C)) + tb('a-right', 'Align right', svg(AL.R)) + '<i></i>' + tb('v-top', 'Align to top', svg('M5 4h14M12 8v12M8 12l4-4 4 4')) + tb('v-mid', 'Align to middle', svg('M5 12h14M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3')) + tb('v-end', 'Align to bottom', svg('M5 20h14M12 4v12M8 12l4 4 4-4')) + '</div>';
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
      var hd = $('.hd.over,.hd.flo'); o.firstChild.style.top = hd && h === main.firstElementChild ? hd.offsetHeight + 'px' : '0';
      var add = $('.ps-add:not(.top)', o); add.style.bottom = h.getBoundingClientRect().bottom > innerHeight - 18 && h.getBoundingClientRect().bottom < innerHeight + 18 || h === main.lastElementChild && !ftr.firstElementChild ? '8px' : '';
      $('.top', o).style.display = h === main.firstElementChild && h.getBoundingClientRect().top + scrollY > 20 ? '' : 'none'; }
  }

  // headings set to fill the width
  // Vimeo stills come from Vimeo's oEmbed answer, fetched once per video while the editor shows it.
  var vt = {};
  function stills() {
    d.querySelectorAll('img[data-vt]:not([src])').forEach(function (i) {
      var u = i.getAttribute('data-vt'); vt[u] = vt[u] || fetch(u).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { return j.thumbnail_url || ''; }).catch(function () { return ''; });
      vt[u].then(function (src) { if (src && i.isConnected) i.src = src; });
    });
  }
  // As on the site: a first section as tall as the screen leaves room for a header above it that is not floating over it.
  function screenTop() {
    var m = d.querySelector('main'), f = m && m.firstElementChild; if (!f || !f.classList.contains('scr')) return;
    f.style.removeProperty('--scr-top'); var top = f.getBoundingClientRect().top + scrollY; if (top > 0 && top < innerHeight / 2) f.style.setProperty('--scr-top', Math.round(top) + 'px');
  }
  function fit() { d.querySelectorAll('.sz-fit,.fbig').forEach(function (h) { var p = h.parentNode, cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); h.style.fontSize = '100px'; h.style.display = 'inline-block'; var k = h.offsetWidth; h.style.display = ''; if (k && w) h.style.fontSize = Math.min(100 * w / k * 0.995, innerHeight * 0.5) + 'px'; }); }
  addEventListener('resize', fit); if (d.fonts) d.fonts.addEventListener('loadingdone', fit);

  /* the block grid: select, drag, resize, and draw the cells */
  var was = [], typed = false, fx = d.createElement('div'), gl = d.createElement('div'), mq = d.createElement('div'), rw = d.createElement('button'), blk = [], drag = null, hush = false, gridOn = false;
  var B = { edit: ['Edit', 'M4 20l1-5L16 4l4 4L9 19z'], dup: ['Duplicate', I.dup], up: ['Move up', I.up], down: ['Move down', I.down], fwd: ['Bring forward', 'M4 4h11v11H4zM9 20h11V9'], bwd: ['Send backward', 'M9 9h11v11H9zM15 4H4v11'], del: ['Delete', I.del] };
  fx.className = 'ps-fx'; gl.className = 'ps-grid'; mq.className = 'ps-mq'; rw.className = 'ps-rows ps-t'; rw.title = rw.ariaLabel = 'Drag to add or remove rows'; rw.innerHTML = ic('M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4');
  fx.innerHTML = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'].map(function (h) { return '<i data-h="' + h + '" title="Drag to resize"></i>'; }).join('') + '<b class="ps-mv" title="Drag to move">' + ic('M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3') + 'Move</b><span></span><div class="ps-bb">' + Object.keys(B).map(function (k) { return '<button class="ps-t" data-bb="' + k + '" title="' + B[k][0] + '" aria-label="' + B[k][0] + '">' + ic(B[k][1]) + '</button>'; }).join('') + '</div>';
  d.body.append(gl, fx, mq, rw); var tag = $('span', fx);
  var at = function (box, r) { box.style.cssText = 'display:block;left:' + (r.left + scrollX) + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; };
  var el = function (id) { return id && $('[data-b="' + id + '"]'); };
  var els = function () { return blk.map(el).filter(Boolean); };
  var onPhone = function () { return matchMedia('(max-width:720px)').matches; };
  // Tablets are 721 to 1024px wide. What is moved there goes into the section's tablet layout, never the desktop one.
  var onTab = function () { return matchMedia('(min-width:721px) and (max-width:1024px)').matches; };
  var own = function (g) { return onTab() && g.classList.contains('tb-custom'); };
  var idOf = function (n) { return n.closest('[data-s]').dataset.s; };
  // A section with a shaped bottom edge (curve, slant, wave) reaches down into the top of the next section. That strip belongs
  // to the next section for pointing and clicking, so its outline, toolbar and settings stay within reach.
  function under(t, y) {
    var s = t && t.closest ? t.closest('[data-s]') : null; if (!s) return s;
    var top = s; while (top.parentElement && top.parentElement !== main) top = top.parentElement; if (top.parentElement !== main) return s;
    var next = top.nextElementSibling; if (!top.classList.contains('eg') || !next || !next.dataset.s) return s;
    var lap = -parseFloat(getComputedStyle(top).marginBottom) || 0;
    return lap > 0 && y > top.getBoundingClientRect().bottom - lap ? next : s;
  }
  function frame() {
    d.querySelectorAll('.ps-sel,.ps-on').forEach(function (n) { n.classList.remove('ps-sel', 'ps-on'); }); var l = els(), off = opts.thumb || opts.browse; if (l.length === 1 && !off) l[0].classList.add('ps-on');
    if (!l.length || off) fx.style.display = 'none';
    else {
      var r = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 }; l.forEach(function (n) { var q = n.getBoundingClientRect(); r.left = Math.min(r.left, q.left); r.top = Math.min(r.top, q.top); r.right = Math.max(r.right, q.right); r.bottom = Math.max(r.bottom, q.bottom); if (l.length > 1) n.classList.add('ps-sel'); });
      at(fx, { left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top }); fx.className = 'ps-fx' + (l.length > 1 ? ' many' : '') + (onPhone() ? ' onph' + (l[0].closest('.ph-auto') ? ' st' : '') : '') + (editing ? ' typing' : '') + (r.top + scrollY < 60 ? ' low' : '') + (r.left + 260 > innerWidth ? ' lft' : '');
    }
    var s = bySid(sel), g = s && $('.fg', s); if (!g || off || (onPhone() && opts.browse)) rw.style.display = 'none'; else { var b = g.getBoundingClientRect(); rw.style.cssText = 'display:flex;left:' + (scrollX + 14) + 'px;top:' + (b.bottom + scrollY - 21) + 'px'; }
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
    var tab = !p && onTab();
    return { g: g, p: p, tab: tab, k: p ? 'm' : tab && own(g) ? 'k' : '', auto: auto, loose: loose, rh: rh, rg: rg, n: n, X: X, Y: Y, o: p ? 0 : +g.style.getPropertyValue('--off') || 0, l: r.left + scrollX, t: r.top + scrollY };
  }
  // The index of the line nearest to v. k is 0 for where cells start and 1 for where they end.
  function near(L, k, v) { var b = 0; for (var i = 1; i < L.length; i++) if (Math.abs(L[i][k] - v) < Math.abs(L[b][k] - v)) b = i; return b; }
  function cell(b, G) {
    if (G.auto || G.loose) { var r = b.getBoundingClientRect(), l = r.left + scrollX - G.l, t = r.top + scrollY - G.t, x = near(G.X, 0, l), y = near(G.Y, 0, t); return { x: x - 1, y: y, w: Math.max(1, near(G.X, 1, l + r.width) - x + 1), h: Math.max(1, G.auto ? near(G.Y, 1, t + r.height) - y + 1 : Math.ceil((r.height - 3 + G.rg) / (G.rh + G.rg))) }; }
    var v = function (k) { return +b.style.getPropertyValue('--' + G.k + k); }; return { x: v('x') - 2, y: v('y') - 1, w: v('w'), h: v('h') };
  }
  var box = function (G, c) { return { l: G.X[c.x + 1][0], t: G.Y[Math.max(0, c.y + G.o)][0], r: G.X[c.x + c.w][1], b: G.Y[Math.max(0, c.y + c.h - 1 + G.o)][1] }; };
  function commit(G, list) {
    var pos = {}; if (G.auto || G.loose) G.g.querySelectorAll('[data-b]').forEach(function (n) { pos[n.dataset.b] = cell(n, G); });
    // On tablets a block stops at the top of the blocks, because moving the whole section's blocks down would change the desktop too.
    list.forEach(function (q) { var c = q.c; c.x = Math.max(-1, Math.min(G.n, c.x)); c.w = Math.max(1, Math.min(G.n + 1 - c.x, c.w)); c.y = Math.max(G.tab ? 0 : -G.o, c.y); c.h = Math.max(1, c.h); pos[q.b.dataset.b] = c; });
    // A block placed above the others in a section that sits low: the rows stay exactly where they are seen, from the top.
    var bake = false; for (var k in pos) if (pos[k].y < 0) bake = true;
    if (bake) { G.g.querySelectorAll('[data-b]').forEach(function (n) { if (!pos[n.dataset.b]) pos[n.dataset.b] = cell(n, G); }); for (k in pos) pos[k].y += G.o; }
    post({ type: 'blocks', id: idOf(G.g), phone: G.p, tablet: G.tab, pos: pos, top: bake });
  }
  // Blocks in a group are chosen together. A second click picks just the one.
  var mates = function (b) { var l = [b.dataset.b]; if (b.dataset.g) b.closest('.fg').querySelectorAll('[data-g="' + b.dataset.g + '"]').forEach(function (n) { if (n !== b) l.push(n.dataset.b); }); return l; };
  // The fewest rows that hold what is in the block.
  function least(b, G) { if (/image|shape/.test(b.dataset.k)) return 1; var s = b.style, a = s.alignSelf; s.alignSelf = 'start'; var h = b.offsetHeight; s.alignSelf = a; return Math.max(1, Math.ceil((h - 3 + G.rg) / (G.rh + G.rg))); }
  // After typing, blocks below keep the place the text pushed them to, so the rows stay even.
  function settle(g) { fitGrid(g, false); }
  // Every row of the grid is the same height. When text or a section needs more room than its block has, the block gets more
  // rows and everything below it moves down by the same amount, so nothing overlaps and the rows stay even.
  var FIT = /^(heading|text|quote|button|social|section)$/, tries = {};
  function fitGrid(g, quiet) {
    if (!g || onPhone() || (onTab() ? !own(g) : innerWidth < 1000) || opts.thumb || opts.browse || drag || (editing && g.contains(editing))) return;
    var G = geo(g); if (G.auto || G.loose) return; var kids = Array.prototype.filter.call(g.children, function (n) { return n.dataset.b; }), pos = {}, grow = [];
    kids.forEach(function (n) { var c = cell(n, G); pos[n.dataset.b] = c; if (FIT.test(n.dataset.k)) { var need = least(n, G); if (need > c.h) grow.push({ id: n.dataset.b, d: need - c.h }); } });
    if (!grow.length) return; var id = idOf(g); tries[id] = (tries[id] || 0) + 1; if (tries[id] > 6) return; setTimeout(function () { tries[id] = 0; }, 4000);
    grow.sort(function (a, b) { return pos[a.id].y - pos[b.id].y; }).forEach(function (q) { var p = pos[q.id], end = p.y + p.h; p.h += q.d; for (var k in pos) if (k !== q.id && pos[k].y >= end) pos[k].y += q.d; });
    post({ type: 'blocks', id: id, phone: false, tablet: G.tab, pos: pos, quiet: quiet });
  }
  var fitT = 0; function fitAll() { clearTimeout(fitT); fitT = setTimeout(function () { d.querySelectorAll('main .fg').forEach(function (g) { fitGrid(g, true); }); }, 120); }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitAll);
  // Blocks in a screen-filling section sit in the middle or at the bottom by whole rows, so every cell stays the same size.
  // Blocks set to sit in the middle or at the bottom of a section are placed by the grid itself (see site.css), exactly,
  // rather than moved down by whole rows, so this only clears a shift left by an older page.
  function offset() { d.querySelectorAll('.fg').forEach(function (g) { if (g.style.getPropertyValue('--off')) g.style.removeProperty('--off'); }); }

  function room() { var f = $('.hd.flo'); if (f) d.documentElement.style.setProperty('--hh', f.offsetHeight + 'px'); }
  function choose(ids, sid, o) { blk = ids; sel = sid; outline(); frame(); post(Object.assign({ type: 'select', id: sid, block: ids.length === 1 ? ids[0] : '', blocks: ids }, o)); }
  // The grid is drawn as separate cells, like a contact sheet, whenever its section is chosen, while a block moves, and on
  // hover with G pressed. Dashed lines mark the middle of the section when what is being moved or resized is centered on it.
  function cells() {
    var g = drag && drag.G ? drag.G.g : null, s; if (!g && !opts.thumb && !opts.browse) { s = bySid(sel); g = s && $('.fg', s); if (!g && gridOn) { s = bySid(hov); g = s && $('.fg', s); } if (!g) { s = bySid(hov); g = s && $('.fg.guide', s); } }
    if (!g || (onPhone() && g.classList.contains('ph-auto') && !drag)) { gl.style.display = 'none'; return; }
    var G = drag && drag.G ? drag.G : geo(g), r = g.getBoundingClientRect(), h = r.height, o = '';
    // Inside the grid, ahead of the blocks, so the cells sit behind what is on the page.
    if (gl.parentNode !== g) g.insertBefore(gl, g.firstChild); gl.style.cssText = 'display:block;left:0;top:0;width:' + r.width + 'px;height:' + h + 'px';
    var j = 0; for (; j < G.Y.length && G.Y[j][1] <= h + 1; j++) for (var i = 1; i <= G.n; i++) o += '<i style="left:' + G.X[i][0] + 'px;top:' + G.Y[j][0] + 'px;width:' + (G.X[i][1] - G.X[i][0]) + 'px;height:' + (G.Y[j][1] - G.Y[j][0]) + 'px"></i>';
    var z = drag && drag.on && drag.z; if (z) { var cx = (G.X[1][0] + G.X[G.n][1]) / 2, cy = h / 2; // the middle of the section's grid, which holds only the used rows when they are centered
      if (Math.abs((z.l + z.r) / 2 - cx) < 1.5) o += '<u class="cv" style="left:' + cx + 'px"></u>';
      if (Math.abs((z.t + z.b) / 2 - cy) < 1.5) o += '<u class="ch" style="top:' + cy + 'px"></u>'; }
    gl.innerHTML = o; gl.classList.toggle('strong', !!(drag && drag.on));
  }
  function grab(e, b, h) { var G = geo(b.closest('.fg')); drag = { G: G, h: h, b: b, px: e.pageX, py: e.pageY, list: (h ? [b] : els()).map(function (n) { return { b: n, c: cell(n, G) }; }), c: cell(b, G), min: h ? least(b, G) : 1 }; }
  d.addEventListener('pointerdown', function (e) {
    hush = false; if (opts.thumb || opts.browse || e.button || o.contains(e.target) || fmt.contains(e.target)) return;
    if (rw.contains(e.target)) {
      e.preventDefault(); var g = $('.fg', bySid(sel));
      // On phones the height is kept apart from the desktop one, in steps of one phone row.
      if (onPhone()) { var pr = d.createElement('i'); pr.style.cssText = 'position:absolute;visibility:hidden;height:calc(6*var(--u))'; g.appendChild(pr); var unit = pr.getBoundingClientRect().height || 24; pr.remove(); g.style.setProperty('--mrows', 0); var base = g.getBoundingClientRect().height; g.style.removeProperty('--mrows'); drag = { phone: g, unit: unit, base: base, py: e.pageY, y0: g.getBoundingClientRect().height, top: g.getBoundingClientRect().top + scrollY }; return; }
      drag = { G: geo(g), rows: true, py: e.pageY, y0: g.clientHeight }; return;
    }
    var h = e.target.closest('.ps-fx i'); if (h) { e.preventDefault(); return grab(e, els()[0], h.dataset.h); } if (e.target.closest('.ps-mv')) { e.preventDefault(); var mb = els(); if (mb.length) { if (editing) editing.blur(); return grab(e, mb[0], ''); } } if (fx.contains(e.target)) return;
    var b = e.target.closest('[data-b]'), sc = b ? e.target.closest('[data-s]') : under(e.target, e.clientY);
    if (b && e.shiftKey && !b.contains(editing)) { e.preventDefault(); var id = b.dataset.b, same = blk.length && idOf(b) === idOf(els()[0] || b), l = same ? blk.slice() : []; if (l.indexOf(id) < 0) l.push(id); else l = l.filter(function (x) { return x !== id; }); hush = true; return choose(l, idOf(b)); }
    if (b) { was = blk.slice(); if (b.contains(editing)) return; var t = e.target.closest('.ps-tx'), mine = blk.length === 1 && blk[0] === b.dataset.b; if (blk.indexOf(b.dataset.b) < 0) blk = mates(b); frame(); grab(e, b, ''); if (t && mine && !e.target.closest('a[data-page],button,input,select,textarea')) drag.text = t; return; }
    if (sc && $('.fg', sc) && !e.target.closest('[contenteditable]')) drag = { mq: sc, px: e.pageX, py: e.pageY };
  });
  addEventListener('pointermove', function (e) {
    if (!drag) return; var q = drag, dx = e.pageX - q.px, dy = e.pageY - q.py, G = q.G;
    if (!q.on) { if (Math.abs(dx || 0) + Math.abs(dy) < 5) return; q.on = true; if (editing) editing.blur(); getSelection().removeAllRanges(); d.body.classList.add('dragging'); }
    e.preventDefault(); if (e.clientY < 36) scrollBy(0, -14); if (e.clientY > innerHeight - 36) scrollBy(0, 14);
    if (q.mq) { q.r = { l: Math.min(q.px, e.pageX), t: Math.min(q.py, e.pageY), r: Math.max(q.px, e.pageX), b: Math.max(q.py, e.pageY) }; mq.style.cssText = 'display:block;left:' + q.r.l + 'px;top:' + q.r.t + 'px;width:' + (q.r.r - q.r.l) + 'px;height:' + (q.r.b - q.r.t) + 'px'; return; }
    if (q.phone) { var hgt = Math.max(0, q.y0 + e.pageY - q.py); q.to = hgt <= q.base + q.unit / 2 ? 0 : Math.min(120, Math.round(hgt / q.unit)); q.phone.style.setProperty('--mrows', q.to); rw.style.top = q.top + q.phone.getBoundingClientRect().height - 21 + 'px'; tag.textContent = q.to ? q.to + ' rows' : 'Fits the blocks'; return; }
    if (q.rows) { q.to = near(G.Y, 1, q.y0 + dy) + 1; rw.style.top = G.t + G.Y[q.to - 1][1] - 21 + 'px'; return; }
    var c = { x: q.c.x, y: q.c.y, w: q.c.w, h: q.c.h }, r = box(G, q.c);
    if (!q.h) {
      var lo = 99, hi = -99, top = 9999; q.list.forEach(function (n) { lo = Math.min(lo, n.c.x); hi = Math.max(hi, n.c.x + n.c.w); top = Math.min(top, n.c.y); });
      var mx = Math.max(-1 - lo, Math.min(G.n + 1 - hi, near(G.X, 0, r.l + dx) - 1 - c.x)), my = Math.max(-top - G.o, near(G.Y, 0, r.t + dy) - G.o - c.y); q.to = [mx, my]; c.x += mx; c.y += my;
    } else {
      var x1 = c.x + c.w, y1 = c.y + c.h; if (/e/.test(q.h)) c.w = Math.max(1, near(G.X, 1, r.r + dx) - c.x); if (/w/.test(q.h)) { c.x = Math.min(x1 - 1, near(G.X, 0, r.l + dx) - 1); c.w = x1 - c.x; }
      if (/s/.test(q.h)) c.h = Math.max(q.min, near(G.Y, 1, r.b + dy) - G.o - c.y + 1); if (/n/.test(q.h)) { c.y = Math.min(y1 - q.min, near(G.Y, 0, r.t + dy) - G.o); c.h = y1 - c.y; } q.to = c;
    }
    var z = box(G, c); if (!q.h) q.list.forEach(function (n) { n.b.style.translate = z.l - r.l + 'px ' + (z.t - r.t) + 'px'; });
    // The outline of everything being moved, for the center guides.
    q.z = z; if (!q.h && q.list.length > 1) q.list.forEach(function (n) { var k = box(G, { x: n.c.x + c.x - q.c.x, y: n.c.y + c.y - q.c.y, w: n.c.w, h: n.c.h }); q.z = { l: Math.min(q.z.l, k.l), t: Math.min(q.z.t, k.t), r: Math.max(q.z.r, k.r), b: Math.max(q.z.b, k.b) }; });
    if (q.list.length < 2) { var s = fx.style; s.left = G.l + z.l + 'px'; s.top = G.t + z.t + 'px'; s.width = z.r - z.l + 'px'; s.height = z.b - z.t + 'px'; tag.textContent = c.w + ' x ' + c.h; } else frame();
    cells();
  }, { passive: false });
  function drop(e) {
    if (!drag) return; var q = drag; drag = null; d.body.classList.remove('dragging'); mq.style.display = 'none'; tag.textContent = ''; (q.list || []).forEach(function (n) { n.b.style.translate = ''; }); if (!q.on) { if (q.text && e && e.type === 'pointerup') type(q.text, e.clientX, e.clientY); return; }
    hush = true; setTimeout(function () { hush = false; }, 60);
    if (q.mq) { if (!q.r) return; var ids = []; q.mq.querySelectorAll('[data-b]').forEach(function (n) { var r = n.getBoundingClientRect(), l = r.left + scrollX, t = r.top + scrollY; if (l < q.r.r && l + r.width > q.r.l && t < q.r.b && t + r.height > q.r.t) ids.push(n.dataset.b); }); return choose(ids, q.mq.dataset.s, { quiet: ids.length < 2 }); }
    if (q.phone) return post({ type: 'mrows', id: idOf(q.phone), rows: q.to || 0 });
    if (q.rows) return q.to && post({ type: 'rows', id: idOf(q.G.g), rows: q.to, tablet: q.G.tab }); if (!q.to) return frame();
    choose(blk, idOf(q.G.g), { quiet: true }); if (q.h) commit(q.G, [{ b: q.b, c: q.to }]); else if (q.to[0] || q.to[1]) commit(q.G, q.list.map(function (n) { return { b: n.b, c: { x: n.c.x + q.to[0], y: n.c.y + q.to[1], w: n.c.w, h: n.c.h } }; })); else frame();
  }
  d.addEventListener('dragstart', function (e) { if (!opts.thumb) e.preventDefault(); });
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  var cmd = function (c, x) { var s = els()[0] ? idOf(els()[0]) : sel; if (s) post(Object.assign({ type: 'blockcmd', cmd: c, id: s, ids: blk }, x)); };
  // How tall the section is in grid rows, so it keeps its size when it becomes a grid.
  var tall = function (s) { var i = $('.in', s), cs = getComputedStyle(i), w = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return w > 0 ? Math.round(i.clientHeight / (w * (onPhone() ? 0.06 : 0.025))) : 8; };

  // Text inside a block becomes editable once the block is chosen, so a first click and a drag always move the block.
  function arm(el) {
    el.querySelectorAll('[data-e],[data-r]').forEach(function (n) { if (n.closest('[data-b]')) n.classList.add('ps-tx'); else { n.contentEditable = 'true'; n.spellcheck = true; } });
  }
  function type(n, x, y) {
    if (!n || n.isContentEditable) return; n.contentEditable = 'true'; n.spellcheck = true; n.focus();
    var r = null; if (x != null) { if (d.caretRangeFromPoint) r = d.caretRangeFromPoint(x, y); else if (d.caretPositionFromPoint) { var p = d.caretPositionFromPoint(x, y); if (p) { r = d.createRange(); r.setStart(p.offsetNode, p.offset); } } }
    var s = getSelection(); s.removeAllRanges(); if (r && n.contains(r.startContainer)) s.addRange(r); else { r = d.createRange(); r.selectNodeContents(n); r.collapse(false); s.addRange(r); } tools();
  }
  var files = {};
  var local = function (h) { return h.replace(/blob:https?:[^"'\s),]+/g, function (u) { return files[u] || u; }); };
  function render(m) {
    for (var k in m.blobs) files[k] = URL.createObjectURL(m.blobs[k]);
    if (m.blobs) { m.css = local(m.css); m.header = local(m.header); m.footer = local(m.footer); m.sections.forEach(function (s) { s.html = local(s.html); }); }
    opts = m; idsSoon(); d.body.className = m.bodyClass + (m.thumb ? ' thumb' : '') + (m.browse ? ' browse' : '') + (m.covered ? ' covered' : ''); if (m.browse && editing) editing.blur(); css.textContent = m.css;
    if (cur.header !== m.header) { hdr.innerHTML = m.header; cur.header = m.header; }
    if (cur.footer !== m.footer) { ftr.innerHTML = m.footer; cur.footer = m.footer; }
    var old = {}; Array.prototype.forEach.call(main.children, function (n) { if (n.dataset.s) old[n.dataset.s] = n; });
    var page = cur.page !== m.page; var prev = cur.html || {}; cur.html = {}; cur.page = m.page;
    var keep = [];
    m.sections.forEach(function (s) {
      cur.html[s.id] = s.html;
      var n = old[s.id];
      if (n && prev[s.id] === s.html) { keep.push(n); return; }
      // The section being typed in stays as it is, and is marked out of date so that it is drawn afresh once typing ends.
      if (n && editing && n.contains(editing)) { cur.html[s.id] = null; keep.push(n); return; }
      var t = d.createElement('template'); t.innerHTML = s.html; n = t.content.firstElementChild;
      if (n) { if (!m.thumb) arm(n); keep.push(n); }
    });
    if (!keep.length && !m.thumb) { var e = d.createElement('div'); e.className = 'ps-empty'; e.innerHTML = '<div>This page is empty.<br><button data-a="add">Add a section</button></div>'; keep = [e]; }
    keep.forEach(function (n, i) { if (main.children[i] !== n) main.insertBefore(n, main.children[i] || null); });
    while (main.children.length > keep.length) main.lastChild.remove();
    sel = m.selected || null;
    if (page) scrollTo(0, 0);
    if (m.scroll) { var t = bySid(m.scroll) || el(m.scroll); if (t) t.scrollIntoView({ block: 'nearest' }); }
    if (!drag) blk = m.blocks || []; stills(); screenTop(); fit(); offset(); room(); outline(); frame(); requestAnimationFrame(function () { offset(); room(); outline(); frame(); }); fitAll();
  }
  // Plays a block's animation once on the canvas, the way it plays on the published site.
  addEventListener('message', function (e) {
    if (e.source !== parent || !e.data || !e.data.ps || e.data.type !== 'play') return;
    var b = d.querySelector('[data-b="' + e.data.id + '"]'); if (!b || !b.classList.contains('an')) return;
    b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    b.addEventListener('animationend', function f() { b.classList.remove('in'); b.removeEventListener('animationend', f); });
  });
  addEventListener('message', function (e) {
    // The button in the top bar: add to the chosen section, or to the one in the middle of the screen.
    if (e.source === parent && e.data && e.data.ps && e.data.type === 'where') { var here = bySid(sel), best = 1e9; if (!here) d.querySelectorAll('main > [data-s]').forEach(function (n) { var r = n.getBoundingClientRect(), far = r.top > innerHeight / 2 ? r.top - innerHeight / 2 : r.bottom < innerHeight / 2 ? innerHeight / 2 - r.bottom : 0; if (far < best) { best = far; here = n; } }); if (here) settle($('.fg', here)); return post({ type: 'action', action: 'addBlock', id: here ? here.dataset.s : '', rows: here ? tall(here) : 1 }); } if (e.source === parent && e.data && e.data.ps) { if (e.data.type === 'render') render(e.data); if (e.data.type === 'link') applyLink(e.data.url); } });
  // ID labels for custom CSS: each section's data-section-id and each block's id, placed over the page. Clicking one copies
  // its selector. They follow the page as it renders and as blocks move.
  var tags = d.createElement('div'); tags.className = 'ps-ids'; d.body.appendChild(tags); var tagT = 0;
  function ids() {
    if (!opts.ids || opts.thumb) { tags.innerHTML = ''; tags.style.display = 'none'; return; }
    if (tags.parentNode !== d.body) d.body.appendChild(tags);
    var o = '', sx = scrollX, sy = scrollY, add = function (n, sel, k) { var r = n.getBoundingClientRect(); if (!r.width) return; o += '<button type="button" class="ps-id ' + k + '" data-copy="' + sel.replace(/"/g, '&quot;') + '" style="left:' + Math.max(0, r.left + sx + 4) + 'px;top:' + Math.max(0, r.top + sy + 4) + 'px">' + sel.replace(/</g, '&lt;') + '</button>'; };
    d.querySelectorAll('main section[data-section-id]').forEach(function (n) { add(n, 'section[data-section-id="' + n.dataset.sectionId + '"]', 'sec'); });
    d.querySelectorAll('main [id^="block-"]').forEach(function (n) { add(n, '#' + n.id, 'blk'); });
    tags.innerHTML = o; tags.style.display = '';
  }
  function idsSoon() { clearTimeout(tagT); tagT = setTimeout(ids, 60); }
  new MutationObserver(function (l) { if (l.some(function (m) { return !tags.contains(m.target) && m.target !== tags; })) idsSoon(); }).observe(d.body, { childList: true, subtree: true });
  tags.addEventListener('click', function (e) { var t = e.target.closest('.ps-id'); if (t) { e.stopPropagation(); e.preventDefault(); post({ type: 'copy', text: t.dataset.copy }); } }, true);
  addEventListener('resize', function () { offset(); outline(); frame(); fitAll(); idsSoon(); }); d.addEventListener('load', function () { outline(); frame(); fitAll(); }, true);

  function point(e) { if (opts.thumb || o.contains(e.target)) return; var s = under(e.target, e.clientY), h = s && s.dataset.s; if (h === hov && e.type === 'mousemove') return; hov = h; outline(); if (!drag) cells(); }
  d.addEventListener('mouseover', point); d.addEventListener('mousemove', point);
  d.documentElement.addEventListener('mouseleave', function () { hov = null; outline(); if (!drag) cells(); });
  function menus(e) { var b = e.target.closest('.mb'); if (b) { var on = !d.body.classList.contains('menu-open'); clearTimeout(menus.t); d.body.classList.toggle('menu-closing', !on); if (!on) menus.t = setTimeout(function () { d.body.classList.remove('menu-closing'); }, 600); d.body.classList.toggle('menu-open', on); b.firstChild.textContent = on ? 'Close' : 'Menu'; } else if ((b = e.target.closest('.dback'))) { b.closest('.fold').firstElementChild.setAttribute('aria-expanded', 'false'); } else { b = e.target.closest('button'); var r = b.getBoundingClientRect(); b.parentNode.style.setProperty('--fy', Math.round(r.top + r.height / 2) + 'px'); b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); } }
  d.addEventListener('mousedown', function (e) { if (opts.browse) e.preventDefault(); }, true);
  d.addEventListener('submit', function (e) { e.preventDefault(); });
  d.addEventListener('click', function (e) {
    var bt = e.target.closest('[data-bb]'); if (bt) { e.preventDefault(); return bt.dataset.bb === 'edit' ? choose(blk, idOf(els()[0])) : cmd(bt.dataset.bb); }
    if (hush || fx.contains(e.target) || rw.contains(e.target)) { e.preventDefault(); return; }
    if (opts.thumb) { e.preventDefault(); return; }
    if (opts.browse) { e.preventDefault(); var lk = e.target.closest('a[data-page]'), sc = e.target.closest('[data-s]'); if (e.target.closest('.mb,.fold>button,.dback')) return menus(e); return lk && (!sc || opts.look) ? post({ type: 'page', id: lk.dataset.page }) : post({ type: 'enter', id: sc && sc.dataset.s }); }
    var a = e.target.closest('[data-a]');
    if (e.target.closest('.mb,.fold>button,.dback')) { e.preventDefault(); return menus(e); }
    if (a && a.dataset.a === 'addBlock' && bySid(hov)) settle($('.fg', bySid(hov)));
    if (a) { e.preventDefault(); return post({ type: 'action', action: a.dataset.a, id: hov, rows: a.dataset.a === 'addBlock' && bySid(hov) ? tall(bySid(hov)) : 0 }); }
    if (fmt.contains(e.target)) return;
    var l = e.target.closest('a'); if (l) e.preventDefault();
    if (l && l.dataset.page && (!l.closest('[data-s]') || e.metaKey || e.ctrlKey)) return post({ type: 'page', id: l.dataset.page });
    if (e.target.closest('header.hd')) return post({ type: 'header' }); if (e.target.closest('.abar')) return post({ type: 'bar' });
    if (e.target.closest('footer.ft')) return post({ type: 'footer' });
    var bb = e.target.closest('[data-b]'), s = bb ? e.target.closest('[data-s]') : under(e.target, e.clientY); var gm = bb ? mates(bb) : []; if (gm.length > 1 && was.length === gm.length && gm.every(function (x) { return was.indexOf(x) >= 0; })) gm = [bb.dataset.b]; if (s) choose(gm, s.dataset.s, { text: !!e.target.closest('[contenteditable]') }); else { blk = []; frame(); }
  });
  d.addEventListener('keydown', function (e) {
    if (editing) {
      if (e.key === 'Escape') editing.blur();
      if (e.key === 'Enter' && editing.dataset.e && !/heading|quote|body|words/.test(editing.dataset.e)) { e.preventDefault(); editing.blur(); }
      return;
    }
    if (opts.browse || opts.thumb) return; var l = els(), k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (l.length && ar) { e.preventDefault(); var G = geo(l[0].closest('.fg')); return commit(G, l.map(function (b) { var c = cell(b, G); if (e.shiftKey) { c.w += ar[0]; c.h += ar[1]; } else { c.x = Math.max(-1, Math.min(G.n + 1 - c.w, c.x + ar[0])); c.y += ar[1]; } return { b: b, c: c }; })); }
    if (l.length === 1 && e.key === 'Enter') { var tx = $('.ps-tx', l[0]); if (tx) { e.preventDefault(); return type(tx); } }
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
  d.addEventListener('focusout', function (e) { if (editing && e.target === editing) { if (fmt.contains(e.relatedTarget)) return; var fgrid = editing.closest('.fg'), n = editing; editing = null; if (n.classList.contains('ps-tx')) n.removeAttribute('contenteditable'); fmt.style.display = 'none'; post({ type: 'done' }); if (typed && !drag) settle(fgrid); frame(); } });
  d.addEventListener('dblclick', function (e) { if (opts.thumb || opts.browse || editing) return; var t = e.target.closest('.ps-tx'); if (t) type(t, e.clientX, e.clientY); });
  function send() {
    var s = editing.closest('[data-n],[data-s]'), id = s && (s.dataset.n || s.dataset.s); if (!s) return;
    if (editing.dataset.r) post({ type: 'text', id: id, key: editing.dataset.r, rich: true, value: editing.innerHTML });
    else post({ type: 'text', id: id, key: editing.dataset.e, value: editing.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '') });
  }
  d.addEventListener('input', function (e) { typed = true; if (e.target === editing) { if (editing.innerHTML === '<br>') editing.innerHTML = ''; send(); fit(); outline(); frame(); } });
  d.addEventListener('paste', function (e) { if (!editing) return; e.preventDefault(); d.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  // The block a plain text field belongs to, when its size and alignment can be set from the toolbar.
  var owner = function (n) { var b = n && n.dataset.e && n.closest('[data-b]'); return b && /^(heading|quote)$/.test(b.dataset.k) && /^blocks\.\d+\.(words|quote)$/.test(n.dataset.e) ? b : null; };
  function tools() {
    var n = editing, rich = n && n.dataset.r, b = owner(n), host = n && n.closest('[data-b]');
    if (!n || (!rich && !b) || opts.thumb || opts.browse) { fmt.style.display = 'none'; return; }
    fmt.className = 'ps-fmt ' + (rich ? 'rich' : 'plain'); fmt.style.display = 'block';
    if (rich) {
      var v = String(d.queryCommandValue('formatBlock') || 'p').toLowerCase(), s = getSelection(), at = s.rangeCount && s.anchorNode, blkEl = at && (at.nodeType === 1 ? at : at.parentNode).closest('p,h1,h2,h3,h4,blockquote,li,code');
      if (blkEl && blkEl.closest('code')) v = 'code'; else if (v === 'p' && blkEl && blkEl.classList.contains('p1')) v = 'p1'; else if (v === 'p' && blkEl && blkEl.classList.contains('p3')) v = 'p3';
      $('[data-c=block]', fmt).value = /^(h[1-4]|p1?|p3|blockquote|code)$/.test(v) ? v : 'p';
      ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter', 'justifyRight', 'justifyFull'].forEach(function (c) { var x = $('[data-c=' + c + ']', fmt); try { x.classList.toggle('on', d.queryCommandState(c)); } catch (y) {} });
    } else { $('[data-c=size]', fmt).value = b.dataset.sz || 'm'; ['left', 'center', 'right'].forEach(function (a) { $('[data-c=a-' + a + ']', fmt).classList.toggle('on', (b.className.match(/\bal-(\w+)/) || [])[1] === a); }); }
    ['top', 'mid', 'end'].forEach(function (v) { $$('[data-c=v-' + v + ']', fmt).forEach(function (x) { x.style.display = host && /^(heading|text|quote)$/.test(host.dataset.k) ? '' : 'none'; x.classList.toggle('on', !!host && ((host.className.match(/\bva-(\w+)/) || [])[1] || 'top') === v); }); });
    var r = n.getBoundingClientRect(), s2 = getSelection(), q = s2.rangeCount && !s2.isCollapsed ? s2.getRangeAt(0).getBoundingClientRect() : null, top = (q && q.height ? Math.min(q.top, r.top) : r.top) - fmt.offsetHeight - 10;
    fmt.style.left = Math.max(6, Math.min(innerWidth - fmt.offsetWidth - 6, r.left)) + scrollX + 'px'; fmt.style.top = Math.max(scrollY + 4, top + scrollY) + 'px';
    if (top < 4) fmt.style.top = r.bottom + scrollY + 10 + 'px';
  }
  d.addEventListener('selectionchange', tools); addEventListener('scroll', function () { if (editing) tools(); }, { passive: true });
  var range = null, saved = null;
  // Colors are applied with a marker that is then swapped for a theme color class, so text follows the palette.
  var MARK = { '': 'rgb(10, 11, 0)', accent: 'rgb(10, 11, 1)', accent2: 'rgb(10, 11, 2)', muted: 'rgb(10, 11, 3)', dark: 'rgb(10, 11, 4)', light: 'rgb(10, 11, 5)' };
  function recolor(n) {
    n.querySelectorAll('span[style],font[color]').forEach(function (x) {
      var c = x.style.color || '', k = null; if (x.tagName === 'FONT') { var t = d.createElement('span'); t.style.color = x.getAttribute('color'); c = t.style.color; }
      for (var m in MARK) if (MARK[m] === c) k = m; if (k === null) return;
      var y = d.createElement('span'); if (k) y.className = 'tc-' + k; while (x.firstChild) y.appendChild(x.firstChild);
      if (k) x.replaceWith(y); else x.replaceWith.apply(x, Array.prototype.slice.call(y.childNodes));
    });
    n.querySelectorAll('span[class^=tc-] span[class^=tc-]').forEach(function (x) { if (!x.textContent) x.remove(); });
  }
  function style(v) {
    var s = getSelection(), at = s.rangeCount && s.anchorNode, el = at && (at.nodeType === 1 ? at : at.parentNode);
    if (v === 'code') { var cur = el && el.closest('code'); if (cur) { cur.replaceWith.apply(cur, Array.prototype.slice.call(cur.childNodes)); } else d.execCommand('insertHTML', false, '<code>' + (s.toString() || '\u200b').replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; }) + '</code>'); return; }
    d.execCommand('formatBlock', false, v === 'p1' || v === 'p3' ? 'p' : v);
    var b = getSelection().anchorNode; b = b && (b.nodeType === 1 ? b : b.parentNode).closest('p'); if (b && editing.contains(b)) { b.classList.remove('p1', 'p3'); if (v === 'p1' || v === 'p3') b.classList.add(v); }
  }
  fmt.addEventListener('mousedown', function (e) { if (!e.target.closest('select')) e.preventDefault(); else if (getSelection().rangeCount) saved = getSelection().getRangeAt(0).cloneRange(); });
  fmt.addEventListener('change', function (e) {
    var t = e.target, n = editing; if (!n) return; var b = owner(n);
    // Size and alignment show at once on the block being typed in, which is not redrawn until typing ends.
    if (t.dataset.c === 'size' && b) { b.dataset.sz = t.value; Array.prototype.forEach.call(b.querySelectorAll('[class*="sz-"]'), function (x) { x.className = x.className.replace(/\bsz-\w+/, 'sz-' + t.value); }); tools(); return post({ type: 'blockset', id: idOf(b), block: b.dataset.b, key: 'size', value: t.value }); }
    if (t.dataset.c === 'block') { n.focus(); if (saved) { var s = getSelection(); s.removeAllRanges(); s.addRange(saved); } style(t.value); send(); tools(); }
  });
  fmt.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tc]'), b = e.target.closest('button'), n = editing; if (!b || !n) return; var c = b.dataset.c;
    if (t) { d.execCommand('styleWithCSS', false, true); d.execCommand('foreColor', false, MARK[t.dataset.tc]); d.execCommand('styleWithCSS', false, false); recolor(n); fmt.classList.remove('pal'); send(); return; }
    if (c === 'color') { fmt.classList.toggle('pal'); return; }
    if (/^v-/.test(c)) { var hb = n.closest('[data-b]'); if (hb) { hb.classList.remove('va-mid', 'va-end'); if (c !== 'v-top') hb.classList.add('va-' + c.slice(2)); tools(); post({ type: 'blockset', id: idOf(hb), block: hb.dataset.b, key: 'va', value: c.slice(2) }); } return; }
    if (/^a-/.test(c)) { var bk = owner(n); if (!bk) return; bk.classList.remove('al-left', 'al-center', 'al-right'); bk.classList.add('al-' + c.slice(2)); tools(); return post({ type: 'blockset', id: idOf(bk), block: bk.dataset.b, key: 'align', value: c.slice(2) }); }
    if (c === 'link') { range = { r: getSelection().getRangeAt(0).cloneRange(), n: n }; return post({ type: 'askLink' }); }
    if (c === 'mark') { var s = getSelection(), el = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode), mk = el && el.closest('mark'); if (mk) mk.replaceWith.apply(mk, Array.prototype.slice.call(mk.childNodes)); else if (!s.isCollapsed) d.execCommand('insertHTML', false, '<mark>' + s.toString().replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; }) + '</mark>'); }
    else if (c === 'clear') { d.execCommand('removeFormat'); d.execCommand('unlink'); d.execCommand('formatBlock', false, 'p'); n.querySelectorAll('[class]').forEach(function (x) { x.removeAttribute('class'); }); n.querySelectorAll('span,mark,code').forEach(function (x) { x.replaceWith.apply(x, Array.prototype.slice.call(x.childNodes)); }); }
    else d.execCommand(c);
    n.querySelectorAll('[style]').forEach(function (x) { var a = x.style.textAlign; if (a && /^(p|h[1-4]|li|blockquote|div)$/i.test(x.tagName)) { x.classList.remove('ta-c', 'ta-r', 'ta-j'); if (a !== 'left' && a !== 'start') x.classList.add({ center: 'ta-c', right: 'ta-r', justify: 'ta-j' }[a]); x.style.textAlign = ''; if (!x.getAttribute('style')) x.removeAttribute('style'); } });
    send(); tools();
  });
  function applyLink(url) {
    if (!range || !range.n.isConnected) return;
    window.focus(); range.n.focus(); var s = getSelection(); s.removeAllRanges(); s.addRange(range.r);
    if (url) d.execCommand('createLink', false, url); else d.execCommand('unlink');
    editing = range.n; range = null; send();
  }
  d.addEventListener('change', function (e) { if (e.target.closest('.cmp')) e.target.parentNode.style.setProperty('--x', e.target.value + '%'); });
  // The editor can miss the first hello if this frame loads before it listens, so say it again until the page arrives.
  var hi = 0; (function hello() { if (opts.bodyClass !== undefined || hi++ > 40) return; post({ type: 'ready' }); setTimeout(hello, 250); })();
})();
