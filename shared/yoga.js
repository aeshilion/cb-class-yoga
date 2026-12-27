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

function placeSun(x, height) {
  const sun = $('.sun');
  sun.style.left = `${x * 100}%`;
  sun.style.bottom = `${height * 100}%`;
}

// ---------- the figure: joints from two poses, limbs that keep their length ----------
const NS = 'http://www.w3.org/2000/svg';
const UPPER = 118, LOWER = 116, ARM = 90;
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
/** The joint between a and b for two bones; side says to which side it bends. */
function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5) || 1;
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side, len = Math.hypot(dx, dy) || 1;
  return [a[0] + dx / len * along - dy / len * off, a[1] + dy / len * along + dx / len * off];
}
/** A limb that gets thinner: two circles and the skin between them. */
function limb(a, b, ra, rb) {
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(an), s = Math.sin(an), p = (o, r, k) => `${(o[0] + c * r * k).toFixed(1)} ${(o[1] + s * r * k).toFixed(1)}`;
  return `M${p(a, ra, 1)}A${ra} ${ra} 0 0 1 ${p(a, ra, -1)}L${p(b, rb, -1)}A${rb} ${rb} 0 0 1 ${p(b, rb, 1)}Z`;
}
/** Hands swing around the shoulder, they do not slide through the body. */
function swing(from, a, b, t) {
  const pa = Math.atan2(a[1] - from[1], a[0] - from[0]), ra = Math.hypot(a[0] - from[0], a[1] - from[1]), rb = Math.hypot(b[0] - from[0], b[1] - from[1]);
  let pb = Math.atan2(b[1] - from[1], b[0] - from[0]);
  const out = a[0] < from[0] ? 1 : -1; // the left hand rises on the left, the right hand on the right
  if ((pb - pa) * out < 0 && Math.abs(b[1] - a[1]) > 150) pb += 2 * Math.PI * out;
  const p = mix(pa, pb, t), r = mix(ra, rb, t);
  return [from[0] + Math.cos(p) * r, from[1] + Math.sin(p) * r];
}
const front = (hip, neck) => ({ hips: [[hip[0] - 22, hip[1]], [hip[0] + 22, hip[1]]], shoulders: [[neck[0] - 42, neck[1] + 4], [neck[0] + 42, neck[1] + 4]] });
const MOVES = {
  // sitting, arms float up
  Dawn: { low: { hip: [960, 606], neck: [960, 452], head: [960, 384], hands: [[866, 622], [1054, 622]] }, high: { hip: [960, 606], neck: [960, 448], head: [960, 380], hands: [[862, 284], [1058, 284]] },
    knees: [[848, 640], [1072, 640]], feet: [[1006, 668], [914, 668]], view: 'front', elbows: [1, -1] },
  // side view, down as if there were a chair
  Midday: { low: { hip: [1050, 548], neck: [985, 414], head: [962, 350], hands: [[842, 494], [842, 494]], feet: [[985, 676], [985, 676]] }, high: { hip: [992, 446], neck: [988, 294], head: [984, 226], hands: [[968, 118], [968, 118]], feet: [[985, 676], [985, 676]] },
    view: 'side', elbows: [-1, -1], legs: [1, 1] },
  // onto one foot, then the other
  Afternoon: { low: { hip: [960, 446], neck: [960, 292], head: [960, 224], hands: [[892, 456], [1028, 456]], feet: [[930, 676], [990, 676]] }, high: { hip: [936, 446], neck: [930, 292], head: [928, 224], hands: [[718, 262], [1140, 262]], feet: [[930, 676], [1012, 596]] },
    view: 'front', elbows: [1, -1], legs: [1, -1], swap: true },
  // hands and knees, the back sinks and rounds
  Evening: { low: { hip: [1074, 552], neck: [900, 516], head: [838, 566], hands: [[896, 676], [896, 676]], arc: -74, look: -95 }, high: { hip: [1074, 552], neck: [900, 506], head: [848, 446], hands: [[896, 676], [896, 676]], arc: 40, look: 12 },
    knees: [[1078, 662], [1078, 662]], feet: [[1188, 668], [1188, 668]], view: 'side', elbows: [1, 1], planted: true },
  // on the back, the knees come closer
  Night: { low: { hip: [1040, 640], neck: [884, 640], head: [806, 626], hands: [[994, 556], [994, 556]], feet: [[1092, 566], [1092, 566]] }, high: { hip: [1040, 640], neck: [884, 640], head: [806, 626], hands: [[1010, 610], [1010, 610]], feet: [[1164, 670], [1164, 670]] },
    view: 'side', mirror: true, elbows: [-1, -1], legs: [-1, -1] },
};
function figure(slot) {
  const move = MOVES[slot], svg = $('.figure'), side = move.view === 'side';
  const part = (kind) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', kind); svg.append(p); return p; };
  const mat = part('mat'), legs = part('leg'), feet = part('skin'), neck = part('skin'), body = part('top trunk'), face = part('skin'), hair = part('hair'), arm = part('skin'), sleeve = part('top');
  mat.setAttribute('d', 'M710 690H1210');
  // Around the middle of the head; from the side it looks to the left.
  const bun = (x, y) => `M${x - 19} ${y}a19 19 0 1 1 38 0a19 19 0 1 1-38 0`;
  face.setAttribute('d', 'M-33 0a33 35 0 1 1 66 0a33 35 0 1 1-66 0' + (side ? 'M-31 -8L-41 6L-30 10Z' : ''));
  hair.setAttribute('d', side ? `M-25 -25A37 40 0 0 1 37 0Q36 24 16 32Q4 14 10 -4Q-8 -8 -25 -25Z${bun(34, -32)}` : `M-37 8A37 42 0 0 1 37 8Q28 -18 0 -20Q-28 -18 -37 8Z${bun(0, -47)}`);
  return (t, breath) => {
    const { low, high } = move, hip = between(low.hip, high.hip, t), top = between(low.neck, high.neck, t), head = between(low.head, high.head, t);
    const { hips, shoulders } = side ? { hips: [hip, hip], shoulders: [top, top] } : front(hip, top);
    const at = (pose, i) => (side ? pose.neck : front(pose.hip, pose.neck).shoulders[i]);
    const moved = (pose, i) => pose.hands[i].map((v, k) => v + shoulders[i][k] - at(pose, i)[k]);
    const hands = move.planted ? low.hands : [0, 1].map((i) => swing(shoulders[i], moved(low, i), moved(high, i), t));
    const elbows = [0, 1].map((i) => joint(shoulders[i], hands[i], ARM, ARM, move.elbows[i]));
    const soles = move.feet ?? [0, 1].map((i) => between(low.feet[i], high.feet[i], t));
    const knees = move.knees ?? [0, 1].map((i) => joint(hips[i], soles[i], UPPER, LOWER, move.legs[i]));
    const leg = (i) => limb(hips[i], knees[i], 31, 23) + limb(knees[i], soles[i], 23, 14);
    const lower = (i) => limb(elbows[i], hands[i], 13, 10) + `M${hands[i][0] - 13} ${hands[i][1]}a13 13 0 1 1 26 0a13 13 0 1 1-26 0`;
    const upper = (i) => limb(shoulders[i], elbows[i], 19, 15);
    const toe = (i) => { const [x, y] = soles[i]; const to = side ? (move.knees ? [x + 26, y + 4] : [x - 34, y + 4]) : [x + (i ? 1 : -1) * (move.knees ? -14 : 12), y + 5]; return limb([x, y], to, 14, 10); };
    svg.classList.toggle('swap', !!move.swap && breath % 2 === 1);
    legs.setAttribute('d', leg(1) + (side ? '' : leg(0)));
    feet.setAttribute('d', toe(1) + (side ? '' : toe(0)));
    neck.setAttribute('d', limb(top, head, 15, 15));
    if (side) {
      const arc = mix(low.arc ?? 0, high.arc ?? 0, t), mid = between(top, hip, 0.5);
      body.setAttribute('d', `M${top}Q${mid[0]} ${mid[1] + arc} ${hip}`);
      body.setAttribute('class', 'top spine');
    } else body.setAttribute('d', `M${shoulders[0]}L${shoulders[1]}L${hips[1]}L${hips[0]}Z`);
    const lean = Math.atan2(head[1] - top[1], head[0] - top[0]) * 180 / Math.PI + 90;
    const turn = low.look === undefined ? lean : mix(low.look, high.look, t);
    for (const p of [face, hair]) p.setAttribute('transform', `translate(${head[0].toFixed(1)} ${head[1].toFixed(1)}) rotate(${side ? turn.toFixed(1) : 0}) scale(${move.mirror ? -1 : 1} 1)`);
    arm.setAttribute('d', lower(1) + (side ? '' : lower(0)));
    sleeve.setAttribute('d', upper(1) + (side ? '' : upper(0)));
  };
}

