# Yoga Around the Clock

A free class for the Class Builder: five moves of one minute, one for each part of the day. The hills, the sun and the start page are drawn by code. The woman in the five films does not exist: the films are made with AI, and every slide says so.

- `data/moves.json`: the moves, their words and colours.
- `modules/*/quiz.json`: the questions, only about things shown or said on the slide.
- `shared/yoga.js`: the sun and the hills; the film is the clock.
- `shared/*.mp4`: one breath per move, cut as a loop (Afternoon: two breaths, one for each foot).
- `node tools/build.mjs` writes the slides, the spoken text and `class-builder-mapping.json`.
