# Yoga Around the Clock

A free class for the Class Builder: five moves of one minute, one for each part of the day. Everything in it is drawn by code, nothing comes from elsewhere.

- `data/moves.json`: the moves, their words and colours.
- `modules/*/quiz.json`: the questions, only about things shown or said on the slide.
- `shared/yoga.js`: the sun, the hills and the figure (`MOVES`: two poses per move).
- `node tools/build.mjs` writes the slides, the spoken text and `class-builder-mapping.json`.
