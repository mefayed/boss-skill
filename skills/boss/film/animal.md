# An animal in a solid film

An animal, or an object that wants something, is a better hero than a person in a short solid film: people look stiff.

```js
build: (make) => { const pip = make.animal({kind: 'dog', collar: '#1d6f8a'}); pip.group.scale.setScalar(2.2); make.add(pip.group); return {pip}; },
move: (t, {pip}) => { const at = (t) => ({sit: 1, look: [0.4, 0.5, 1], tail: t * 2, breathe: t}); pip.pose(at(t), at(t - 0.12)); },
```

The second state is a little earlier: ears and chest follow it, so the head leads a turn. It faces +z. Unscaled, the dog is 0.47 tall, the cat 0.39, the rabbit 0.36. Place, turn and scale `group`.

**Settings**, all optional: `kind` (`dog`, `cat`, `rabbit`); the colours `coat`, `patches`, `chest`, `eyes`, `nose`, `inner` (ears); `collar`, a colour, with a bell; `fur` 0 to 1, less is lighter to draw; `seed`: another pattern.

**State**

| Word | Meaning |
|---|---|
| `sit` | 0 stands, 1 sits |
| `walk` | steps made, 1 is a whole cycle; the rabbit hops. Move `group` by `pip.stride` × size for each cycle, or the paws slide |
| `look` | a point in the animal's own space; head and eyes turn to it |
| `tilt` | head to one side, 0.2 is charming |
| `smile` | -1 sad to 1 happy: lids, brows, ears, mouth |
| `mouth`, `blink`, `paw`, `wet` | 0 to 1 |
| `ears` | -1 back and low, 1 pricked |
| `tail` | wags made, `t * 2` is happy |
| `breathe` | the second |

`pip.hold(thing, 0.02)` puts a thing in the mouth, `pip.hold(null)` takes it away; call it before `pose`. Its origin goes between the teeth, its x axis across the mouth. The number is its thickness, before scaling: up to 0.02 for the dog, 0.012 for the cat, 0.008 for the rabbit. In a close-up of an open mouth a straight bar can hang under the chin: move it up and back a little until the still shows it between the teeth.

**Filming it**
- One clear want.
- Camera at the animal's eye height.
- Once in the film, the face fills the picture. Hold it two seconds, with one quick blink.
- One feeling in a shot. Change it by easing `smile` over half a second.
- A light from behind makes the fur glow at its edge; a soft one in front lights the eyes.
- Look first, then walk: about 1.5 cycles a second, seen from the side or three quarters.

**Avoid**
- The camera closer than two head widths, or straight above.
- Talking: the mouth cannot form words.
- Sitting and walking together, a dark coat in a dark place, more than two animals.

At full size, look at the face, the paws and the thing in the mouth.
