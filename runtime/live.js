// Runs a page of the site exactly as visitors get it, inside the editor's Preview. The frame is sandboxed, so nothing here can
// reach the editor. Links are handed back to Preview, and forms, orders and bookings stop here instead of being sent.
(function () {
  var d = document, w = window, files = {}, search = '[]';
  // Only runs sandboxed, and only for the page that it came from.
  if (self.origin !== 'null' || parent === w) return;
  // YouTube and Vimeo play in a window over the preview. Other players load in place, as on the site.
  var WATCH = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/[\w-]{11}|player\.vimeo\.com\/video\/\d+(\?h=\w+)?)$/;
  var post = function (m) { parent.postMessage(Object.assign({ ps: 1 }, m), '*'); };
  var note = function (t) { post({ type: 'note', text: t }); };

  // Sandboxed pages have no storage of their own. This one lasts as long as the preview is open, so a cart survives a change of page.
  function box(name, data) {
    var keep = function () { post({ type: 'store', name: name, data: data }); };
    var s = { getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; }, setItem: function (k, v) { data[k] = String(v); keep(); }, removeItem: function (k) { delete data[k]; keep(); }, clear: function () { data = {}; keep(); }, key: function (i) { var k = Object.keys(data)[i]; return k === undefined ? null : k; } };
    Object.defineProperty(s, 'length', { get: function () { return Object.keys(data).length; } });
    try { Object.defineProperty(w, name, { value: s, configurable: true }); } catch (e) {}
  }
  var reply = function (status, body) { return Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status, headers: { 'content-type': 'application/json' } })); };
  var real = w.fetch;
  w.fetch = function (u, o) {
    var p; try { p = new URL(u && u.url || u, location.href); } catch (e) { return real.apply(w, arguments); }
    if (p.origin !== location.origin) return real.apply(w, arguments);
    if (/search\.json$/.test(p.pathname)) return reply(200, search);
    if (/_ps\/(form|join|comment)$/.test(p.pathname)) { note('This is a preview, so nothing was sent.'); return reply(200, { ok: true }); }
    return reply(400, { error: /_ps\/(quote|checkout)$/.test(p.pathname) ? 'Checkout opens on your published site.' : 'This part works on your published site.' });
  };

  // YouTube and Vimeo refuse to play inside this sandboxed frame, so backgrounds show the video's still here instead.
  w.PS_STILL = true;
  function wire() {
    w.addEventListener('click', function (e) {
      if (e.defaultPrevented) return;
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var raw = a.getAttribute('href').trim(); if (!raw || raw[0] === '#') return;
      var u; try { u = new URL(raw, location.href); } catch (x) { return; }
      if (!/^https?:$/.test(u.protocol) || u.origin !== location.origin) { if (/^https?:$/.test(u.protocol) && a.target !== '_blank') { e.preventDefault(); w.open(u.href, '_blank', 'noopener'); } return; }
      if (/^\/media\//.test(u.pathname) || /\/_ps\//.test(u.pathname)) { a.target = '_blank'; return; }
      e.preventDefault();
      // "about" and "/about" both mean the page at that address on the site.
      var path = /^([a-z]+:|\/)/i.test(raw) ? u.pathname.replace(/^\/~(?=\/|$)/, '') : '/' + raw.split(/[?#]/)[0];
      post({ type: 'go', path: path, hash: u.hash });
    });
    // Phones and tablets show no scrollbar beside the page, so the preview at those widths takes none either and lays the page
    // out at the full width, as the device would.
    d.addEventListener('DOMContentLoaded', function () { var st = d.createElement('style'); st.textContent = '@media(max-width:1024px){html{scrollbar-width:none}html::-webkit-scrollbar{display:none}}'; d.head.appendChild(st); });
    d.addEventListener('DOMContentLoaded', function () {
      var ws = d.querySelectorAll('.wv[data-src]'); if (!ws.length) return; post({ type: 'still' });
      Array.prototype.forEach.call(ws, function (v) { var id = /\/embed\/([\w-]{11})/.exec(v.dataset.src); if (id && !v.querySelector('img')) { var i = d.createElement('img'); i.src = 'https://i.ytimg.com/vi/' + id[1] + '/hqdefault.jpg'; i.alt = ''; v.appendChild(i); } });
      // Vimeo has no still at a fixed address, so its oEmbed answer gives one.
      Array.prototype.forEach.call(ws, function (v) {
        var vm = /player\.vimeo\.com\/video\/(\d+)(?:\?h=(\w+))?/.exec(v.dataset.src); if (!vm || v.querySelector('img')) return;
        fetch('https://vimeo.com/api/oembed.json?width=1280&url=' + encodeURIComponent('https://vimeo.com/' + vm[1] + (vm[2] ? '/' + vm[2] : ''))).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { if (!j.thumbnail_url || v.querySelector('img')) return; var i = d.createElement('img'); i.src = j.thumbnail_url; i.alt = ''; i.setAttribute('data-vt', ''); v.appendChild(i); }).catch(function () {});
      });
    });
    w.addEventListener('submit', function (e) { if (e.defaultPrevented) return; e.preventDefault(); note('This is a preview, so nothing was sent.'); });
    // YouTube and Vimeo need more access than this frame has, so Preview plays their videos on top of it.
    d.addEventListener('click', function (e) {
      var y = e.target.closest('.yt'); if (!y || y.classList.contains('vout') || !WATCH.test(y.dataset.src)) return; e.stopPropagation(); e.preventDefault();
      post({ type: 'watch', src: y.dataset.src });
    }, true);
    w.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented && !d.querySelector('dialog[open]') && !d.body.classList.contains('menu-open')) post({ type: 'esc' }); }, true);
  }

  w.addEventListener('message', function (e) {
    var m = e.data; if (e.source !== parent || e.origin !== location.origin || !m || !m.ps || m.type !== 'page') return;
    for (var k in m.blobs) files[k] = URL.createObjectURL(m.blobs[k]);
    var local = function (h) { return h.replace(/blob:https?:[^"'\s),\\]+/g, function (u) { return files[u] || u; }); };
    search = local(m.search); box('localStorage', m.local); box('sessionStorage', m.session);
    var jar = ''; try { Object.defineProperty(d, 'cookie', { configurable: true, get: function () { return jar; }, set: function (v) { jar = (jar ? jar + '; ' : '') + String(v).split(';')[0]; } }); } catch (x) {}
    d.open(); wire(); d.write(local(m.html)); d.close();
  });
  post({ type: 'ready' });
})();
