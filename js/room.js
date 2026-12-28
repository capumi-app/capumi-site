/* The drawn room: scrolling moves a camera over two finished pictures (day and night), and some things in it can be clicked. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var room = $('room'), sheet = $('sheet'), lamp = $('lamp'), stray = $('stray'), body = document.body;
  var screens = [].slice.call(document.querySelectorAll('.lap img'));
  var stops = [].slice.call(document.querySelectorAll('[data-stop]'));
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* For each stop: the middle of the view (x, y), how much of the room is seen across, and how much it is night.
     The last one is the look back at the whole room before the rest of the page. */
  var WIDE = [[1200, 750, 2400, 0], [1440, 905, 960, 0], [1230, 900, 1080, 0], [1930, 360, 1050, 0.1], [1200, 480, 1500, 1], [1200, 750, 2400, 1]];
  var TALL = [[1310, 250, 760, 0], [1310, 1150, 680, 0], [1310, 1150, 680, 0], [2080, 800, 600, 0.1], [1320, 1020, 760, 1], [1500, 1080, 900, 1]];
  var now = null, flipped = false, flippedAt = 0, centres = [], last = '', W = 1, H = 1, dark = null, shown = -1, nightOn = 0, running = false;
  var still = /[?&]still/.test(location.search); /* for taking pictures: no easing */

  function measure() {
    W = document.documentElement.clientWidth; H = innerHeight;
    centres = stops.map(function (s) { return s.offsetTop + s.offsetHeight / 2; });
    centres.push(sheet.offsetTop - H * 0.5);
    last = '';
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function where() {
    var m = scrollY + H / 2, i = 0;
    while (i < centres.length - 1 && m > centres[i + 1]) i += 1;
    var j = Math.min(i + 1, centres.length - 1), t = i === j ? 0 : (m - centres[i]) / (centres[j] - centres[i]);
    t = Math.max(0, Math.min(1, (t - 0.15) / 0.7));
    t = calm.matches ? Math.round(t) : t * t * (3 - 2 * t);
    var K = W < H ? TALL : WIDE, a = K[i], b = K[j];
    return { at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), t)), lerp(a[3], b[3], t)], stop: t > 0.5 ? j : i };
  }
  function frame() {
    var to = where(), goal = to.at;
    if (flipped && to.stop !== flippedAt) flipped = false; /* scrolling on puts the day back in order */
    if (flipped) goal[3] = goal[3] > 0.5 ? 0 : 1;
    var jump = !now || still || calm.matches, moving = false;
    now = jump ? goal : now.map(function (v, i) {
      var next = v + (goal[i] - v) * 0.14, near = i === 3 ? 0.002 : 0.2;
      if (Math.abs(goal[i] - next) < near) return goal[i];
      moving = true; return next;
    });
    var tall = W < H, k = Math.max(W / now[2], H / (tall ? 2000 : 1500));
    var x = Math.min(tall ? -930 * k : 0, Math.max(W - 2400 * k, W / 2 - now[0] * k));
    var y = Math.min(tall ? 555 * k : 0, Math.max(H - (tall ? 1900 : 1500) * k, H / 2 - now[1] * k));
    var key = [x.toFixed(1), y.toFixed(1), k.toFixed(4)].join();
    if (key !== last) { last = key; room.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')'; }
    if (nightOn !== now[3] || jump) { nightOn = now[3]; room.style.setProperty('--n', nightOn.toFixed(3)); }
    var isNight = nightOn > 0.5, under = sheet.getBoundingClientRect().top < 40;
    if (dark !== (isNight && !under)) { dark = isNight && !under; body.classList.toggle('dark', dark); }
    body.classList.toggle('below', sheet.getBoundingClientRect().top < 30);
    room.classList.toggle('at-night', isNight); stray.disabled = !isNight;
    lamp.setAttribute('aria-pressed', String(goal[3] > 0.5));
    var pick = to.stop === 2 ? 1 : isNight ? 2 : 0;
    if (pick !== shown) { shown = pick; screens.forEach(function (im, i) { im.classList.toggle('on', i === pick); }); }
    if (moving) requestAnimationFrame(frame); else running = false; /* nothing runs while nothing moves */
  }
  function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }

  function say(thing, words) {
    var old = room.querySelector('.says'); if (old) old.remove();
    var s = document.createElement('span'); s.className = 'says'; s.textContent = words;
    var inside = thing.offsetParent === room ? { offsetLeft: 0, offsetTop: 0 } : thing.offsetParent;
    s.style.left = (inside.offsetLeft + thing.offsetLeft + thing.offsetWidth / 2) + 'px'; s.style.top = (inside.offsetTop + thing.offsetTop + (thing.dataset.poke === 'mochi' ? 40 : -8)) + 'px';
    room.appendChild(s); setTimeout(function () { s.remove(); }, 1600);
  }
  var WORDS = { cat: ['Purr', 'Mrrp', 'Back to work, you'], mochi: ['Boing', 'Hey!', 'Squish'], mug: ['Still warm'] }, turn = {};
  [].slice.call(document.querySelectorAll('[data-poke]')).forEach(function (thing) {
    thing.addEventListener('click', function () {
      var kind = thing.dataset.poke, n = turn[kind] || 0; turn[kind] = n + 1;
      thing.classList.remove('on'); void thing.offsetWidth; thing.classList.add('on');
      say(thing, WORDS[kind][n % WORDS[kind].length]);
      clearTimeout(thing.timer); thing.timer = setTimeout(function () { thing.classList.remove('on'); }, kind === 'mochi' ? 650 : 1800);
    });
  });
  /* The surprise: a second cat, only at night. */
  stray.addEventListener('click', function () {
    stray.classList.add('on'); say(stray, turn.stray ? 'Still here' : 'You found Mocha!'); turn.stray = 1;
    clearTimeout(stray.timer); stray.timer = setTimeout(function () { stray.classList.remove('on'); }, 4000);
  });
  lamp.addEventListener('click', function () { flipped = !flipped; flippedAt = where().stop; wake(); });

  measure(); frame();
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', function () { measure(); wake(); });
  addEventListener('load', function () { measure(); wake(); });
  new ResizeObserver(function () { measure(); wake(); }).observe(document.querySelector('main'));
})();
