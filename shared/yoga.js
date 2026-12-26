'use strict';
// A slide is shown inside the class player (1280 x 720, scaled down) or, through "Open large", in a tab of its own.
const large = window.top === window;
const root = document.documentElement;
root.classList.toggle('slide', !large);
root.classList.toggle('large', large);
root.classList.toggle('phone', !large && Math.min(screen.width, screen.height) < 600);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (selector) => document.querySelector(selector);
const mix = (a, b, t) => a + (b - a) * t;

/** Draws hills with one top per height (0..1 of the land's box) and returns the height of the ridge at x (0..1). */
function drawHills(heights) {
  const n = heights.length;
  const at = (x) => {
    const p = Math.min(Math.max(x * n - 0.5, 0), n - 1), i = Math.min(Math.floor(p), n - 2);
    return mix(heights[i], heights[i + 1], (1 - Math.cos((p - i) * Math.PI)) / 2);
  };
  const points = Array.from({ length: 241 }, (_, i) => `${(i / 240 * 1000).toFixed(1)} ${(100 - at(i / 240) * 100).toFixed(2)}`);
  $('.land path').setAttribute('d', `M0 100L${points.join('L')}L1000 100Z`);
  return at;
}

function placeSun(x, height) {
  const sun = $('.sun');
  sun.style.left = `${x * 100}%`;
  sun.style.bottom = `${height * 100}%`;
}

// ---------- film ----------
function film() {
  const data = JSON.parse($('#film').textContent), { chapters } = data, end = data.minutes * 60;
  const stops = [...document.querySelectorAll('.stops li')];
  const ridge = drawHills(chapters.map((c) => 0.36 + c.effort * 0.05));
  const until = (i) => chapters[i + 1]?.start ?? end;
  let frame = null, heard = false, played = false, silent = false, now = -1, time = 0, waiting = 0, loading = false, goal = null, checking = 0;

  function show(t) {
    time = t;
    const i = Math.max(0, chapters.findLastIndex((c) => t >= c.start));
    const x = (i + Math.min(1, Math.max(0, t - chapters[i].start) / (until(i) - chapters[i].start))) / chapters.length;
    placeSun(Math.min(Math.max(x, 0.05), 0.95), ridge(x));
    if (i === now) return;
    now = i;
    stops.forEach((s, n) => { s.classList.toggle('now', n === i); s.firstElementChild.toggleAttribute('aria-current', n === i); });
    $('.now-name').textContent = chapters[i].name;
    $('.what').textContent = chapters[i].what;
  }

  function note(text, link) {
    const box = $('.note');
    box.textContent = text;
    if (link) box.append(' ', Object.assign(document.createElement('a'), { href: `https://www.youtube.com/watch?v=${data.id}`, target: '_blank', rel: 'noopener', textContent: 'Open it on YouTube' }));
  }

  const send = (message) => frame.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...message }), '*');
  const tell = (func, ...args) => send({ event: 'command', func, args });

  function load(start) {
    heard = played = loading = silent = false;
    goal = null;
    clearInterval(waiting);
    clearTimeout(checking);
    frame?.remove();
    frame = document.createElement('iframe');
    frame.title = `Film: ${data.title}`;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = `https://www.youtube-nocookie.com/embed/${data.id}?enablejsapi=1&playsinline=1&rel=0&autoplay=1&start=${start}`;
    $('.screen').append(frame);
    let ticks = 0;
    waiting = setInterval(() => {
      if (!heard) send({ event: 'listening' });
      ticks++;
      if (heard && !played && !loading && ticks > 14) note('Tap play in the film once.');
      if (!heard && ticks > 32) note("The film isn't answering.", true);
      if (played || ticks > 32) clearInterval(waiting);
    }, 250);
  }

  function play(start) {
    show(start);
    if (!navigator.onLine) {
      $('main').classList.add('on');
      $('.screen').hidden = $('.side').hidden = false;
      $('.cover').hidden = true;
      return note('The film needs the internet. The one-minute version works without it.');
    }
    note('');
    if (frame && heard) {
      goal = start;
      tell('seekTo', start, true);
      tell('playVideo');
      // YouTube sometimes ignores a jump. Then the film is loaded again at the right place.
      clearTimeout(checking);
      checking = setTimeout(() => { if (goal !== null) load(goal); }, 2000);
      return;
    }
    $('main').classList.add('on');
    $('.screen').hidden = $('.side').hidden = false;
    $('.cover').hidden = true;
    load(start);
  }

  addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || typeof e.data !== 'string') return;
    let message;
    try { message = JSON.parse(e.data); } catch { return; }
    if (!heard) { heard = true; tell('addEventListener', 'onError'); }
    if (message.event === 'onError') return note("This film isn't available here right now.", true);
    const { currentTime, playerState, muted } = message.info ?? {};
    if (playerState != null) loading = playerState === 3;
    const quiet = muted ?? silent;
    const first = playerState === 1 && !played;
    if (first) played = true;
    // Inside the player the browser starts a film without sound until it is tapped.
    if (first || (played && quiet !== silent)) note(quiet ? 'Sound is off. Tap the speaker in the film.' : '');
    silent = quiet;
    if (currentTime == null || (!played && !currentTime)) return;
    if (goal !== null && Math.abs(currentTime - goal) > 8) return;
    goal = null;
    show(currentTime);
  });
  addEventListener('online', () => { if (!frame) note('Back online. Tap a hill.'); });

  stops.forEach((s, i) => s.firstElementChild.addEventListener('click', () => play(chapters[i].start)));
  $('.play').addEventListener('click', () => play(time));
  document.querySelectorAll('a.open').forEach((a) => a.addEventListener('click', () => {
    a.href = `${location.pathname}#${Math.floor(time)}`;
    if (frame && heard) tell('pauseVideo');
  }));
  show(large ? Math.min(Number(location.hash.slice(1)) || chapters[0].start, end) : chapters[0].start);
}

