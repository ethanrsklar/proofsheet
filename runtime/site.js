// Behaviour for published sites. No dependencies, no tracking.
(function () {
function boot() {
  var d = document, body = d.body;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // Clean addresses. Pages link to folders (/work/ rather than /work/index.html). Opened from disk there is no web server to
  // find the index.html inside a folder, so links get it added back. On the web, an old .../index.html address is tidied.
  if (location.protocol === 'file:') $$('a[href]').forEach(function (a) { var h = a.getAttribute('href'), m = /^([^?#]*)(.*)$/.exec(h); if (!h || /^[a-z][\w+.-]*:|^\/\/|^#/i.test(h) || !/(^|\/)\.{0,2}\/?$/.test(m[1]) || /\.\w+$/.test(m[1])) return; a.setAttribute('href', (m[1] && !/\/$/.test(m[1]) ? m[1] + '/' : m[1]) + 'index.html' + m[2]); });
  else if (/\/index\.html?$/i.test(location.pathname) && history.replaceState) history.replaceState(history.state, '', location.pathname.replace(/index\.html?$/i, '') + location.search + location.hash);

  // Blocks with an animation play it once, as they scroll into view. Visitors who ask for less motion see them at once.
  var anims = $$('.an');
  if (anims.length) {
    if (calm) anims.forEach(function (b) { b.classList.add('in'); });
    else {
      // A block plays once its top passes the lower part of the screen. Blocks the page has already gone past, as after
      // a fast scroll or a jump to a link, play too, so nothing stays hidden.
      var due = false, check = function () { due = false; var h = innerHeight * 0.92; anims = anims.filter(function (b) { if (b.getBoundingClientRect().top < h) { b.classList.add('in'); return false; } return true; }); if (!anims.length) { removeEventListener('scroll', soon); removeEventListener('resize', soon); } };
      var soon = function () { if (!due) { due = true; requestAnimationFrame(check); } };
      addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon); check();
    }
  }
  // Pictures that load as you scroll fade in instead of popping.
  if (!calm) $$('img[loading=lazy]').forEach(function (im) { if (im.complete) return; im.classList.add('ld'); var done = function () { im.classList.add('ok'); }; im.addEventListener('load', done); im.addEventListener('error', done); });

  // headings set to fill the width
  function fit() { $$('.sz-fit,.fbig').forEach(function (h) { var p = h.parentNode, cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); h.style.fontSize = '100px'; h.style.display = 'inline-block'; var k = h.offsetWidth; h.style.display = ''; if (k && w) h.style.fontSize = Math.min(100 * w / k * 0.995, innerHeight * 0.5) + 'px'; }); }
  fit(); addEventListener('resize', fit); if (d.fonts) d.fonts.ready.then(fit);

  // menu
  var mb = d.querySelector('.mb');
  // menu-closing keeps the header above the page while the menu fades or slides away.
  var shut; function menu(open) { if (!open) setTimeout(function () { $$('.fold>button').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); }); }, 400); var was = body.classList.contains('menu-open'); clearTimeout(shut); body.classList.toggle('menu-closing', was && !open); if (was && !open) shut = setTimeout(function () { body.classList.remove('menu-closing'); }, 600); body.classList.toggle('menu-open', open); mb.setAttribute('aria-expanded', open); mb.firstChild.textContent = open ? 'Close' : 'Menu'; }
  if (mb) {
    var narrow = matchMedia('(max-width:860px)');
    mb.addEventListener('click', function () { menu(!body.classList.contains('menu-open')); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('menu-open') && !(narrow.matches && d.querySelector('.fold>button[aria-expanded=true]'))) { menu(false); mb.focus(); } });
    $$('.fold>button').forEach(function (b) {
      b.addEventListener('click', function () { var o = b.getAttribute('aria-expanded') !== 'true', r = b.getBoundingClientRect(); b.parentNode.style.setProperty('--fy', Math.round(r.top + r.height / 2) + 'px'); $$('.fold>button').forEach(function (x) { x.setAttribute('aria-expanded', x === b && o); }); if (o && narrow.matches) setTimeout(function () { var k = b.nextElementSibling.querySelector('.dback'); if (k) k.focus({ preventScroll: true }); }, 60); });
    });
    // Back closes the phone sub-menu and returns to the main list.
    $$('.dback').forEach(function (k) { k.addEventListener('click', function () { var b = k.closest('.fold').firstElementChild; b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }); });
    d.addEventListener('click', function (e) { if (!e.target.closest('.fold')) $$('.fold>button').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); }); });
    d.addEventListener('keydown', function (e) { var f = e.key === 'Escape' && d.activeElement.closest && d.activeElement.closest('.fold'); if (f) { f.firstChild.setAttribute('aria-expanded', 'false'); f.firstChild.focus(); } });
    $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  }
  // the year in the copyright line moves forward by itself
  $$('[data-year]').forEach(function (n) { var y = new Date().getFullYear(), from = +n.dataset.from; if (y > +n.dataset.year) n.textContent = (from && from < y ? from + '\u2013' : '') + y; });
  $$('[data-top]').forEach(function (n) { n.addEventListener('click', function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); }); });

  // a header that hides going down and returns going up
  var bk = d.querySelector('.hd.back');
  if (bk) { var ly = scrollY; addEventListener('scroll', function () { var y = Math.max(0, scrollY); if (Math.abs(y - ly) < 6) return; bk.classList.toggle('away', y > ly && y > 140 && !bk.contains(d.activeElement)); ly = y; }, { passive: true }); }
  // Blocks in a screen-filling section sit in the middle or at the bottom by whole rows, so every cell stays the same size.
  function offset() {
    var phone = matchMedia('(max-width:720px)').matches;
    document.querySelectorAll('.fg.vp-center,.fg.vp-end').forEach(function (g) {
      if (phone) { g.style.removeProperty('--off'); return; }
      var cs = getComputedStyle(g), gap = parseFloat(cs.rowGap) || 0, rh = parseFloat(cs.gridTemplateRows) || 0, min = parseFloat(cs.minHeight) || 0, used = 0;
      Array.prototype.forEach.call(g.children, function (n) { var y = +n.style.getPropertyValue('--y'), h = +n.style.getPropertyValue('--h'); if (y && h) used = Math.max(used, y + h - 1); });
      var fit = rh ? Math.floor((min + gap) / (rh + gap)) : 0, spare = Math.max(0, fit - used);
      g.style.setProperty('--off', g.classList.contains('vp-end') ? spare : Math.floor(spare / 2));
    });
  }
  offset(); addEventListener('resize', offset);
  // Floating headers: room for them at the top of the page, and an adaptive one takes the colors of the section under it.
  var flo = d.querySelector('.hd.flo');
  if (flo) {
    var room = function () { d.documentElement.style.setProperty('--hh', flo.offsetHeight + 'px'); }; room(); addEventListener('resize', room);
    if (flo.classList.contains('hg-adaptive')) {
      var tint = function () { if (d.body.classList.contains('menu-open')) return; var y = flo.getBoundingClientRect().bottom - 2, s = null; d.querySelectorAll('main > .s').forEach(function (x) { var r = x.getBoundingClientRect(); if (r.top <= y && r.bottom > y) s = x; }); if (!s) return; var i = s.querySelector(':scope > .in') || s; flo.style.color = getComputedStyle(i).color; };
      addEventListener('scroll', tint, { passive: true }); addEventListener('resize', tint); tint();
    }
  }
  var over = d.querySelector('.hd.over.sticky,.hd.shr');
  if (over) { var shr = over.classList.contains('shr'), sc = function () { over.classList.toggle('scrolled', scrollY > (shr && over.classList.contains('scrolled') ? 8 : 60)); }; addEventListener('scroll', sc, { passive: true }); sc(); }

  // sections scrolling in
  if (body.classList.contains('mo') && 'IntersectionObserver' in window && !calm) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
    $$('.s').forEach(function (s, i) { if (i && s.getBoundingClientRect().top > innerHeight * 0.8) { s.classList.add('wait'); io.observe(s); } });
  }

  // lightbox
  var box, list, at, opener;
  function show(i) {
    at = (i + list.length) % list.length;
    var b = list[at], im = box.querySelector('img');
    im.src = b.dataset.full; im.alt = b.dataset.alt; im.classList.remove('sw'); void im.offsetWidth; im.classList.add('sw');
    box.querySelector('p').textContent = b.dataset.cap;
    box.querySelector('.c').textContent = (at + 1) + ' / ' + list.length;
    [1, -1].forEach(function (k) { var n = list[(at + k + list.length) % list.length]; if (n) new Image().src = n.dataset.full; });
  }
  function openBox(btn) {
    if (!box) {
      box = d.createElement('dialog'); box.className = 'lbx'; box.tabIndex = -1; box.autofocus = true; box.setAttribute('aria-label', 'Image viewer');
      var ic = function (p) { return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="' + p + '" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'; };
      box.innerHTML = '<img alt=""><span class="c"></span><p></p><button class="p" aria-label="Previous image">' + ic('M15 4l-8 8 8 8') + '</button><button class="n" aria-label="Next image">' + ic('M9 4l8 8-8 8') + '</button><button class="x" aria-label="Close">' + ic('M5 5l14 14M19 5L5 19') + '</button>';
      body.appendChild(box);
      box.querySelector('.p').onclick = function () { show(at - 1); };
      box.querySelector('.n').onclick = function () { show(at + 1); };
      box.querySelector('.x').onclick = function () { box.close(); };
      box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
      box.addEventListener('close', function () { body.style.overflow = ''; if (opener) opener.focus(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
      var x0 = null;
      box.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
      box.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 44) show(at + (dx < 0 ? 1 : -1)); x0 = null; });
    }
    opener = btn;
    list = $$('.lb', btn.closest('.g')).filter(function (b) { return !b.closest('[inert]'); }).sort(function (a, b) { return (+a.parentNode.style.order || 0) - (+b.parentNode.style.order || 0); });
    var multi = list.length > 1 ? '' : 'none';
    ['.p', '.n', '.c'].forEach(function (s) { box.querySelector(s).style.display = multi; });
    body.style.overflow = 'hidden'; box.showModal(); show(list.indexOf(btn));
  }

  d.addEventListener('click', function (e) {
    var lb = e.target.closest('.lb'); if (lb) return openBox(lb);
    var yt = e.target.closest('.yt');
    if (yt) {
      var f = d.createElement('iframe');
      f.src = yt.dataset.src + (yt.dataset.src.indexOf('?') < 0 ? '?' : '&') + 'autoplay=1'; f.title = yt.getAttribute('aria-label').slice(5);
      f.referrerPolicy = 'strict-origin-when-cross-origin'; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.style.cssText = yt.style.cssText + ';width:100%;height:auto;border:0;display:block';
      yt.replaceWith(f); f.focus();
    }
  });

  // YouTube and Vimeo videos in the background. The still stays until the player says that it is playing, so nothing flashes
  // and a phone that blocks autoplay keeps the still.
  // YouTube covers the first three seconds of every start with a title and buttons. Those stay out of sight: near the end a
  // second player starts behind the first, and takes over once its own cover has cleared.
  function film(w) {
    var yt = w.dataset.wv === 'youtube', home = new URL(w.dataset.src).origin, front = null, pair = [], due = false;
    function player() {
      var f = d.createElement('iframe'), p = { f: f }, poll, wait;
      p.say = function (m) { if (f.contentWindow) f.contentWindow.postMessage(yt ? JSON.stringify(m) : m, home); };
      p.run = function (fn, a) { p.say({ event: 'command', func: fn, args: a || [], id: 1, channel: 'widget' }); };
      var show = function () { var was = front; if (was === p) return; front = p; due = false; f.style.zIndex = 1; f.classList.add('on'); if (was) { was.f.style.zIndex = 0; setTimeout(function () { was.f.classList.remove('on'); was.run('pauseVideo'); }, 900); } };
      f.src = w.dataset.src; f.allow = 'autoplay'; f.title = 'Background video'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.referrerPolicy = 'strict-origin-when-cross-origin';
      if (yt) f.addEventListener('load', function () { var n = 0; poll = setInterval(function () { if (n++ > 40) clearInterval(poll); p.say({ event: 'listening', id: 1, channel: 'widget' }); }, 250); });
      addEventListener('message', function (e) {
        if (e.source !== f.contentWindow || e.origin !== home) return; var m = e.data; try { if (typeof m === 'string') m = JSON.parse(m); } catch (x) { return; } if (!m) return;
        if (yt) {
          clearInterval(poll); if (m.event === 'onError') return f.remove(); var i = m.info; if (!i || typeof i !== 'object') return;
          if (i.duration) p.len = i.duration; if (i.playerState !== undefined) { clearTimeout(wait); if (i.playerState === 1) wait = setTimeout(show, 3600); }
          if (front === p && !due && p.len > 8 && i.currentTime > p.len - 5.5) { due = true; var q = pair[0] === p ? pair[1] : pair[0]; if (q) { q.run('seekTo', [0, true]); q.run('playVideo'); } else player(); }
          return;
        }
        if (m.event === 'ready') { ['play', 'timeupdate', 'error'].forEach(function (v) { p.say({ method: 'addEventListener', value: v }); }); p.say({ method: 'getVideoWidth' }); p.say({ method: 'getVideoHeight' }); }
        if (m.method === 'getVideoWidth' && m.value > 0) w.vw = m.value; if (m.method === 'getVideoHeight' && m.value > 0) w.vh = m.value; if (w.vw && w.vh) w.style.setProperty('--r', w.vw / w.vh);
        if (m.event === 'play' || m.event === 'timeupdate') show(); if (m.event === 'error') f.remove();
      });
      pair.push(p); w.appendChild(f);
    }
    player();
  }
  if (!calm && !window.PS_STILL) {
    var films = $$('.wv[data-src]'), fo = 'IntersectionObserver' in window && new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { fo.unobserve(e.target); film(e.target); } }); }, { rootMargin: '200px' });
    films.forEach(function (w) { if (fo) fo.observe(w); else film(w); });
  }

  // slideshow
  $$('.g-slideshow').forEach(function (g) {
    var s = g.querySelector('.slides'), n = s.children.length, c = g.querySelector('.count'), t;
    var idx = function () { return Math.round(s.scrollLeft / (s.clientWidth || 1)); };
    var go = function (i) { s.scrollTo({ left: ((i + n) % n) * s.clientWidth, behavior: calm ? 'auto' : 'smooth' }); };
    s.addEventListener('scroll', function () { c.textContent = (idx() + 1) + ' / ' + n; }, { passive: true });
    $$('.sctl button', g).forEach(function (b) { b.addEventListener('click', function () { stop(); go(idx() + +b.dataset.dir); }); });
    s.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); stop(); go(idx() + (e.key === 'ArrowLeft' ? -1 : 1)); } });
    function stop() { clearInterval(t); t = null; }
    if (s.dataset.auto && !calm && n > 1) {
      t = setInterval(function () { if (!d.hidden) go(idx() + 1); }, s.dataset.auto * 1000);
      ['pointerdown', 'focusin', 'wheel'].forEach(function (ev) { g.addEventListener(ev, stop, { passive: true }); });
    }
  });

  // drag to scroll
  $$('.strip').forEach(function (s) {
    var x = null, left, moved;
    s.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button) return; x = e.clientX; left = s.scrollLeft; moved = false; });
    addEventListener('pointermove', function (e) { if (x === null) return; if (Math.abs(e.clientX - x) > 5) { moved = true; s.classList.add('drag'); } if (moved) s.scrollLeft = left - (e.clientX - x); });
    addEventListener('pointerup', function () { if (x === null) return; x = null; setTimeout(function () { s.classList.remove('drag'); moved = false; }, 0); });
    s.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    s.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });

  $$('.cmp input').forEach(function (i) { var f = function () { i.parentNode.style.setProperty('--x', i.value + '%'); }; i.addEventListener('input', f); });

  if (body.classList.contains('prot')) ['contextmenu', 'dragstart'].forEach(function (ev) { d.addEventListener(ev, function (e) { if (e.target.closest('img,.im,.lbx,.hv')) e.preventDefault(); }); });

  // contact forms
  $$('form.cf[action="/_ps/form"]').forEach(function (f) {
    var t0 = Date.now();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = f.querySelector('.fmsg'), btn = f.querySelector('[type=submit]');
      var data = { t: Date.now() - t0 };
      new FormData(f).forEach(function (v, k) { data[k] = k in data ? data[k] + ', ' + v : v; });
      btn.disabled = true; msg.textContent = 'Sending';
      fetch(f.getAttribute('action'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); }); })
        .then(function () { f.reset(); msg.textContent = f.dataset.done; })
        .catch(function (x) { msg.textContent = x.message || 'Your message was not sent. Check your connection and try again.'; })
        .then(function () { btn.disabled = false; });
    });
  });
}

