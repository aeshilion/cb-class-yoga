// Writes the slides and the mapping from data/films.json: node tools/build.mjs [--final]
// --final refuses sample data.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const films = JSON.parse(readFileSync(join(repo, 'data/films.json'), 'utf8'));
if (process.argv.includes('--final')) {
  const open = films.filter((f) => f.sample || !existsSync(join(repo, 'modules', f.folder, 'quiz.json')));
  if (open.length) { console.error(`sample chapters or no quiz: ${open.map((f) => f.folder).join(', ')}`); process.exit(1); }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const vars = (c) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';');
const write = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text); };
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const watch = (f) => `https://www.youtube.com/watch?v=${f.id}`;

const page = ({ title, colors, night, body, init }) => `<!doctype html>
<html lang="en" class="slide${night ? ' night' : ''}" style="${vars(colors)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<link rel="stylesheet" href="../../../shared/yoga.css">
<script src="../../../shared/yoga.js"></script>
</head>
<body>
${body}
<script>${init}();</script>
</body>
</html>
`;
const land = '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100V60H1000V100Z"/></svg>';

const filmSlide = (f) => page({ title: `${f.slot} · ${f.name}`, colors: f.colors, night: f.slot === 'Night', init: 'film', body: `<main class="film-page">
<script type="application/json" id="film">${json({ id: f.id, title: f.title, minutes: f.minutes, chapters: f.chapters })}</script>
${f.sample ? '<div class="sample">SAMPLE MAP</div>\n' : ''}<div class="cover">
<h1>${esc(f.name)}</h1>
<p>${f.minutes} min. <span>${esc(f.line)}</span></p>
<div class="row"><button class="go play" type="button">Play</button><a class="go quiet open" target="_blank" rel="noopener" href="film.html">Open <em>large </em>↗</a></div>
</div>
<div class="screen" hidden></div>
<div class="side" hidden>
<div><p class="now-name"></p><p class="what"></p><p class="note" role="status"></p></div>
<p class="care">Move within what feels fine for you. If something hurts, stop.</p>
<p class="credit">Film: <a href="${watch(f)}" target="_blank" rel="noopener">${esc(f.title)}</a> by Breathe and Flow, on YouTube.</p>
<a class="go open" target="_blank" rel="noopener" href="film.html">Large ↗</a>
</div>
<div class="land"><div class="sun"></div>${land}<ol class="stops">
${f.chapters.map((c) => `<li style="--hill:${44 + c.effort * 4}vw"><button type="button" aria-label="${esc(c.name)}, ${clock(c.start)}">${esc(c.label)}<time>${clock(c.start)}</time></button></li>`).join('\n')}
</ol></div>
</main>` });

const minuteSlide = (f) => page({ title: `${f.slot} · The 60-second version`, colors: f.colors, night: f.slot === 'Night', init: 'minute', body: `<main class="minute-page">
<script type="application/json" id="film">${json({ minute: f.minute })}</script>
<div class="words"><div class="ask"><h1>The 60-second version</h1><p>${esc(f.minute.text)}</p></div><p class="word" aria-live="polite" hidden></p></div>
<div class="land"><div class="sun"></div>${land}</div>
<button class="go" type="button">Start</button>
</main>` });

const spots = [[130, 330], [385, 140], [640, 105], [895, 160], [1150, 340]];
const startSlide = () => page({ title: 'Yoga Around the Clock', colors: films[0].colors, init: 'start', body: `<main class="start-page">
<script type="application/json" id="films">${json(films.map((f, i) => ({ slot: f.slot, name: f.name, minutes: f.minutes, line: f.line, colors: f.colors, spot: spots[i], href: `../../${f.folder}/slides/film.html` })))}</script>
<svg class="bow" viewBox="0 0 1280 720" aria-hidden="true"><path d="M-40 560C60 380 240 105 640 105S1220 390 1320 570"/></svg>
<div class="sun"></div>
<div class="ground"><div class="says"><p class="clock">Time to:</p><h1>${esc(films[0].name)}</h1><p class="sub">${films[0].minutes} min. ${esc(films[0].line)}</p></div>
<a class="go" target="_blank" rel="noopener" href="../../${films[0].folder}/slides/film.html">Open ↗</a></div>
${films.map((f, i) => `<button class="slot" type="button" aria-pressed="false" style="left:${spots[i][0]}px;top:${spots[i][1]}px"><i></i><b>${esc(f.slot)}</b></button>`).join('\n')}
</main>` });

write('modules/01-start/slides/start.html', startSlide());
write('modules/01-start/slides/start.md', `# What time is it?

The sun shows where you are in the day. Tap another moment to see its film.

Five films, one day. Pick one. Nobody does all five.
`);
for (const f of films) {
  const dir = `modules/${f.folder}/slides`;
  write(`${dir}/minute.html`, minuteSlide(f));
  write(`${dir}/minute.md`, `# The 60-second version\n\n${f.minute.text}\n`);
  write(`${dir}/film.html`, filmSlide(f));
  write(`${dir}/film.md`, `# ${f.name}\n\nThe higher the hill, the harder it gets. Tap a hill and the film jumps there.\n\nMove within what feels fine for you. If something hurts, stop.\n`);
}

const quiz = (f) => (existsSync(join(repo, 'modules', f.folder, 'quiz.json')) ? { quiz: `modules/${f.folder}/quiz.json` } : {});
write('class-builder-mapping.json', JSON.stringify({
  schema: 'class-builder-mapping/1', type: 'sports', slug: 'yoga-around-the-clock',
  course: { title: 'Yoga Around the Clock', description: 'course.md', level: 'Beginner', language: 'en', free: true, lastUpdated: '2026-12-26', passingScorePercent: 60, image: 'assets/cover.png', setupRequirements: [] },
  modules: [
    { number: 1, id: '01-start', title: 'What time is it?', slides: ['modules/01-start/slides/start.html'], narration: ['modules/01-start/slides/start.md'] },
    ...films.map((f, i) => ({ number: i + 2, id: f.folder, title: `${f.slot}: ${f.name}`,
      slides: [`modules/${f.folder}/slides/minute.html`, { file: `modules/${f.folder}/slides/film.html`, sources: [{ title: `Film by Breathe and Flow on YouTube: ${f.title}`, url: watch(f) }] }],
      narration: [`modules/${f.folder}/slides/minute.md`, `modules/${f.folder}/slides/film.md`], ...quiz(f) }))
  ] }, null, 2) + '\n');
console.log(`${films.length} films, ${films.filter((f) => f.sample).length} with sample chapters`);