// ---------- one minute: six hills, four seconds up, six seconds down ----------
function minute() {
  const film = $('.woman'), data = JSON.parse($('#move').textContent), LOW = film ? 0.16 : 0.52, HIGH = film ? 0.72 : 0.92, UP = 0.4, EDGE = 0.08; // a flat edge, so the whole sun is in the picture
  const wave = (x) => {
    const p = (x * 6) % 1, t = p < UP ? p / UP : 1 - (p - UP) / (1 - UP);
    return mix(LOW, HIGH, x >= 1 ? 0 : (1 - Math.cos(t * Math.PI)) / 2);
  };
  const points = Array.from({ length: 361 }, (_, i) => {
    const x = i / 360, foot = film ? Math.min(1, x / EDGE, (1 - x) / EDGE) : 1; // on a wall the hills run out at both ends
    return `${(x * 1000).toFixed(1)} ${(100 - wave(Math.min(Math.max((x - EDGE) / (1 - 2 * EDGE), 0), 1)) * foot * (2 - foot) * 100).toFixed(2)}`;
  });
  $('.land path').setAttribute('d', `M0 100L${points.join('L')}L1000 100Z`);
  const button = $('.go'), pose = film ? () => {} : figure(data.slot), ask = $('.ask'), word = $('.word');
  let began = 0, raf = 0, said = '', rounds = 0, last = 0;

  function say(text) { if (text !== said) word.textContent = said = text; }
  function stop(done) {
    cancelAnimationFrame(raf);
    began = 0;
    if (film) { film.pause(); film.currentTime = 0; }
    $('main').classList.remove('playing');
    ask.hidden = !!done;
    word.hidden = true;
    button.textContent = done ? 'Again' : 'Start';
    if (!done) { placeSun(EDGE, wave(0)); pose(calm ? 1 : 0, 0); }
  }
  function tick(t) {
    if (!began) return;
    let x = (t - began) / 60000;
    if (film && !calm) { // the film is the clock: words, sun and woman cannot drift apart
      if (film.currentTime < last - 1) rounds++;
      last = film.currentTime;
      x = (rounds * film.duration + last) / 60 || 0;
    }
    if (x >= 1) return stop(true);
    // With reduced motion there are two pictures per breath, one for each word.
    const breath = Math.floor(x * 6), inhale = (x * 6) % 1 < UP, shown = calm ? (breath + (inhale ? UP : 1)) / 6 : x;
    placeSun(mix(EDGE, 1 - EDGE, shown), wave(shown));
    pose((wave(shown) - LOW) / (HIGH - LOW), breath);
    if (film && calm) { const still = (breath * 10 + (inhale ? UP * 10 : 0)) % film.duration; if (Math.abs(film.currentTime - still) > 0.1 && !film.seeking) film.currentTime = still; }
    say(inhale ? data.minute.up : data.minute.down);
    raf = requestAnimationFrame(tick);
  }
  $('main').addEventListener('click', () => {
    if (began) return stop(false);
    began = performance.now();
    rounds = last = 0;
    if (film && !calm) film.play();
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
  const moves = JSON.parse($('#moves').textContent), slots = [...document.querySelectorAll('.slot')];
  const spots = moves.map((f) => f.spot), path = $('.bow path'), length = path.getTotalLength();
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
    const i = Math.min(Math.floor(p), moves.length - 2), t = p - i, a = moves[i].colors, b = moves[i + 1].colors;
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
    const f = moves[i];
    slots.forEach((s, n) => s.setAttribute('aria-pressed', n === i));
    $('.clock').textContent = i === mine ? `${clock().text} Time to:` : `${f.slot}. Time to:`;
    $('.says h1').textContent = f.name;
    $('.sub').textContent = f.line;
    $('.go').href = f.href;
    travel(i, ms);
  }
  slots.forEach((s, i) => s.addEventListener('click', () => choose(i, 700)));
  setInterval(() => { if (slots[mine].getAttribute('aria-pressed') === 'true') $('.clock').textContent = `${clock().text} Time to:`; }, 10000);
  draw(0);
  choose(mine, 900 + mine * 450);
}
