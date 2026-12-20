(function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mmss(t) { return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }

  /* 01 focus timer: modes, pause, a 10 second wait to end, limited stops */
  var MODES = {
    pomo: { len: 1500, top: 'focus', sub: 'round 1 of 4' },
    '5217': { len: 3120, top: 'focus', sub: 'then 17 off' },
    flow: { len: 0, top: 'flowtime', sub: 'stop when ready' }
  };
  var tm = { mode: 'pomo', el: 0, run: true, ended: false, wait: 0, stops: 3 };
  var tTime = $('[data-t-time]'), tTop = $('[data-t-top]'), tSub = $('[data-t-sub]'), tStops = $('[data-t-stops]');
  var tPause = $('[data-t-pause]'), tEnd = $('[data-t-end]'), ring = $('[data-ring]');
  function put(el, txt) { if (el && el.textContent !== txt) el.textContent = txt; }
  function drawTimer() {
    if (!tTime) return;
    var m = MODES[tm.mode];
    put(tTime, m.len ? mmss(Math.max(0, m.len - tm.el)) : mmss(tm.el));
    if (tm.wait) { put(tTop, 'ending in ' + tm.wait); put(tSub, 'still sure?'); }
    else if (tm.ended) { put(tTop, 'session ended'); put(tSub, 'nice work'); }
    else if (!tm.run) { put(tTop, 'paused'); put(tSub, 'take your time'); }
    else { put(tTop, m.top); put(tSub, m.sub); }
    if (ring) ring.style.setProperty('--p', (m.len ? tm.el / m.len : (tm.el % 3600) / 3600).toFixed(4));
    put(tPause, tm.wait ? 'keep going' : tm.ended ? 'start' : (tm.run ? 'pause' : 'resume'));
    put(tEnd, tm.wait ? 'wait ' + tm.wait + 's' : 'end session');
    tEnd.disabled = !!tm.wait || tm.ended || tm.stops === 0;
    put(tStops, tm.stops ? tm.stops + (tm.stops === 1 ? ' stop' : ' stops') + ' left today' : "no stops left today. you've got this.");
    tStops.classList.toggle('warn', tm.stops <= 1);
  }
  $$('.seg [data-mode]').forEach(function (b) {
    b.addEventListener('click', function () {
      tm.mode = b.dataset.mode; tm.el = 0; tm.run = true; tm.ended = false; tm.wait = 0;
      $$('.seg [data-mode]').forEach(function (o) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
      drawTimer();
    });
  });
  if (tPause) tPause.addEventListener('click', function () {
    if (tm.wait) tm.wait = 0;
    else if (tm.ended) { tm.ended = false; tm.el = 0; tm.run = true; }
    else tm.run = !tm.run;
    drawTimer();
  });
  $$('[data-stops]').forEach(function (b) {
    b.addEventListener('click', function () {
      tm.stops = +b.dataset.stops;
      if (tm.ended) { tm.ended = false; tm.el = 0; tm.run = true; }
      $$('[data-stops]').forEach(function (o) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
      drawTimer();
    });
  });
  if (tEnd) tEnd.addEventListener('click', function () {
    if (tm.wait || tm.ended || !tm.stops) return;
    tm.wait = 10; drawTimer();
  });

  /* 04 room card keeps its own countdown */
  var roomTime = $('[data-room-time]'), roomEl = 15;
  setInterval(function () {
    if (tm.wait) {
      tm.wait--;
      if (!tm.wait) { tm.ended = true; tm.run = false; tm.el = 0; tm.stops--; }
    }
    if (tm.run) {
      tm.el++;
      var m = MODES[tm.mode];
      if (m.len && tm.el >= m.len) tm.el = 0;
    }
    drawTimer();
    roomEl = (roomEl + 1) % 1500;
    put(roomTime, mmss(1500 - roomEl));
  }, 1000);
  drawTimer();

  /* 02 blocker: step through what happens, or let it play */
  var frames = $$('[data-frame]'), steps = $$('[data-step]'), cur = 0, auto;
  function show(i) {
    cur = i;
    frames.forEach(function (f, k) { f.classList.toggle('on', k === i); });
    steps.forEach(function (s, k) { s.classList.toggle('on', k === i); s.setAttribute('aria-pressed', k === i); });
  }
  function play() { clearInterval(auto); auto = setInterval(function () { show((cur + 1) % frames.length); }, 3200); }
  steps.forEach(function (s) { s.addEventListener('click', function () { show(+s.dataset.step); play(); }); });
  if (frames.length) { show(0); play(); }

  /* 03 to-do: tick tasks, add tasks, pick one and start */
  var list = $('[data-tasks]'), count = $('[data-todo-count]'), pick = $('[data-pick]'), started = $('[data-started]');
  function refresh() {
    if (!list) return;
    var items = $$('li', list), done = 0, keep = pick.value;
    pick.innerHTML = '';
    items.forEach(function (li) {
      var name = $('b', li).textContent;
      if (li.classList.contains('done')) { done++; return; }
      var o = document.createElement('option'); o.value = name; o.textContent = name; pick.appendChild(o);
    });
    if (keep && [].some.call(pick.options, function (o) { return o.value === keep; })) pick.value = keep;
    if (!pick.options.length) { var o = document.createElement('option'); o.textContent = 'all done!'; o.value = ''; pick.appendChild(o); }
    items.forEach(function (li) { li.classList.toggle('pick', $('b', li).textContent === pick.value && !li.classList.contains('done')); });
    count.textContent = done + ' of ' + items.length + ' done';
  }
  function wire(li) {
    var box = $('.box', li);
    box.addEventListener('click', function () {
      var on = li.classList.toggle('done'); box.setAttribute('aria-checked', on); refresh();
    });
    $('.t', li).addEventListener('click', function () {
      if (li.classList.contains('done')) return;
      pick.value = $('b', li).textContent; refresh();
    });
  }
  if (list) {
    $$('li', list).forEach(wire);
    pick.addEventListener('change', refresh);
    $('[data-add]').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var inp = $('input', ev.target), name = inp.value.trim();
      if (!name) return;
      var li = document.createElement('li');
      li.innerHTML = '<button type="button" class="box" role="checkbox" aria-checked="false"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg></button><div class="t"><b></b><small>just added</small></div>';
      $('b', li).textContent = name; $('.box', li).setAttribute('aria-label', name);
      list.appendChild(li); wire(li); inp.value = '';
      if ($$('li', list).length > 5) list.removeChild($('li', list));
      refresh();
    });
    $('[data-start]').addEventListener('click', function () {
      started.textContent = '';
      void started.offsetWidth;
      started.textContent = pick.value ? 'session started · ' + pick.value + ' · 25:00' : 'nothing left to do today. enjoy the rest of your day.';
    });
    refresh();
  }

  /* 04 rooms: light and dark */
  var rooms = $('[data-rooms]');
  $$('[data-room]').forEach(function (b) {
    b.addEventListener('click', function () {
      rooms.classList.toggle('dark', b.dataset.room === 'dark');
      $$('[data-room]').forEach(function (o) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
    });
  });

  /* 05 year grid: tap a square */
  var grid = $('[data-grid]'), peek = $('[data-peek]');
  if (grid) {
    var lv = ['#e2dccf', '#cfe3c6', '#a9d19c', '#7fb873', '#558f4d'], seed = 4, today = new Date();
    var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    for (var c = 0; c < 168; c++) {
      seed = (seed * 9301 + 49297) % 233280;
      var el = document.createElement('span');
      var l = Math.min(4, Math.floor(seed / 233280 * 3.4 + (c / 168) * 1.4));
      el.style.setProperty('--i', c); el.style.setProperty('--lv', lv[l]);
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (167 - c));
      el.dataset.day = d.getDate() + ' ' + MON[d.getMonth()];
      el.dataset.min = l ? l * 35 + (seed % 25) : 0;
      grid.appendChild(el);
    }
    grid.addEventListener('click', function (ev) {
      var t = ev.target; if (t.tagName !== 'SPAN') return;
      $$('.sel', grid).forEach(function (s) { s.classList.remove('sel'); });
      t.classList.add('sel');
      var m = +t.dataset.min;
      peek.textContent = t.dataset.day + ' · ' + (m ? (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm focused' : 'a rest day');
    });
  }

  /* panels, theme, fallback, waitlist */
  var panels = $$('.panel');
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('in', e.isIntersecting); });
  }, { rootMargin: '-28% 0px -28% 0px' });
  panels.forEach(function (p) { io.observe(p); });

  function theme() {
    var sc = document.getElementById('scene');
    if (sc && sc.classList.contains('on') && !document.body.classList.contains('no3d')) return;
    var mid = scrollY + innerHeight / 2, k = 0;
    panels.forEach(function (p, i) { if (p.offsetTop <= mid) k = i; });
    var t = k >= 4 ? 'night' : 'day';
    if (document.body.dataset.theme !== t) document.body.dataset.theme = t;
  }
  addEventListener('scroll', theme, { passive: true }); theme();

  var gl = null;
  try { var tc = document.createElement('canvas'); gl = tc.getContext('webgl2') || tc.getContext('webgl'); } catch (err) {}
  if (!gl) document.body.classList.add('no3d');

  $$('[data-waitlist]').forEach(function (form) {
    var msg = $('.wl-msg', form), btn = $('button', form);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (form.action.indexOf('FORM_ID') !== -1) { msg.textContent = "the waitlist isn't connected yet, sorry. check back soon."; return; }
      btn.disabled = true; msg.textContent = 'adding you…';
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error(String(r.status));
          form.classList.add('done'); msg.textContent = "you're on the list! i'll email you when capumi is ready.";
        })
        .catch(function () { btn.disabled = false; msg.textContent = "hmm, that didn't go through. could you try again in a minute?"; });
    });
  });

  /* the flat picture, if the 3d one has not come after 8 seconds of looking at the page: a tab in the background draws nothing */
  var waited = 0, wait = setInterval(function () {
    var sc = document.getElementById('scene');
    if (!sc || sc.classList.contains('on')) { clearInterval(wait); return; }
    if (document.hidden) return;
    waited++;
    if (waited >= 8) { clearInterval(wait); document.body.classList.add('no3d'); }
  }, 1000);
})();