// ---------- one minute: six hills, four seconds up, six seconds down ----------
function minute() {
  const data = JSON.parse($('#film').textContent), LOW = 0.52, HIGH = 0.92, UP = 0.4;
  const wave = (x) => {
    const p = (x * 6) % 1, t = p < UP ? p / UP : 1 - (p - UP) / (1 - UP);
    return mix(LOW, HIGH, x >= 1 ? 0 : (1 - Math.cos(t * Math.PI)) / 2);
  };
  const points = Array.from({ length: 361 }, (_, i) => `${(i / 360 * 1000).toFixed(1)} ${(100 - wave(i / 360) * 100).toFixed(2)}`);
  $('.land path').setAttribute('d', `M0 100L${points.join('L')}L1000 100Z`);
  const button = $('.go'), ask = $('.ask'), word = $('.word');
  let began = 0, raf = 0, said = '';

  function say(text) { if (text !== said) word.textContent = said = text; }
  function stop(done) {
    cancelAnimationFrame(raf);
    began = 0;
    $('main').classList.remove('playing');
    ask.hidden = !!done;
    word.hidden = !done;
    if (done) say('That counts.');
    button.textContent = done ? 'Again' : 'Start';
    if (!done) placeSun(0.05, wave(0.05));
  }
  function tick(t) {
    if (!began) return;
    const x = (t - began) / 60000;
    if (x >= 1) return stop(true);
    // With reduced motion the sun moves once per breath, the words carry the rhythm.
    const shown = calm ? (Math.floor(x * 6) + UP) / 6 : x;
    placeSun(Math.min(Math.max(shown, 0.05), 0.95), wave(shown));
    say((x * 6) % 1 < UP ? data.minute.up : data.minute.down);
    raf = requestAnimationFrame(tick);
  }
  $('main').addEventListener('click', () => {
    if (began) return stop(false);
    began = performance.now();
    said = '';
    $('main').classList.add('playing');
    ask.hidden = true;
    word.hidden = false;
    button.textContent = 'Stop';
    raf = requestAnimationFrame(tick);
  });
  stop(false);
}

// ---------- the opening: the sun travels to the time of this device ----------
function start() {
  const films = JSON.parse($('#films').textContent), slots = [...document.querySelectorAll('.slot')];
  const spots = films.map((f) => f.spot), path = $('.bow path'), length = path.getTotalLength();
  // Where on the bow each moment of the day sits.
  const places = spots.map(([x]) => { let lo = 0, hi = length; while (hi - lo > 0.5) { const m = (lo + hi) / 2; if (path.getPointAtLength(m).x < x) lo = m; else hi = m; } return lo; });
  slots.forEach((s, i) => { const { x, y } = path.getPointAtLength(places[i]); s.style.left = `${x}px`; s.style.top = `${y}px`; });
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], t))).join()})`;
  const clock = () => { const d = new Date(); return { hour: d.getHours(), text: `It's ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}.` }; };
  const slotOf = (h) => (h >= 5 && h < 10 ? 0 : h >= 10 && h < 14 ? 1 : h >= 14 && h < 18 ? 2 : h >= 18 && h < 21 ? 3 : 4);
  const mine = slotOf(clock().hour);
  let position = 0, raf = 0;

  function draw(p) {
    position = p;
    const i = Math.min(Math.floor(p), films.length - 2), t = p - i, a = films[i].colors, b = films[i + 1].colors;
    const point = path.getPointAtLength(mix(places[i], places[i + 1], t));
    placeSun(point.x / 1280, 1 - point.y / 720);
    for (const name of ['sky', 'land', 'sun', 'ink']) root.style.setProperty(`--${name}`, blend(a[name], b[name], t));
  }
  function travel(to, ms) {
    cancelAnimationFrame(raf);
    const from = position, t0 = performance.now();
    if (calm || !ms || from === to) return draw(to);
    raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      draw(mix(from, to, k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
      if (k < 1) raf = requestAnimationFrame(step);
    });
  }
  function choose(i, ms) {
    const f = films[i];
    slots.forEach((s, n) => s.setAttribute('aria-pressed', n === i));
    $('.clock').textContent = i === mine ? `${clock().text} Time to:` : `${f.slot}. Time to:`;
    $('.says h1').textContent = f.name;
    $('.sub').textContent = `${f.minutes} min. ${f.line}`;
    $('.go').href = f.href;
    travel(i, ms);
  }
  slots.forEach((s, i) => s.addEventListener('click', () => choose(i, 700)));
  setInterval(() => { if (slots[mine].getAttribute('aria-pressed') === 'true') $('.clock').textContent = `${clock().text} Time to:`; }, 10000);
  draw(0);
  choose(mine, 900 + mine * 450);
}
