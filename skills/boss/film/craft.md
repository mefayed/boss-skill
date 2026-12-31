<!-- Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt. -->

# The craft look: a film built by hand on a table

`node "KIT/film.mjs" new DIR --timing DIR/timing.json --look craft` makes `scene.js` with six empty choices. Its tools: top of `craft.js`. `stills` or `render` ends with 3 → make the solid version.

**1. The material comes from the subject.** What is the thing itself made of, or how does it move? A bookshop, a letter, a map: paper. A bakery is soft and warm: felt. A toy shop: painted wood. A potter, a sweet shop: clay.

**2. Everything obeys it.** Rain, light, words, faces, flowers: cut, sewn, turned or pressed from it. The scene changes in the material's own way: a page falls over (`fold`), a cloth is pulled off (`pull`), blocks turn round. Never a fade.

**3. Story.**
- The colour turns with it: cold and few colours at first, warm and full after the change. Move `light`, `sky` and `warm` together.
- Scale grows to one surprise: small thing, close, then the whole world of the film stands up at once.
- The mending or change is seen step by step: stitch by stitch (`sew(...).set(k)`), each on a beat.
- Someone feels it: a face on the hero (`show`), and it acts before it is happy: looks, shrinks, jumps. Squash before a jump.
- The shop's name is large, made of the material, and stands up letter by letter (`letters(...).list`, `spring`).

**4. Building.** Units: a figure is about 1 tall.
- Each colour is its own piece, glued on the one below (`on`, or `at` with a small z). Their small shadows make it real. `print` is only for fine lines.
- 3 to 5 layers from front to back, 0.4 to 0.6 apart, that slide a little against each other.
- Figures: big head, few parts, each limb its own piece that turns at its joint: draw it with the joint at 0,0. A round head gets `ball` in its face.
- Nothing perfect: turn and shift repeated pieces by a hair.
- Glue on a page or cloth before you bend it: it bends along. Flaps of a pop-up lie down before a page falls on them.
- Words: `make.sign` on threads, in planned empty space, `size` .22 or more in a view 4 high, up as long as `make.lines` says. A line under 4% of the short side is refused: `film.mjs sizes DIR` tells before the drawing. Another alphabet: name its font first.
- An animal: `make.animal`, read `animal.md`. It is as small as a real one: scale its `group` to fit.

**5. Light and camera.** One warm lamp from the upper left, `soft` .5 to .7; the cool `fill` stays under 1. A lit lantern or window inside the scene (`new make.THREE.PointLight`) warms a dark one. The lens sits at the height of the figures and moves slowly. `focus` is where the eye should be: the face first, the name last; `blur` 1. Keep the edges of the table and the room in some shots: they say how small it all is.

**6. Look.** Full-size stills, 4 rounds or more. Would a stranger believe someone built this? What looked wrong most often:
- The name or face out of focus, because `focus` stayed on the last shot.
- A name or sign cut by the edge of the picture, or a thing parked before a letter.
- Letters in the colour of what is behind them.
- Pieces at the same depth that eat into each other: give each its own z.
- Two pictures or more with nobody in them during the scene change: make it shorter, or let the hero ride it.
- A thing that is gone from one picture to the next. Let it fold, fall or be pulled out.
- A figure that passes through a page or cloth: lift it over.
- Dull and brown: bright big pieces, a dark room.
- Several circles in one drawing joined by a stray line: `beginPath` and `fill` for each.
- An empty strip of table at the bottom: come closer.

Upright: the view is as wide as a wide film is high, so fewer things, stacked, with the words above.
