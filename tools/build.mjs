// Writes the slides and the mapping from data/moves.json: node tools/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const moves = JSON.parse(readFileSync(join(repo, 'data/moves.json'), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const vars = (c) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';');
const write = (path, text) => { mkdirSync(dirname(join(repo, path)), { recursive: true }); writeFileSync(join(repo, path), text); };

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

const minuteSlide = (f) => page({ title: `${f.slot} · ${f.name}`, colors: f.colors, night: f.slot === 'Night', init: 'minute', body: `<main class="minute-page${f.film ? ' filmed' : ''}${f.wide ? ' wide' : ''}${f.dim ? ' dim' : ''}">
<script type="application/json" id="move">${json({ slot: f.slot, minute: { up: f.up, down: f.down } })}</script>
<div class="words"><div class="ask"><h1>${esc(f.name)}</h1><p>${esc(f.text)}</p></div><p class="word" aria-live="polite" hidden></p></div>
<div class="land"><div class="sun"></div>${land}</div>
${f.film ? `<video class="woman" src="../../../shared/${f.film}" muted playsinline loop preload="auto" aria-hidden="true"></video>
<p class="made">Made with AI</p>` : '<svg class="figure" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax meet" aria-hidden="true"></svg>'}
<button class="go" type="button">Start</button>
</main>` });

const spots = [[130, 330], [385, 140], [640, 105], [895, 160], [1150, 340]];
const startSlide = () => page({ title: 'Yoga Around the Clock', colors: moves[0].colors, init: 'start', body: `<main class="start-page">
<script type="application/json" id="moves">${json(moves.map((f, i) => ({ slot: f.slot, name: f.name, line: f.line, colors: f.colors, spot: spots[i], href: `../../${f.folder}/slides/minute.html` })))}</script>
<svg class="bow" viewBox="0 0 1280 720" aria-hidden="true"><path d="M-40 560C60 380 240 105 640 105S1220 390 1320 570"/></svg>
<div class="sun"></div>
<div class="ground"><div class="says"><p class="clock">Time to:</p><h1>${esc(moves[0].name)}</h1><p class="sub">${esc(moves[0].line)}</p></div>
<a class="go" target="_blank" rel="noopener" href="../../${moves[0].folder}/slides/minute.html">Open ↗</a></div>
${moves.map((f, i) => `<button class="slot" type="button" aria-pressed="false" style="left:${spots[i][0]}px;top:${spots[i][1]}px"><i></i><b>${esc(f.slot)}</b></button>`).join('\n')}
</main>` });

write('modules/01-start/slides/start.html', startSlide());
write('modules/01-start/slides/start.md', `# What time is it?

The sun shows where you are in the day. Tap another moment to see its move.

Five moves, one minute each. Move within what feels fine for you. If something hurts, stop.
`);
for (const f of moves) {
  const dir = `modules/${f.folder}/slides`;
  write(`${dir}/minute.html`, minuteSlide(f));
  write(`${dir}/minute.md`, `# ${f.name}\n\n${f.text}\n\n${f.how}\n\nTap Start. The minute has six slow breaths. Move within what feels fine for you. If something hurts, stop.\n`);
}

write('class-builder-mapping.json', JSON.stringify({
  schema: 'class-builder-mapping/1', type: 'sports', slug: 'yoga-around-the-clock',
  course: { title: 'Yoga Around the Clock', description: 'course.md', level: 'Mixed', language: 'en', free: true, lastUpdated: '2026-12-27', passingScorePercent: 60, image: 'assets/cover.png', setupRequirements: [] },
  modules: [
    { number: 1, id: '01-start', title: 'What time is it?', slides: ['modules/01-start/slides/start.html'], narration: ['modules/01-start/slides/start.md'] },
    ...moves.map((f, i) => ({ number: i + 2, id: f.folder, title: `${f.slot}: ${f.name}`,
      slides: [`modules/${f.folder}/slides/minute.html`], narration: [`modules/${f.folder}/slides/minute.md`], quiz: `modules/${f.folder}/quiz.json` }))
  ] }, null, 2) + '\n');
console.log(`${moves.length} moves`);
