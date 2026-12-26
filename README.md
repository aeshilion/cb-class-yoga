# Yoga Around the Clock

A free class for the Class Builder: five films by Breathe and Flow (embedded from YouTube), one for each part of the day.

- `data/films.json`: the films, their chapters (start in seconds, effort 0 to 10) and colours.
- `modules/*/quiz.json`: the questions, only about things seen or said in the film.
- `shared/`: look and behaviour of all slides.
- `node tools/build.mjs` writes the slides, the spoken text and `class-builder-mapping.json`.
