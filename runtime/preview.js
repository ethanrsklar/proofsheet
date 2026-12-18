// Runs inside the sandboxed preview frame. It only talks to the editor through postMessage.
(function () {
  var d = document, cur = {}, opts = {}, editing = null, sel = null, hov = null, composing = false;
  var post = function (m) { parent.postMessage(Object.assign({ ps: 1 }, m), '*'); };
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var css = d.createElement('style'); d.head.appendChild(css);
  var hdr = $('#h'), main = $('#main'), ftr = $('#f');
  var I = { up: 'M12 19V6M6 12l6-6 6 6', down: 'M12 5v13M6 12l6 6 6-6', dup: 'M8 8h11v11H8zM5 16V5h11', del: 'M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13', eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z' };
  var names = { up: 'Move up', down: 'Move down', dup: 'Duplicate', del: 'Delete', eye: 'Hide or show' };

  var ic = function (k) { return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + k + '"/></svg>'; };
  var o = d.createElement('div'); o.className = 'ps-o';
  o.innerHTML = '<div class="ps-bar"><button class="ps-t ps-edit" data-a="edit">' + ic('M4 20l1-5L16 4l4 4L9 19z') + 'Edit section</button>' + Object.keys(I).map(function (k) { return '<button class="ps-t" data-a="' + k + '" title="' + names[k] + '" aria-label="' + names[k] + '">' + ic(I[k]) + '</button>'; }).join('') + '</div><button class="ps-add top" data-a="addTop"><span>+</span> Add section</button><button class="ps-add" data-a="add"><span>+</span> Add section</button>';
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
    place(bySid(sel), os); var h = bySid(hov); place(h, o);
    if (h) {
      var hd = $('.hd.over'); o.firstChild.style.top = hd && h === main.firstElementChild ? hd.offsetHeight + 'px' : '0';
      var add = $('.ps-add:not(.top)', o); add.style.bottom = h.getBoundingClientRect().bottom > innerHeight - 18 && h.getBoundingClientRect().bottom < innerHeight + 18 || h === main.lastElementChild && !ftr.firstElementChild ? '8px' : '';
      $('.top', o).style.display = h === main.firstElementChild && h.getBoundingClientRect().top + scrollY > 20 ? '' : 'none'; }
  }

  // headings set to fill the width
  function fit() { d.querySelectorAll('.sz-fit,.fbig').forEach(function (h) { var p = h.parentNode, cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); h.style.fontSize = '100px'; h.style.display = 'inline-block'; var k = h.offsetWidth; h.style.display = ''; if (k && w) h.style.fontSize = Math.min(100 * w / k * 0.995, innerHeight * 0.5) + 'px'; }); }
  addEventListener('resize', fit); if (d.fonts) d.fonts.addEventListener('loadingdone', fit);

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
    if (m.scroll) { var t = bySid(m.scroll); if (t) t.scrollIntoView({ block: 'nearest' }); }
    fit(); outline(); requestAnimationFrame(outline);
  }
  addEventListener('message', function (e) { if (e.source === parent && e.data && e.data.ps) { if (e.data.type === 'render') render(e.data); if (e.data.type === 'link') applyLink(e.data.url); } });
  addEventListener('resize', outline); d.addEventListener('load', outline, true);

  d.addEventListener('mouseover', function (e) { if (opts.thumb) return; if (o.contains(e.target)) return; var s = e.target.closest('[data-s]'); hov = s && s.dataset.s; outline(); });
  d.documentElement.addEventListener('mouseleave', function () { hov = null; outline(); });
  function menus(e) { var b = e.target.closest('.mb'); if (b) { var on = !d.body.classList.contains('menu-open'); d.body.classList.toggle('menu-open', on); b.firstChild.textContent = on ? 'Close' : 'Menu'; } else { b = e.target.closest('button'); b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); } }
  d.addEventListener('mousedown', function (e) { if (opts.browse) e.preventDefault(); }, true);
  d.addEventListener('submit', function (e) { e.preventDefault(); });
  d.addEventListener('click', function (e) {
    if (opts.thumb) { e.preventDefault(); return; }
    if (opts.browse) { e.preventDefault(); var lk = e.target.closest('a[data-page]'), sc = e.target.closest('[data-s]'); if (e.target.closest('.mb,.fold>button')) return menus(e); return lk && !sc ? post({ type: 'page', id: lk.dataset.page }) : post({ type: 'enter', id: sc && sc.dataset.s }); }
    var a = e.target.closest('[data-a]');
    if (e.target.closest('.mb,.fold>button')) { e.preventDefault(); return menus(e); }
    if (a) { e.preventDefault(); return post({ type: 'action', action: a.dataset.a, id: hov }); }
    if (fmt.contains(e.target)) return;
    var l = e.target.closest('a'); if (l) e.preventDefault();
    if (l && l.dataset.page && (!l.closest('[data-s]') || e.metaKey || e.ctrlKey)) return post({ type: 'page', id: l.dataset.page });
    if (e.target.closest('header.hd')) return post({ type: 'header' });
    if (e.target.closest('footer.ft')) return post({ type: 'footer' });
    var s = e.target.closest('[data-s]');
    if (s) { sel = s.dataset.s; outline(); post({ type: 'select', id: sel, text: !!e.target.closest('[contenteditable]') }); }
  });
  d.addEventListener('keydown', function (e) {
    if (editing) {
      if (e.key === 'Escape') editing.blur();
      if (e.key === 'Enter' && editing.dataset.e && !/heading|quote|body/.test(editing.dataset.e)) { e.preventDefault(); editing.blur(); }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && /^[zys]$/i.test(e.key)) { e.preventDefault(); post({ type: 'key', key: e.key.toLowerCase(), shift: e.shiftKey }); }
  });

  // inline editing
  d.addEventListener('focusin', function (e) { var n = e.target.closest('[contenteditable]'); if (n) { editing = n; try { d.execCommand('defaultParagraphSeparator', false, 'p'); } catch (x) {} } });
  d.addEventListener('focusout', function (e) { if (editing && e.target === editing) { editing = null; fmt.style.display = 'none'; post({ type: 'done' }); } });
  function send() {
    var s = editing.closest('[data-s]'); if (!s) return;
    if (editing.dataset.r) post({ type: 'text', id: s.dataset.s, key: editing.dataset.r, rich: true, value: editing.innerHTML });
    else post({ type: 'text', id: s.dataset.s, key: editing.dataset.e, value: editing.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '') });
  }
  d.addEventListener('input', function (e) { if (e.target === editing) { if (editing.innerHTML === '<br>') editing.innerHTML = ''; send(); fit(); outline(); } });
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
