# People in a solid film

The kit draws any person from plain settings: `person`, `hand` and `PERSON_WORDS` are ready in every `scene.js`. Don't open `person.js`.

```js
const ann = person('ann', {soft: true, head: 'long', hair: '#5a3420', top: 'robe', shirt: '#b5523b', from: 100});
film({ ...
  numbers: (t) => ({...ann.look({at: [0, 0, 1], turn: 0.4, look: [0.3, 1.5, 5], smile: 0.8, WR: [-0.2, 1.3, 0.3]})}),
  hero: `${PERSON_WORDS}${ann.code}
    float map(vec3 p){float d=1e3; ann(d,p); put(d,box(p-vec3(1,.5,0),vec3(.5)),1); return d;}
    Mat material(int i,vec3 p,vec3 n){if(i>=100)return annMat(i);return matte(vec3(.5));}`});
```

The first word is a short name of its own for each person; everything of that person starts with it, so no number or function of your own may start with it: it would silently replace a part of the person. Units are metres, y is up. In a scene built around a small thing, draw the person k times larger: `d /= k; ann(d, p / k); d *= k;`, with the person's balls in `bounds` times k too.

**Settings**, all optional
- `from`: the first part number, 20 apart for each person (100, 120, 140). In `material`, ask the highest first.
- `age`: `adult`, `old` (lines in the face, a little smaller), `child`. `soft: true`: a woman or a girl. `build`: 0.85 slim to 1.25 heavy.
- `skin`, `hair` (brows, beard and moustache too), `cover`: colours, `'#rrggbb'`.
- `head`: `short`, `long`, `bald` (hair round the sides), `cap`, `scarf`, `ghutra` (white cloth and black cord), `none`. `face`: `none`, `moustache`, `beard`.
- `top`: `shirt` (with trousers in `legs`) or `robe` (a dress, a kandura, an abaya), its colour in `shirt`. `tie`, `apron`: a colour, or leave out. `feet`: `shoes`, `sandals`, `bare`.
- `onChest`, `onHead`, `inHand`: your own shader text for a badge, a bag, a tool. In `inHand`, `h` is the place in the right hand: 1 is the hand's length, the wrist at 0, fingers along y, the palm towards z; stay within 0.9 of its middle.

**Pose**, given to `look(...)`, a plain function of the second. Write it for a man of 1.78 m; it fits itself to any body.
- `at: [x, 0, z]`, `turn`: 0 faces +z. `hip: [height, z]`: 0.95 stands, 0.42 kneels. `sway`, `roll`: hip to one side, shoulders tipped back over it (weight on one leg). `lean` forward, `twist` of the shoulders.
- `FL`, `FR`: feet (ankle height 0.085), `pitch: [left, right]`, `kneeL`, `kneeR`: which way the knees go.
- `WL`, `WR`: wrists beside the plain man, or `{wrist: [a point of the place]}`, or `{knee: [0, 0.11, 0]}` on the own knee. `HL`, `HR`: `hand(fingers, palm)`, two directions that turn with the person. `EL`, `ER`: where the elbows go. `curl: [left, right]` 0 open to 1 fist, `spread: [left, right]`.
- `look: [x, y, z]`: head and both eyes turn to this point. `head: [turn, down, tilt]` sets the head by hand.
- `smile` 0 to 1, `open` mouth 0 to 1, `brow` 0 to 1, `blink` 0 to 1.

`ann.look(pose).annH` is the point between the eyes, `ann.ball(numbers)` a ball round the whole person for `bounds`.

For a place that moves with a person: `add(a, b, k)` is a + b × k, `world(point, at, turn)` puts a point of their own into the scene, `local` the other way.

**Look at them close, full size.** Eyes on the camera or on each other. Weight on one leg, elbows off the body. Light the face: a cap or a headcloth shades it. Two hands that meet get the same point.

**It cannot**: sit cross-legged, show teeth without `open`, move lips to words, wear glasses, a skirt with bare legs or an open jacket, hold a thing in the left hand, lie down well, or look like one real person. One to four people in a picture; each adds drawing time.