// A page behind a password arrives encrypted. With a key saved from an earlier visit it opens straight away; otherwise
// the visitor enters the password, the key is made from it in the browser, and the page opens. The key is kept for the
// time the owner chose, so the other pages behind the same password open without asking.
var box = document.getElementById('ps-sealed'), info; try { info = box && JSON.parse(box.textContent); } catch (e) { info = null; }
if (!info) return boot();
var keep = info.t ? localStorage : sessionStorage, name = 'ps-lock-' + info.l, root = document.documentElement;
var bytes = function (s) { return Uint8Array.from(atob(s), function (ch) { return ch.charCodeAt(0); }); };
var text = function (u8) { var s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
function open(key) {
  return crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt'])
    .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(info.v) }, k, bytes(info.c)); })
    .then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
}
function show(page) {
  var st = document.createElement('style'); st.textContent = page.css; document.head.appendChild(st);
  document.body.innerHTML = page.body; root.classList.remove('ps-opening');
  if (page.ex) { var t = document.createElement('template'); t.innerHTML = page.ex; var o = t.content.firstChild, n = document.createElement('script'); for (var i = 0; i < o.attributes.length; i++) n.setAttribute(o.attributes[i].name, o.attributes[i].value); n.async = false; document.head.appendChild(n); }
  if (location.hash) { var to = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (to) to.scrollIntoView(); }
  boot();
}
function ask() {
  root.classList.remove('ps-opening'); boot();
  var f = document.querySelector('form[data-unlock]'); if (!f) return;
  var msg = f.parentNode.querySelector('.pw-msg'), btn = f.querySelector('button');
  if (!window.crypto || !crypto.subtle) { msg.textContent = 'This page can only be unlocked over a secure (https) connection.'; return; }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); btn.disabled = true; msg.textContent = 'Checking\u2026';
    crypto.subtle.importKey('raw', new TextEncoder().encode(f.password.value), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(info.s), iterations: info.i, hash: 'SHA-256' }, k, 256); })
      .then(function (bits) { var key = text(new Uint8Array(bits)); return open(key).then(function () { try { keep.setItem(name, JSON.stringify({ k: key, u: info.t ? Date.now() + info.t : 0 })); } catch (x) {} location.reload(); }); })
      .catch(function () { msg.textContent = 'That password is not right. Check it and try again.'; btn.disabled = false; f.password.select(); });
  });
}
var saved; try { saved = JSON.parse(keep.getItem(name)); } catch (e) { saved = null; }
if (saved && (!saved.u || saved.u > Date.now()) && window.crypto && crypto.subtle) open(saved.k).then(show, function () { try { keep.removeItem(name); } catch (x) {} ask(); });
else { try { keep.removeItem(name); } catch (x) {} ask(); }
})();
