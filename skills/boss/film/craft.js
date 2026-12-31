// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// The craft stage: films that look built by hand on a table, from paper, felt, wood or clay. It knows no subject: scene.js beside it calls film({...}).
// Every picture is a pure function of the second, made of many moments laid over each other: each has its own place on the lens, on the lamp and in the
// sky, so blur, soft shadows, the dark where things touch and the smear of movement are all real. three.module.js does the drawing.
//
// What build(make, colour) can use. A drawing is (g) => {...}: canvas words in units, y up, 0,0 where the piece turns or stands; a path left open is filled.
//   make.cut(drawing, {colour, print: (g) => {...} ink on its face, thick, rim: a border cut wider all round, stitch: '#rrggbb' thread along its edge, on: the piece it is glued to,
//     at: [x, y, z], turn: degrees, stuff, fine: size of its smallest bend, puff, back})   one piece with a real edge; its back is z = 0, its face looks to +z
//   make.solid(geometry, {colour, ...})   any three geometry in the material: new make.THREE.SphereGeometry(.2, 48, 32)
//   make.letters(text, {size, colour, font, weight, rim, thick})   standing letters, middle at x = 0; .list holds each one, to let them rise one by one
//   make.sign(text, {width, size, colour, ink, border})   a hanging or standing card with cut letters; \n starts a new line; 0,0 is the middle of its top edge
//   make.face({size, ink, cheeks, mouth, ball: radius of the round head it sits on})   then .show('calm' | 'happy' | 'shocked' | 'sad' | 'blink', [look x, look y] from -1 to 1)
//   make.group(...pieces)   things that move as one. make.add(...things) puts them on the table. Then use .position, .rotation, .scale, .visible, as in three
//   make.hinge(piece, y)   turns it about its line at height y: .rotation.x = -Math.PI / 2 lies flat, 0 stands
//   make.hang(piece, {length, at: [x, ...], y})   on threads; the place it hangs from is its 0,0: .rotation.z swings it
//   make.thread([[x, y, z], ...], {colour, thick})   make.sew([[x, y, z], ...], {count, colour, across, needle})   then .set(k), 0 to 1: how much is sewn
//   make.weather('rain' | 'snow' | 'confetti', {count, colour or colours, area: [wide, high, deep], size})   then .fall(t, how much, 0 to 1)
//   make.animal(settings)   {group, pose(state), hold(thing)}: see animal.js
//   make.lines   the lines of the film, {text, start, end}. make.THREE   the library itself
// What move(t, things) can use too: make is there as things.make.
//   make.fold(piece, {from: [x, y], to: [dx, dy], angle, round}, ...)   what lies past the line at `from` bends by `angle`; several: the farthest first. round small: a crease; round large: a page that turns
//   make.pull(piece, k, {by: [x, y], to: [dx, dy]})   cloth taken at `by` and pulled away, 0 to 1. make.bend(piece, (p) => {...})   any other bend: change p.x, p.y, p.z
// ramp(t, from second, to second, a, b, 'soft' | 'out' | 'in' | 'both' | 'even') goes from a to b; spring(t, from second, seconds) from 0 to 1 with a small overshoot.
import * as THREE from './three.module.js';

const {overlay, jump} = globalThis.film, {ramp, TIMING} = globalThis;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, V = (a) => new THREE.Vector3(...a);
const chance = (i, k = 0) => { let x = Math.imul(i * 7919 + k * 104729 + 13, 1597334677); x = Math.imul(x ^ (x >>> 15), 2246822519); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };
// soft hills from 0 to 1; wrap: how many hills until it repeats
const hills = (x, y, k = 0, wx = 1e6, wy = wx) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), at = (a, b) => chance(((a % wx + wx) % wx) + ((b % wy + wy) % wy) * 4099, k);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - q) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * q;
};
globalThis.spring = (t, from, seconds = .6) => { const x = clamp((t - from) / seconds); return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * 9.5) * (1 - x); };

// ---- the materials: how thick a sheet is, how round its edge, how unsteady the hand, and its relief, drawn once as a tile
const STUFF = {
  paper: {thick: .014, round: .0015, soft: .0012, wobble: .0016, puff: 0, bow: .006, rough: .94, tile: .8, relief: .55, core: '#f6eedf', feel: [.3, 1, 0, .1]},
  felt: {thick: .045, round: .02, soft: .012, wobble: .005, puff: .012, bow: .012, rough: 1, tile: .62, relief: 1.1, core: null, feel: [.6, 0, .55, .22], fuzz: 5000},
  wood: {thick: .11, round: .014, soft: .01, wobble: 0, puff: 0, bow: 0, rough: .56, tile: 1.3, relief: .3, core: '#c9955c', feel: [.22, .8, 0, .2]},
  clay: {thick: .12, round: .05, soft: .024, wobble: .007, puff: .03, bow: .01, rough: .66, tile: .9, relief: .8, core: null, feel: [.1, 0, .12, .16]},
  thread: {thick: .012, rough: .9, tile: 1, relief: 1, core: null, feel: [.5, 0, .3, 0]},
  steel: {rough: .24, metal: 1, tile: 1, relief: 0, core: null, feel: [0, 0, 0, 0]},
};
const N = 512, canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: true});
const hairs = (g, many, [short, long], width, strength, flat = false) => {
  for (let i = 0; i < many; i++) {
    const x = chance(i, 1) * N, y = chance(i, 2) * N, l = short + (long - short) * chance(i, 3), a = flat ? 0 : chance(i, 4) * TAU, c = flat ? 0 : (chance(i, 5) - .5) * 2.4, on = chance(i, 6) > .5 ? 255 : 0;
    g.strokeStyle = `rgba(${on},${on},${on},${strength * (.4 + .6 * chance(i, 7))})`; g.lineWidth = width * (.6 + .8 * chance(i, 8));
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -long || x + ox > N + long || y + oy < -long || y + oy > N + long) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a + c) * l, y + oy + Math.sin(a + c) * l); g.stroke();
    }
  }
};
const RELIEF = {
  paper: [(g) => hairs(g, 700, [8, 34], 1, .3), (u, v, i) => .16 * (chance(i, 3) - .5) + .14 * (hills(u * 90, v * 90, 1, 90) - .5) + .1 * (hills(u * 24, v * 24, 2, 24) - .5)],
  felt: [(g) => hairs(g, 9000, [14, 60], 1.3, .3), (u, v) => .3 * (hills(u * 14, v * 14, 1, 14) - .5) + .2 * (hills(u * 40, v * 40, 2, 40) - .5)],
  wood: [(g) => hairs(g, 1500, [16, 110], 1, .22, true), (u, v) => .26 * Math.sin((v * 9 + 1.5 * hills(u * 2, v * 4, 1, 2, 4)) * TAU) * hills(u * 3, v * 9, 4, 3, 9) + .3 * (hills(u * 4, v * 128, 2, 4, 128) - .5)],
  clay: [(g) => {
    for (let i = 0; i < 9; i++) for (let r = 5; r < 34; r += 4.2) { // fingerprints
      const x = 40 + chance(i, 1) * (N - 80), y = 40 + chance(i, 2) * (N - 80); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r, r * 1.35, chance(i, 3) * 3, 0, TAU); g.stroke();
    }
  }, (u, v, i) => .5 * (hills(u * 7, v * 7, 1, 7) - .5) + .22 * (hills(u * 19, v * 19, 2, 19) - .5) + .05 * (chance(i, 3) - .5)],
  thread: [() => {}, (u, v) => .5 * Math.sin((u * 6 + v * 6) * TAU)],
  steel: [() => {}, () => 0],
};
// The slope of the relief in red, green and blue, its height in the fourth channel.
const tiles = {}, tile = (name) => tiles[name] ??= (() => {
  const g = canvas(N, N), [draw, more] = RELIEF[name], h = new Float32Array(N * N), out = new Uint8Array(N * N * 4);
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); draw(g);
  const px = g.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) h[i] = px[i * 4] / 255 + more((i % N) / N, (i / N | 0) / N, i);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (a, b) => h[((y + b + N) % N) * N + (x + a + N) % N], n = V([(at(-1, 0) - at(1, 0)) * 2.2, (at(0, -1) - at(0, 1)) * 2.2, 1]).normalize();
    out.set([n.x, n.y, n.z].map((c) => (c * .5 + .5) * 255).concat(clamp(at(0, 0)) * 255), (y * N + x) * 4);
  }
  const t = Object.assign(new THREE.DataTexture(out, N, N), {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true});
  t.repeat.setScalar(1 / STUFF[name].tile); return t;
})();
const dress = (shader, core, feel) => {
  shader.uniforms.core = {value: core}; shader.uniforms.feel = {value: new THREE.Vector4(...feel)};
  const add = (kind, name, before, after) => { shader[kind] = shader[kind].replace(`#include <${name}>`, `${before}\n#include <${name}>\n${after}`); };
  add('vertexShader', 'common', 'attribute float edge;varying float vEdge;', ''); add('vertexShader', 'uv_vertex', '', 'vEdge=edge;');
  add('fragmentShader', 'common', 'varying float vEdge;uniform vec3 core;uniform vec4 feel;', '');
  add('fragmentShader', 'map_fragment', '', `float tone=texture2D(normalMap,vNormalMapUv).a-.5,wide=texture2D(normalMap,vNormalMapUv*.19).a-.5;diffuseColor.rgb*=1.+tone*feel.x+wide*feel.w;
    diffuseColor.rgb=mix(diffuseColor.rgb,core*(1.+tone*.3),feel.y*smoothstep(.35,.65,vEdge+tone*1.3));`);
  add('fragmentShader', 'normal_fragment_maps', '', 'diffuseColor.rgb*=1.+feel.z*pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.);');
};
const kept = {};
const matter = (stuff, colour, map = null, o = {}) => {
  const key = map ? null : `${stuff}${colour}${o.rough}${o.glow}`; if (key && kept[key]) return kept[key];
  const s = STUFF[stuff], m = new THREE.MeshStandardMaterial({color: map ? '#ffffff' : colour, map, roughness: o.rough ?? s.rough, metalness: s.metal ?? 0, normalMap: tile(stuff), side: THREE.DoubleSide, shadowSide: THREE.DoubleSide});
  m.normalScale.setScalar(o.relief ?? s.relief); if (o.glow) { m.emissive.set(colour); m.emissiveMap = map; m.emissiveIntensity = o.glow; }
  const core = new THREE.Color(s.core ?? colour); m.onBeforeCompile = (x) => dress(x, core, s.feel);
  return key ? kept[key] = m : m;
};

// ---- from a drawing to a piece: the edge of the drawing is found, then the sheet is built with its thickness
function trace(draw, {rim, soft, wobble, round, puff, fine}, seed) {
  const paint = (g, k, x0, y1) => { g.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = g.lineCap = 'round'; g.lineWidth = .02; g.beginPath(); draw(g); g.fill(); };
  const S = 512, R = 8, small = canvas(S, S); paint(small, S / R / 2, -R, R);
  const seen = small.getImageData(0, 0, S, S).data; let x0 = S, x1 = -1, y0 = S, y1 = -1;
  for (let i = 0; i < S * S; i++) if (seen[i * 4 + 3]) { const x = i % S, y = i / S | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error('A piece was cut from an empty drawing: draw a shape between -8 and 8.');
  const unit = 2 * R / S, pad = rim + soft * 3 + .01, left = x0 * unit - R - pad, right = (x1 + 1) * unit - R + pad, top = R - y0 * unit + pad, low = R - (y1 + 1) * unit - pad;
  const k = Math.min(1300, 1500 / Math.max(right - left, top - low)), W = Math.ceil((right - left) * k) + 2, H = Math.ceil((top - low) * k) + 2;
  fine ??= puff ? clamp(Math.max(right - left, top - low) / 16, .03, .16) : .16; // a soft face needs smaller triangles
  let g = canvas(W, H); paint(g, k, left, top);
  if (rim) { const c = canvas(W, H); for (let i = 0; i < 40; i++) c.drawImage(g.canvas, Math.cos(i / 40 * TAU) * rim * k, Math.sin(i / 40 * TAU) * rim * k); c.drawImage(g.canvas, 0, 0); g = c; }
  if (soft * k > .4) { const b = canvas(W, H); b.filter = `blur(${soft * k}px)`; b.drawImage(g.canvas, 0, 0); g = b; }
  const on = g.getImageData(0, 0, W, H).data, a = (i) => on[i * 4 + 3], next = new Int32Array(2 * W * H).fill(-1); // a step from one side of a dot to another: side 2i is its upper, 2i + 1 its left one
  const WAY = ['', 'TL', 'RT', 'RL', 'BR', 'TLBR', 'BT', 'BL', 'LB', 'TB', 'RTLB', 'RB', 'LR', 'TR', 'LT', ''];
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, way = WAY[(a(i) > 127) + 2 * (a(i + 1) > 127) + 4 * (a(i + W + 1) > 127) + 8 * (a(i + W) > 127)], side = {T: 2 * i, L: 2 * i + 1, B: 2 * (i + W), R: 2 * (i + 1) + 1};
    for (let j = 0; j < way.length; j += 2) next[side[way[j]]] = side[way[j + 1]];
  }
  const spot = (e) => { const i = e >> 1, j = e & 1 ? i + W : i + 1, f = (127.5 - a(i)) / (a(j) - a(i)), x = i % W + (e & 1 ? 0 : f), y = (i / W | 0) + (e & 1 ? f : 0); return [left + (x + .5) / k, top - (y + .5) / k]; };
  const loops = [];
  for (let e = 0; e < next.length; e++) {
    if (next[e] < 0) continue;
    const loop = []; for (let at = e; next[at] >= 0;) { loop.push(spot(at)); const to = next[at]; next[at] = -1; at = to; }
    const line = split(thin(loop.reverse(), .22 / k), fine).map(([x, y]) => [x + (hills(x * 7, y * 7, seed) - .5) * 2 * wobble, y + (hills(x * 7, y * 7, seed + 1) - .5) * 2 * wobble]), area = size(line);
    if (Math.abs(area) > Math.max(12 / k / k, area < 0 ? 5 * round * round : 0)) loops.push({line, area});
  }
  return {box: [left, low, right, top], loops, fine};
}
const size = (l) => l.reduce((s, [x, y], i) => { const [p, q] = l[(i + 1) % l.length]; return s + (x * q - p * y) / 2; }, 0);
// leaves out the points of a closed line that lie within `least` of the line without them
function thin(l, least) {
  const keep = new Uint8Array(l.length), work = [[0, l.length >> 1], [l.length >> 1, l.length]]; keep[0] = keep[l.length >> 1] = 1;
  while (work.length) {
    const [a, b] = work.pop(), p = l[a], q = l[b % l.length], dx = q[0] - p[0], dy = q[1] - p[1], long = Math.hypot(dx, dy) || 1e-9; let far = least, at = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((l[i][0] - p[0]) * dy - (l[i][1] - p[1]) * dx) / long; if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; work.push([a, at], [at, b]); }
  }
  return l.filter((_, i) => keep[i]);
}
const split = (l, most) => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / most) || 1; return Array.from({length: n}, (_, j) => [p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); });
const within = ([x, y], l) => l.reduce((c, [a, b], i) => { const [p, q] = l[(i + 1) % l.length]; return (b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a ? !c : c; }, false);
// Cuts triangles until no side is longer than `most`, so the sheet can bend; then turns the diagonals that make thin slivers.
function mesh(points, faces, most) {
  const long = (a, b) => (points[a][0] - points[b][0]) ** 2 + (points[a][1] - points[b][1]) ** 2;
  for (let more = true; more;) {
    more = false; const mids = new Map(), out = [], mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!mids.has(k)) { mids.set(k, points.length); points.push([(points[a][0] + points[b][0]) / 2, (points[a][1] + points[b][1]) / 2]); } return mids.get(k); };
    for (const f of faces) {
      const s = [0, 1, 2].map((i) => long(f[i], f[(i + 1) % 3])), i = s.indexOf(Math.max(...s)), cut = s.map((x) => x > most * most * 1.01); if (!cut[i]) { out.push(f); continue; }
      more = true; const [a, b, c] = [f[i], f[(i + 1) % 3], f[(i + 2) % 3]], m = mid(a, b), bc = cut[(i + 1) % 3] && mid(b, c), ca = cut[(i + 2) % 3] && mid(c, a);
      if (bc) out.push([m, b, bc], [m, bc, c]); else out.push([m, b, c]);
      if (ca) out.push([a, m, ca], [m, c, ca]); else out.push([a, m, c]);
    }
    faces = out;
  }
  for (let round = 0; round < 6; round++) {
    const side = new Map(); faces.forEach((f, n) => f.forEach((a, i) => side.set(a * 1e6 + f[(i + 1) % 3], [n, f[(i + 2) % 3]]))); const done = new Set();
    const wide = (a, b, c) => { const p = points[a], q = points[b], r = points[c], u = [p[0] - r[0], p[1] - r[1]], v = [q[0] - r[0], q[1] - r[1]]; return Math.atan2(Math.abs(u[0] * v[1] - u[1] * v[0]), u[0] * v[0] + u[1] * v[1]); };
    const left = (a, b, c) => (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) - (points[c][0] - points[a][0]) * (points[b][1] - points[a][1]) > 1e-10;
    for (const [k, [n, c]] of side) { const a = Math.floor(k / 1e6), b = k % 1e6, other = side.get(b * 1e6 + a); if (!other || a > b || done.has(n) || done.has(other[0])) continue; const d = other[1]; if (wide(a, b, c) + wide(a, b, d) > Math.PI + 1e-6 && left(c, d, b) && left(d, c, a)) { faces[n] = [c, d, b]; faces[other[0]] = [d, c, a]; done.add(n); done.add(other[0]); } }
    if (!done.size) break;
  }
  return faces;
}
let count = 0; // every piece gets its own unsteadiness and its own place on the tile
function sheet(draw, o) {
  const seed = ++count, {box, loops, fine} = trace(draw, o, seed), pos = [], uv = [], edge = [], index = [], shift = [chance(seed, 5) * 9, chance(seed, 6) * 9], h = o.thick, r = Math.min(o.round, h / 2), n = r > .008 ? 4 : 1;
  const put = (x, y, z, u, v, e) => { pos.push(x, y, z + (o.bow ? (hills(x * 1.4 + seed, y * 1.4, 9) - .5) * o.bow : 0)); uv.push(u + shift[0], v + shift[1]); edge.push(e); return pos.length / 3 - 1; };
  const outer = loops.filter((l) => l.area > 0), inner = loops.filter((l) => l.area < 0);
  for (const {line} of outer) {
    const holes = inner.filter((x) => within(x.line[0], line)).map((x) => x.line), all = [line, ...holes], starts = [];
    // rings from the back face round the edge to the front face
    const rings = [...Array.from({length: n + 1}, (_, i) => [r - r * Math.sin(i / n * Math.PI / 2), r - r * Math.cos(i / n * Math.PI / 2)]), ...Array.from({length: n + 1}, (_, i) => [r - r * Math.cos(i / n * Math.PI / 2), h - r + r * Math.sin(i / n * Math.PI / 2)])];
    for (const l of all) {
      const m = l.length, out = l.map((_, i) => { const p = l[(i + m - 1) % m], q = l[(i + 1) % m], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d]; }), first = pos.length / 3; starts.push([first, m]);
      rings.forEach(([inset, z], j) => l.forEach(([x, y], i) => { const [nx, ny] = out[i], down = h - z + (j <= n ? inset : -inset); put(x - nx * inset, y - ny * inset, z, x + nx * down, y + ny * down, j === rings.length - 1 ? 0 : j <= n || h < .03 ? 1 : z > h - r * .9 ? .5 : .14); }));
      for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < m; i++) { const a = first + j * m + i, b = first + j * m + (i + 1) % m; index.push(a, b, b + m, a, b + m, a + m); }
    }
    const points = all.flat().map((p) => [...p]), edgeCount = points.length, two = all.map((x) => x.map((p) => new THREE.Vector2(...p))), sides = all.flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]])), faces = mesh(points, THREE.ShapeUtils.triangulateShape(two[0], two.slice(1)).map((f) => size(f.map((i) => points[i])) < 0 ? [f[0], f[2], f[1]] : [...f]), fine);
    for (const front of [true, false]) {
      const ids = points.map(([x, y], i) => {
        if (i < edgeCount) { let k = i, w = 0; while (k >= starts[w][1]) k -= starts[w++][1]; return starts[w][0] + (front ? rings.length - 1 : 0) * starts[w][1] + k; }
        // how far the edge is; the face is smaller than the drawing by the round of its edge, so what lies near moves inwards
        let near = 9, nx = 0, ny = 0; if (r > .008) for (const [[ax, ay], [bx, by]] of sides) { const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), ex = x - ax - k * dx, ey = y - ay - k * dy, d = Math.hypot(ex, ey); if (d < near) { near = d; const l = d < 1e-4 ? Math.hypot(dx, dy) || 1 : d; [nx, ny] = d < 1e-4 ? [-dy / l, dx / l] : [ex / l, ey / l]; } }
        const move = Math.max(0, r - near / 2); x += nx * move; y += ny * move;
        return put(x, y, front ? h + o.puff * (1 - Math.exp(-near / .07)) : 0, x, y, front ? 0 : 1);
      });
      for (const [a, b, c] of faces) index.push(ids[a], front ? ids[b] : ids[c], front ? ids[c] : ids[b]);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setIndex(index); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)); geo.computeVertexNormals();
  return {geo, box, loops, shift};
}
// Loose fibres that stand off the surface: what makes felt felt.
function fuzz(geo, colour, density) {
  const p = geo.attributes.position, nor = geo.attributes.normal, ix = geo.index, many = ix ? ix.count : p.count, at = (i) => ix ? ix.getX(i) : i, pos = [], out = [], [a, b, c, n, d] = Array.from({length: 5}, () => new THREE.Vector3());
  let owed = 0, id = 0;
  for (let i = 0; i < many; i += 3) {
    a.fromBufferAttribute(p, at(i)); b.fromBufferAttribute(p, at(i + 1)); c.fromBufferAttribute(p, at(i + 2)); n.fromBufferAttribute(nor, at(i));
    owed += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2 * density * (Math.abs(n.z) < .8 ? 3 : 1);
    for (; owed > chance(++id, 9); owed--) {
      const u = Math.sqrt(chance(id, 1)), v = chance(id, 2), long = .008 + .026 * chance(id, 3) ** 2, o = a.clone().multiplyScalar(1 - u).addScaledVector(b, u * (1 - v)).addScaledVector(c, u * v);
      d.set(chance(id, 4) - .5, chance(id, 5) - .5, chance(id, 6) - .5).normalize().addScaledVector(n, .55).normalize(); const w = d.clone().cross(n).normalize().multiplyScalar(.0008), e = o.clone().addScaledVector(d, long * .6), f = e.clone().addScaledVector(d, long * .5).addScaledVector(n, -long * .28);
      for (const q of [o.clone().sub(w), o.clone().add(w), e.clone().add(w), o.clone().sub(w), e.clone().add(w), e.clone().sub(w), e.clone().sub(w), e.clone().add(w), f]) { pos.push(q.x, q.y, q.z); out.push(n.x, n.y, n.z); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
  const m = new THREE.Mesh(g, kept['fuzz' + colour] ??= new THREE.MeshStandardMaterial({color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), .14), roughness: 1, side: THREE.DoubleSide}));
  m.receiveShadow = true; m.userData.fuzz = true; return m;
}
const place = (m, {at = [0, 0, 0], turn = 0, on}) => { m.position.set(...at); m.rotation.z = turn * Math.PI / 180; if (on) { m.position.z += on.userData.thick; on.add(m); } return m; };

// ---- the size of the words, measured for film.mjs before a film is judged
const SIZING = new URLSearchParams(location.search).has('sizes'), CAPITAL = .7; // a capital letter is about this much of the size of its font
// While measuring, every letter carries a triangle over its foot and its top, which moves and bends as the letter does. A film never holds them.
const mark = (w, size) => { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, size * CAPITAL, 0], 3))); m.userData.mark = true; return m; };
const bare = (s) => s.normalize().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').trim().replace(/\s+/g, ' ');
// The size of each line in percent of the short side, as the flat words count it, when it is largest and whole in the picture; null when make.sign and make.letters do not show it all.
function sizes(world, cam, go, W, H) {
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  const high = (m) => {
    p.forEach((q, i) => q.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld).project(cam)); if (p.some((q) => Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) > 1)) return 0;
    const [a, b, c] = p.map((q) => [q.x * W / 2, q.y * H / 2]); if ((b[0] - a[0]) * (c[1] - a[1]) < (c[0] - a[0]) * (b[1] - a[1])) return 0; // seen from behind
    return Math.hypot(c[0] - (a[0] + b[0]) / 2, c[1] - (a[1] + b[1]) / 2) / CAPITAL / Math.min(W, H) * 100;
  };
  // A line may stand on several pieces, one after another, like a name in two rows: its smallest piece counts.
  const whole = (rest, best) => rest ? Math.max(0, ...[...best].map(([words, size]) => rest === words || rest.startsWith(words + ' ') ? Math.min(size, whole(rest.slice(words.length + 1), best)) : 0)) : Infinity;
  return TIMING.lines.map((l, i) => {
    const next = TIMING.lines[i + 1]?.start, to = next === undefined ? TIMING.seconds : Math.max(l.end, Math.min(l.end + 1.2, next - .35)), best = new Map();
    for (let t = l.start; t <= to; t += .1) {
      go(t); world.updateMatrixWorld(); cam.updateMatrixWorld();
      world.traverseVisible((o) => {
        const words = bare(o.userData.words ?? ''), all = [], seen = []; if (!words) return;
        o.traverse((m) => { if (m.userData.mark) all.push(m); }); o.traverseVisible((m) => { if (m.userData.mark) seen.push(m); });
        const size = seen.length === all.length ? Math.min(...seen.map(high)) : 0; if (size > (best.get(words) ?? 0)) best.set(words, size);
      });
    }
    const size = whole(bare(l.text), best); return size > 0 && size < Infinity ? +size.toFixed(1) : null;
  });
}

function tools(scene) {
  const stuff = scene.stuff, family = scene.fonts?.[0]?.replace(/\.\w+$/, '') ?? 'sans-serif', make = {THREE, lines: TIMING.lines, group: (...x) => new THREE.Group().add(...x)};
  if (!['paper', 'felt', 'wood', 'clay'].includes(stuff)) throw new Error(`"stuff" is '${stuff}': use 'paper', 'felt', 'wood' or 'clay'.`);
  const body = (geo, mat, thick, o = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.thick = thick; return place(m, o); };
  make.cut = (draw, o = {}) => {
    const kind = o.stuff ?? stuff, s = {...STUFF[kind], rim: 0, ...o}, {geo, box: [x0, y0, x1, y1], loops, shift} = sheet(draw, s); let map = null;
    if (o.print) {
      const k = Math.min(1400, 2048 / Math.max(x1 - x0, y1 - y0)), g = canvas(Math.ceil((x1 - x0) * k), Math.ceil((y1 - y0) * k)); g.fillStyle = o.colour ?? '#ffffff'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      g.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); g.lineJoin = g.lineCap = 'round'; o.print(g);
      map = Object.assign(new THREE.CanvasTexture(g.canvas), {colorSpace: THREE.SRGBColorSpace, anisotropy: 8}); map.repeat.set(1 / (x1 - x0), 1 / (y1 - y0)); map.offset.set(-(x0 + shift[0]) / (x1 - x0), -(y0 + shift[1]) / (y1 - y0));
    }
    const m = body(geo, matter(kind, o.colour ?? '#ffffff', map, o), s.thick, o); if (o.fine) m.frustumCulled = false;
    if (s.fuzz) m.add(fuzz(geo, o.colour ?? '#ffffff', s.fuzz * (o.fuzz ?? 1)));
    if (o.stitch) for (const {line, area} of loops) if (area > .01) m.add(make.sew(line.map(([x, y], i) => { const n = line.length, p = line[(i + n - 1) % n], q = line[(i + 1) % n], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = s.inset ?? .035; return [x - (q[1] - p[1]) / d * e, y - (p[0] - q[0]) / d * e, s.thick + s.puff * .4]; }), {colour: o.stitch, closed: true}));
    return m;
  };
  make.solid = (geo, o = {}) => {
    const kind = o.stuff ?? stuff, s = STUFF[kind], uv = geo.attributes.uv; geo.computeBoundingBox(); const b = geo.boundingBox.getSize(new THREE.Vector3()), [w, h] = o.grain ?? [Math.max(b.x, b.z) * 3, Math.max(b.y, Math.min(b.x, b.z))];
    for (let i = 0; uv && i < uv.count; i++) uv.setXY(i, Math.round(w / s.tile || 1) * s.tile * uv.getX(i), uv.getY(i) * h);
    geo.setAttribute('edge', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
    const m = body(geo, matter(kind, o.colour ?? '#ffffff', null, o), 0, o); if (s.fuzz) m.add(fuzz(geo, o.colour ?? '#ffffff', s.fuzz * (o.fuzz ?? 1)));
    return m;
  };
  make.add = (...x) => { scene.world.add(...x); return x[0]; };
  // Written small and enlarged: a font that has both draws its sturdy small letters, which a knife can cut.
  const write = (text, {size, font = family, weight = 800}) => (g) => { g.save(); g.scale(size / 12, -size / 12); g.font = `${weight} 12px "${font}", sans-serif`; g.textRendering = 'geometricPrecision'; g.textAlign = 'center'; g.fillText(text, 0, 0); g.restore(); };
  const wide = (text, {size, font = family, weight = 800}) => { const g = canvas(1, 1); g.font = `${weight} 12px "${font}", sans-serif`; g.textRendering = 'geometricPrecision'; return g.measureText(text).width * size / 12; };
  make.letters = (text, o = {}) => {
    const s = {size: .4, gap: 0, ...o}; for (const [k, most] of [['round', .035], ['soft', .014], ['wobble', .008], ['puff', .03]]) s[k] ??= Math.min(STUFF[stuff][k], s.size * most); const joined = /[\u0590-\u08ff]/.test(text), parts = joined ? [text] : [...text], all = new THREE.Group(), whole = wide(text, s) + s.gap * (parts.length - 1); all.list = [];
    parts.forEach((c, i) => { if (!c.trim()) return; const m = make.cut(write(c, s), {...s, at: [0, 0, 0]}); m.position.x = joined ? 0 : -whole / 2 + wide(parts.slice(0, i + 1).join(''), s) - wide(c, s) / 2 + s.gap * i; m.position.y = s.size * .014; if (SIZING) m.add(mark(wide(c, s), s.size)); all.add(m); all.list.push(m); });
    all.wide = whole; all.userData.words = text; return place(all, o);
  };
  make.sign = (text, o = {}) => {
    const s = {size: .2, ink: '#2b2024', colour: '#fbf3e2', ...o}, rows = text.split('\n'), w = s.width ?? Math.max(...rows.map((r) => wide(r, s))) + s.size * 1.3, h = rows.length * s.size * 1.12 + s.size * .8;
    const card = make.cut((g) => g.roundRect(-w / 2, -h, w, h, s.size * .22), {...s, print: s.border && ((g) => { g.strokeStyle = s.border; g.lineWidth = s.size * .06; const e = s.size * .2; g.beginPath(); g.roundRect(e - w / 2, e - h, w - 2 * e, h - 2 * e, s.size * .1); g.stroke(); })});
    rows.forEach((r, i) => card.add(make.letters(r, {...s, rim: 0, stitch: null, print: null, colour: s.ink, thick: s.raise ?? STUFF[stuff].thick * .8, at: [0, -s.size * (1.12 * i + 1.17), card.userData.thick], turn: 0, on: null})));
    card.high = h; card.userData.words = text; return card;
  };
  make.face = ({size = .4, ink = '#2a1c1c', cheeks = '#f08a7a', mouth = '#b3332f', ball = 0, ...o} = {}) => {
    const sunk = (x, y) => ball ? Math.sqrt(Math.max(0, ball * ball - x * x - y * y)) - ball : 0; // on a round head every bit lies back with the skin
    const all = new THREE.Group(), eyes = {}, moods = {}, bead = stuff !== 'paper', thick = bead ? STUFF[stuff].thick * .35 : .006, bit = (to, draw, colour) => { const m = make.cut((g) => { g.scale(size, size); g.lineWidth = .045; draw(g); }, {colour, thick, puff: 0, bow: 0, soft: .001, round: Math.min(thick / 2, .008), wobble: .0008, fuzz: .25}); m.traverse((x) => { const p = x.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + sunk(p.getX(i), p.getY(i))); }); to.add(m); return m; };
    const both = (draw) => (g) => { for (const x of [-.24, .24]) { g.save(); g.translate(x, 0); g.scale(Math.sign(x), 1); draw(g); g.restore(); } }, line = (f) => (g) => { g.beginPath(); f(g); g.stroke(); g.beginPath(); };
    const round = (to, r, x = .24) => { for (const e of [-x, x]) if (bead) { const m = make.solid(new THREE.SphereGeometry(r * size, 32, 20), {colour: ink, stuff: 'clay', rough: .12, relief: .05, at: [e * size, 0, thick * .4 + sunk(e * size, 0)]}); m.scale.z = .55; to.add(m); } else { bit(to, (g) => g.ellipse(e, 0, r * .86, r * 1.1, 0, 0, TAU), ink); bit(to, (g) => g.arc(e + r * .3, r * .4, r * .3, 0, TAU), '#ffffff').position.z = thick; } };
    for (const k of ['open', 'happy', 'wide', 'blink']) all.add(eyes[k] = new THREE.Group());
    round(eyes.open, .085); bit(eyes.happy, both(line((g) => g.arc(0, -.05, .1, .15 * Math.PI, .85 * Math.PI))), ink); bit(eyes.blink, both(line((g) => g.arc(0, .06, .1, 1.2 * Math.PI, 1.8 * Math.PI))), ink);
    bit(eyes.wide, both((g) => g.arc(0, .02, .15, 0, TAU)), '#ffffff'); const pupils = new THREE.Group(); pupils.position.z = thick; eyes.wide.add(pupils); round(pupils, .055);
    for (const k of ['calm', 'happy', 'shocked', 'sad']) all.add(moods[k] = new THREE.Group());
    bit(moods.calm, line((g) => g.arc(0, -.16, .12, 1.2 * Math.PI, 1.8 * Math.PI)), ink);
    bit(moods.happy, (g) => { g.moveTo(-.16, -.16); g.quadraticCurveTo(0, -.2, .16, -.16); g.quadraticCurveTo(.12, -.38, 0, -.38); g.quadraticCurveTo(-.12, -.38, -.16, -.16); }, mouth); bit(moods.happy, (g) => g.ellipse(0, -.325, .07, .035, 0, 0, TAU), '#f4a08f').position.z = thick;
    bit(moods.shocked, (g) => g.ellipse(0, -.28, .07, .1, 0, 0, TAU), mouth); bit(moods.shocked, both(line((g) => g.arc(0, .16, .13, .25 * Math.PI, .7 * Math.PI))), ink);
    bit(moods.sad, line((g) => g.arc(0, -.36, .11, .2 * Math.PI, .8 * Math.PI)), ink); bit(moods.sad, both(line((g) => { g.moveTo(-.11, .23); g.lineTo(.09, .15); })), ink);
    if (cheeks) bit(all, both((g) => g.ellipse(.13, -.14, .075, .05, 0, 0, TAU)), cheeks);
    all.show = (mood, look = [0, 0]) => {
      const m = mood === 'blink' ? 'calm' : mood, e = {happy: 'happy', shocked: 'wide', blink: 'blink'}[mood] ?? 'open'; if (!moods[m]) throw new Error(`A face has no "${mood}": use calm, happy, shocked, sad or blink.`);
      for (const k in moods) moods[k].visible = k === m; for (const k in eyes) eyes[k].visible = k === e;
      eyes.open.position.set(look[0] * .05 * size, look[1] * .05 * size, 0); pupils.position.set(look[0] * .07 * size, (look[1] * .07 + .02) * size, thick); return all;
    };
    return place(all.show('calm'), o);
  };
  make.hinge = (piece, y = 0) => { const all = new THREE.Group().add(piece); all.position.y = y; piece.position.y -= y; return all; };
  make.thread = (points, {colour = '#f3e6cc', thick = STUFF.thread.thick, closed = false} = {}) => {
    const path = new THREE.CatmullRomCurve3(points.map(V), closed), long = path.getLength(); return make.solid(new THREE.TubeGeometry(path, Math.min(600, Math.ceil(long / .02) + 4), thick / 2, 8, closed), {stuff: 'thread', colour, grain: [long / thick / 7, 1]});
  };
  make.hang = (piece, {length = 2, at = [-.3, .3], y = 0, colour = '#d8cdb8'} = {}) => { const all = new THREE.Group(); piece.position.y -= length + y; all.add(piece); for (const x of at) all.add(make.thread([[x, 0, .004], [x, -length / 2, .004], [x, -length - .02, .004]], {colour, thick: .007})); return all; };
  make.sew = (points, {colour = '#fbf0d8', thick = .013, closed = false, across = 0, needle = false, count: many} = {}) => {
    const path = new THREE.CatmullRomCurve3(points.map(V), closed, 'centripetal'), n = many ?? Math.max(2, Math.round(path.getLength() / (across ? .07 : .085))), all = new THREE.Group(), list = [];
    const bow = (a, b) => [a.clone().setZ(a.z - thick * .6), a.clone().lerp(b, .12).setZ(a.z + thick * .35), a.clone().lerp(b, .5).setZ(a.z + thick * .6), a.clone().lerp(b, .88).setZ(b.z + thick * .35), b.clone().setZ(b.z - thick * .6)].map((p) => p.toArray());
    for (let i = 0; i < n; i++) {
      const a = path.getPointAt((i + .2) / n), b = path.getPointAt((i + .8) / n), side = b.clone().sub(a).normalize().cross(new THREE.Vector3(0, 0, 1)).multiplyScalar(across / 2 * (.9 + .25 * chance(i, 71))), m = a.clone().lerp(b, .5), lean = b.clone().sub(a).multiplyScalar(.22);
      const s = across ? make.thread(bow(m.clone().sub(side).sub(lean), m.clone().add(side).add(lean)), {colour, thick}) : make.thread(bow(a, b), {colour, thick}); all.add(s); list.push(s);
    }
    const steel = needle && make.needle(), tail = needle && make.thread([[0, 0, 0], [0, .1, 0], [0, .2, 0]], {colour, thick}); if (needle) all.add(steel, tail);
    all.set = (k) => { // each stitch: the needle dives, comes up on the other side and draws the thread tight
      const now = clamp(k) * n; list.forEach((s, i) => { s.visible = i + .55 < now; }); if (!needle) return all;
      steel.visible = tail.visible = k > 0 && k < 1; if (!steel.visible) return all;
      const i = Math.min(n - 1, Math.floor(now)), f = now - i, p = path.getPointAt(clamp((i + ramp(f, .4, 1)) / n)), from = path.getPointAt(clamp((i + (f > .55 ? .8 : 0)) / n)), high = .05 + .3 * Math.sin(f * Math.PI) ** 2;
      steel.position.set(p.x + .1 * Math.cos(f * TAU), p.y, p.z + high); steel.rotation.set(.55 + .35 * Math.sin(f * TAU), .2, -.8);
      const eye = new THREE.Vector3(0, .5, 0).applyEuler(steel.rotation).add(steel.position); tail.geometry.dispose(); const mid = from.clone().lerp(eye, .5); mid.z += .02; mid.y -= .1 * (1 - Math.abs(2 * f - 1));
      tail.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, eye]), 32, thick / 2, 8); tail.geometry.setAttribute('edge', new THREE.Float32BufferAttribute(new Float32Array(33 * 9), 1)); return all;
    };
    return all.set(1);
  };
  make.needle = () => { // its point is at 0,0,0 and its eye at y = .5
    const part = (geo, y) => { const m = make.solid(geo, {stuff: 'steel', colour: '#d9dde2'}); m.position.y = y; return m; }, eye = part(new THREE.TorusGeometry(.012, .0045, 10, 24), .5); eye.scale.y = 2; return new THREE.Group().add(part(new THREE.CylinderGeometry(.009, .0004, .16, 16), .08), part(new THREE.CylinderGeometry(.0085, .009, .32, 16), .32), eye);
  };
  make.weather = (kind, {count: many = 90, area = [6, 4, 3], size = 1, colour = kind === 'rain' ? '#bcd6ea' : '#ffffff', colours, ...o} = {}) => {
    const shapes = {rain: (g) => { g.moveTo(0, .08); g.quadraticCurveTo(.03, .01, .026, -.02); g.arc(0, -.02, .026, 0, Math.PI, true); g.quadraticCurveTo(-.03, .01, 0, .08); }, confetti: (g) => g.rect(-.035, -.02, .07, .04), snow: (g) => { g.lineWidth = .012; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, .06); g.moveTo(-.018, .052); g.lineTo(0, .034); g.lineTo(.018, .052); g.restore(); } g.stroke(); g.beginPath(); }};
    const one = make.cut((g) => { g.scale(size, size); shapes[kind](g); }, {colour: colours ? '#ffffff' : colour, thick: Math.min(STUFF[stuff].thick, .02), round: .002, soft: .001, puff: 0, bow: 0, fuzz: .3}), all = new THREE.InstancedMesh(one.geometry, one.material, many), put = new THREE.Object3D(), speed = {rain: 3.4, snow: .55, confetti: .9}[kind]; all.castShadow = all.receiveShadow = true; all.frustumCulled = false;
    if (colours) for (let i = 0; i < many; i++) all.setColorAt(i, new THREE.Color(colours[i % colours.length]));
    all.fall = (t, much = 1) => {
      for (let i = 0; i < many; i++) {
        const c = (k) => chance(i, 40 + k), way = c(1) + t * speed * (.8 + .4 * c(2)) / area[1], free = kind === 'rain' ? 0 : 1, y = way - Math.floor(way);
        put.position.set((c(3) - .5) * area[0] + free * .12 * Math.sin(t * (1 + c(4)) + c(5) * 9), (1 - y) * area[1], (c(6) - .5) * area[2]); put.scale.setScalar(c(7) < much ? .75 + .5 * c(8) : 0);
        put.rotation.set(free * (kind === 'snow' ? .5 : 5) * Math.sin(t * (1 + c(9)) + c(10) * 9), (c(11) - .5) * .9 + free * t * (c(12) - .5) * (kind === 'snow' ? .8 : 5), free * (c(13) * 6 + t * (c(14) - .5) * 2)); put.updateMatrix(); all.setMatrixAt(i, put.matrix);
      }
      all.instanceMatrix.needsUpdate = true; return all;
    };
    return place(all.fall(0), o);
  };
  if (scene.beast) make.animal = (settings) => scene.beast(THREE, settings);

  // ---- bending: always from the flat piece, so a second gives the same bend however it is reached
  make.bend = (piece, how) => {
    const p = new THREE.Vector3();
    if (!piece.userData.soft) { // from now on, what is glued or sewn on it bends with it
      piece.userData.soft = true; piece.updateMatrixWorld(true); const back = piece.matrixWorld.clone().invert(), list = []; piece.traverse((m) => { if (m !== piece) list.push([m, back.clone().multiply(m.matrixWorld)]); });
      for (const [m, to] of list) { m.geometry?.applyMatrix4(to); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); }
    }
    piece.traverse((m) => {
      if (!m.isMesh) return; const at = m.geometry.attributes.position, rest = m.userData.rest ??= at.array.slice(); m.frustumCulled = false;
      for (let i = 0; i < at.count; i++) { p.fromArray(rest, i * 3); how(p); at.setXYZ(i, p.x, p.y, p.z); }
      at.needsUpdate = true; if (!m.userData.fuzz) m.geometry.computeVertexNormals();
    });
    return piece;
  };
  // a bend that is there already costs nothing
  const once = (piece, key, how) => piece.userData.bent === (key = JSON.stringify(key)) ? piece : (piece.userData.bent = key, make.bend(piece, how));
  make.fold = (piece, ...folds) => once(piece, folds, (p) => {
    for (const {from = [0, 0], to = [1, 0], angle, round = .01} of folds) {
      const l = Math.hypot(...to), [dx, dy] = to.map((x) => x / l), s = (p.x - from[0]) * dx + (p.y - from[1]) * dy; if (s <= 0 || !angle) continue;
      const a = Math.abs(angle), sign = Math.sign(angle), th = Math.min(s / round, a), rest = Math.max(0, s - round * a), u = round * Math.sin(th) + rest * Math.cos(a) - sign * p.z * Math.sin(th), w = sign * (round * (1 - Math.cos(th)) + rest * Math.sin(a)) + p.z * Math.cos(th);
      p.x += (u - s) * dx; p.y += (u - s) * dy; p.z = w;
    }
  });
  make.pull = (piece, k, {by, to, folds = .16} = {}) => once(piece, [k, by, to], (p) => { // what is near the hand goes first, the rest follows and gathers in folds
    const l = Math.hypot(...to), [dx, dy] = to.map((x) => x / l), x = p.x - by[0], y = p.y - by[1], along = -(x * dx + y * dy), side = x * -dy + y * dx, far = Math.hypot(x, y) / l, go = clamp(k * 1.7 - far * .7) ** 1.6, tight = clamp(k * 5 - far * 1.4) * (1 - .3 * go);
    const q = side * (1 - .45 * tight * Math.exp(-Math.max(0, along) * .25)), wave = Math.sin(side * 7 + 1.3 * Math.sin(along * 1.7) + 2 * hills(side * 1.5, along * .8, 3)); p.x += dx * l * go - dy * (q - side); p.y += dy * l * go + dx * (q - side); p.z += tight * folds * (wave * (.6 + .4 * Math.sin(side * 3 + along)) + 1);
  });
  return make;
}

// ---- the table and the room behind it, never sharp: they say how small everything is
function room(make, {table = '#8a5a3a', wall = '#3a4a4e', things = true} = {}) {
  const all = new THREE.Group(), T = make.THREE, flat = (geo, o, at) => { const m = make.solid(geo, {stuff: 'wood', ...o, at}); all.add(m); return m; };
  for (let i = 0; i < 7; i++) flat(new T.BoxGeometry(16, .3, 1.18), {colour: new T.Color(table).multiplyScalar(.86 + .28 * chance(i, 61)).getStyle(), grain: [5.2, 1.3], rough: .5, relief: .9}, [(chance(i, 62) - .5) * .6, -.151, 3.6 - i * 1.2]);
  flat(new T.PlaneGeometry(40, 16), {stuff: 'clay', colour: wall, rough: 1}, [0, 4, -9]);
  if (!things) return all;
  flat(new T.BoxGeometry(18, .16, 1.4), {colour: '#6b4630'}, [0, 2.6, -8.2]);
  const tints = ['#c9664b', '#d9a441', '#54786f', '#e6d9bd', '#7a4d5c', '#48637c'];
  // rows of books, and between them now and then a pot with brushes
  for (const [y, z] of [[2.68, -8.1], [0, -7.4]]) for (let x = -8.6, i = y ? 1 : 200; x < 8.6; i++) {
    if (chance(i, 60) < .16) { const h = .5 + .3 * chance(i, 61), pot = flat(new T.LatheGeometry([[0, 0], [.2, 0], [.26, h * .5], [.21, h], [.17, h]].map((p) => new T.Vector2(...p)), 32), {stuff: 'clay', colour: tints[i % 6]}, [x + .4, y, z + .2]); for (let k = 0; k < 4; k++) { const b = flat(new T.CylinderGeometry(.022, .022, 1, 8), {colour: '#c79a62'}, [(k - 1.5) * .07, h + .2, 0]); b.rotation.z = (1.5 - k) * .16; pot.add(b); } x += .9 + chance(i, 62); continue; }
    const w = .13 + .16 * chance(i, 63), h = .85 + .5 * chance(i, 64), b = flat(new T.BoxGeometry(w, h, .7), {colour: tints[chance(i, 65) * 6 | 0]}, [x + w / 2, y + h / 2, z]); flat(new T.BoxGeometry(w + .004, .05, .704), {colour: '#e3cf9d'}, [x + w / 2, y + h * .78, z]); if (chance(i, 66) < .1) { b.rotation.z = -.2; x += .16; } x += w + .012;
  }
  const lamp = flat(new T.SphereGeometry(.36, 32, 20), {stuff: 'clay', colour: '#ffb65e', glow: 2.6}, [-5.4, 4.6, -7.6]); lamp.castShadow = false; const glow = new T.PointLight('#ffb060', 26, 0, 2); glow.position.set(-5.4, 4.4, -6.6); all.add(glow);
  return all;
}

// ---- the camera's own work: laying moments over each other, then glass and film
const FLAT = 'out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const layer = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: FLAT, fragmentShader: `precision highp float;in vec2 u;out vec4 frag;${fragmentShader}`, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, {value}])), depthTest: false, depthWrite: false, ...more});
const ADD = `uniform sampler2D src,deep;uniform vec4 glass;uniform float part;void main(){vec3 c=min(texture(src,u).rgb,vec3(14.));float z=glass.x*glass.y/(glass.y-texture(deep,u).r*(glass.y-glass.x));frag=vec4(c,min(glass.z*abs(1./glass.w-1./z),90.))*part;}`;
// The moments leave gaps where the blur is wide: each point is spread a little, as wide as those gaps.
const FILL = `uniform sampler2D src;uniform vec2 res;uniform float gap;void main(){vec4 c=texture(src,u);float mine=c.a*gap;vec4 s=c;float w=1.;if(mine>.6)for(int i=1;i<22;i++){float r=sqrt(float(i)/22.)*mine,a=float(i)*2.399963;vec4 q=texture(src,u+vec2(cos(a),sin(a))*r/res);float k=smoothstep(0.,1.,q.a*gap/r);s+=q*k;w+=k;}frag=s/w;}`;
const FILM = `uniform sampler2D src;uniform vec2 res;uniform float time,expo,warm;
float speck(uvec2 c){uint h=c.x*2654435789u^c.y*3266489909u;h=(h^(h>>14))*2024237689u;return float((h^(h>>15))>>8)/16777216.;}
void main(){vec3 c=textureLod(src,u,0.).rgb,b=vec3(0);for(int l=3;l<8;l++){vec2 e=exp2(float(l))*.5/res;for(int k=0;k<4;k++)b+=max(textureLod(src,u+e*vec2((k&1)*2-1,(k>>1)*2-1),float(l)).rgb-.85,0.)*.25;}
  c=(c+b*vec3(.1,.075,.05))*expo*1.42*vec3(1.+.13*warm,1.,1.-.17*warm);vec2 v=(u-.5)*1.25;c*=1.-.42*dot(v,v);
  float y=dot(c,vec3(.25,.65,.1));c=mix(vec3(y),c,1.16);c=max(c,0.);vec3 k=pow(c,vec3(1.3));k=k*(1.+k*.16)/(k+.5);float t=dot(k,vec3(.25,.65,.1));k=mix(k,vec3(t),.3*smoothstep(.75,1.05,t));
  k+=mix(vec3(.004,.008,.014),vec3(.012,.004,-.01),smoothstep(0.,.6,t));c=pow(clamp(k,0.,1.),vec3(1./2.2));c+=(speck(uvec2(gl_FragCoord.xy)+uint(time*60.+.5)*7919u)-.5)*.02*(1.-.5*t);frag=vec4(c,1);}`;

async function start(scene) {
  const ask = new URLSearchParams(location.search), cv = document.getElementById('c'), W = cv.width, H = cv.height, told = {fps: 30, smear: 32, scale: 1, ...window.__hyperframes?.getVariables?.()};
  const scale = clamp(+(ask.get('scale') || told.scale) || 1, .1), SW = Math.round(W * scale), SH = Math.round(H * scale), fps = +(ask.get('fps') ?? told.fps), smear = +(ask.get('smear') ?? told.smear);
  let renderer; try { renderer = new THREE.WebGLRenderer({canvas: cv, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); } catch { throw new Error('This computer cannot draw the craft picture: make the solid version.'); }
  renderer.setSize(SW, SH, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const gl = renderer.getContext(), half = THREE.HalfFloatType, target = (o = {}) => new THREE.WebGLRenderTarget(SW, SH, {type: half, ...o});
  await Promise.all([...document.fonts].map((f) => f.load())); if (/\.animal\b/.test(scene.build)) scene.beast = (await import('./animal.js')).animal;
  const world = scene.world = new THREE.Scene(), make = tools(scene), things = scene.build(make, scene.colours) ?? {}; things.make = make; if (scene.room !== null) world.add(room(make, scene.room));
  const cam = new THREE.PerspectiveCamera(30, SW / SH, .05, 60), key = new THREE.SpotLight('#ffffff', 1, 0, .5, .7, 2), sky = new THREE.DirectionalLight('#ffffff', 1), back = new THREE.HemisphereLight('#000000', '#c79a72', 1); world.add(key, key.target, sky, sky.target, back); // back: what the table throws up again
  for (const [l, n] of [[key, 4096], [sky, 1536]]) { l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.normalBias = .004; l.shadow.bias = -.0003; l.shadow.radius = 3; }
  { // what shines on steel, beads and paint: a warm window and a cool one in a dark room
    const box = new THREE.Scene(), pane = (c, k, at, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...s), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide})); m.position.set(...at); m.lookAt(0, 0, 0); box.add(m); };
    box.background = new THREE.Color('#2a2c30'); pane('#ffe2b8', 9, [-4, 5, 3], [3, 2.4]); pane('#bcd4ff', 3, [5, 2, 3], [2, 4]); pane('#6b4a34', .8, [0, -4, 0], [14, 14]);
    const p = new THREE.PMREMGenerator(renderer); world.environment = p.fromScene(box, .03).texture; p.dispose();
  }
  const one = target({depthTexture: new THREE.DepthTexture(SW, SH, THREE.UnsignedIntType)}), sum = target({type: renderer.extensions.has('EXT_float_blend') ? THREE.FloatType : half, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter}), done = target({depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
  const add = layer(ADD, {src: one.texture, deep: one.depthTexture, glass: new THREE.Vector4(), part: 1}, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}), fill = layer(FILL, {src: sum.texture, res: new THREE.Vector2(SW, SH), gap: 1}, {}), film = layer(FILM, {src: done.texture, res: new THREE.Vector2(SW, SH), time: 0, expo: 1, warm: 0});
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), add), front = new THREE.Scene().add(quad), eye = new THREE.Camera(); quad.frustumCulled = false; renderer.autoClear = false;
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(front, eye); };
  const say = scene.words ? overlay(document.getElementById('root'), TIMING, scene.words, `"${scene.fonts?.[0]?.replace(/\.\w+$/, '') ?? 'sans-serif'}", sans-serif`, W, H) : () => {};

  const see = (t) => ({c: {lens: 3, blur: 1, exposure: 1, warm: 0, ...scene.camera(t)}, l: {at: [0, .6, 0], colour: '#ffe9cf', power: 3, soft: .5, cone: 32, sky: '#cfe0f5', fill: .8, ...scene.light(t)}});
  const COUNT = smear > 8 ? 47 : smear ? 19 : 7, disc = (i, step) => { const k = i * step % COUNT, r = Math.sqrt((k + .5) / COUNT), a = k * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; }; // a prime number, so every step reaches every place
  const shown = () => { let s = ''; world.traverseVisible((o) => { s += o.id + ','; }); return s; };
  // While the picture is open. Never over a cut: that would show a ghost of the other shot.
  const open = (t) => {
    if (!smear) return [t, t]; let a = Math.max(0, t - .25 / fps), b = t + .25 / fps;
    const list = (x) => { const {c, l} = see(x); return [c.eye, c.look, c.focus ?? c.look, c.lens, l.from, l.at, l.power].flat(); }, before = jump(a, t, list, 1e-4), after = jump(t, b, list, 1e-4); if (before) a = before[1]; if (after) b = after[0];
    scene.move(a, things); const was = shown(); scene.move(b, things); return was === shown() ? [a, b] : [t, t];
  };
  const aim = (c) => { cam.position.set(...c.eye); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.fov = 2 * Math.atan(H / Math.min(W, H) / c.lens) * 180 / Math.PI; };
  if (SIZING) return console.log('STAGE ' + JSON.stringify({sizes: sizes(world, cam, (t) => { scene.move(t, things); aim(see(t).c); cam.updateProjectionMatrix(); }, W, H)}));
  const v = Array.from({length: 4}, () => new THREE.Vector3());
  function drawAt(t) {
    const [a, b] = open(t); renderer.setClearColor(0, 0); renderer.setRenderTarget(sum); renderer.clear(); let last;
    for (let i = 0; i < COUNT; i++) {
      const x = a + (b - a) * (i + .5) / COUNT, {c, l} = see(x), [f, r, u, p] = v; if (i === 0 || a !== b) scene.move(x, things);
      aim(c); f.set(...c.look).sub(cam.position).normalize(); r.crossVectors(f, cam.up).normalize(); u.crossVectors(r, f);
      const focus = Math.max(.1, p.set(...(c.focus ?? c.look)).sub(cam.position).dot(f)), wide = .055 * c.blur, [lx, ly] = disc(i, 40); last = c;
      cam.near = Math.max(.02, focus * .05); cam.far = 60; cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements;
      cam.position.addScaledVector(r, lx * wide).addScaledVector(u, ly * wide); // the lens is wide: every moment looks through another part of it, at the same sharp distance
      e[8] = -e[0] * lx * wide / focus - ((.5 + i * .7548777) % 1 - .5) * 2 / SW; e[9] = -e[5] * ly * wide / focus - ((.5 + i * .5698403) % 1 - .5) * 2 / SH; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const at = V(l.at), away = V(l.from).sub(at), long = away.length(), [kx, ky] = disc(i, 17), across = away.clone().normalize().cross(V([.01, 1, .02])).normalize(), tall = across.clone().cross(away).normalize();
      key.color.set(l.colour); key.intensity = l.power * long * long; key.angle = l.cone * Math.PI / 180; key.target.position.copy(at); key.position.set(...l.from).addScaledVector(across, kx * l.soft).addScaledVector(tall, ky * l.soft); key.shadow.camera.near = long * .15; key.shadow.camera.far = long * 2.6;
      const [sx, sy] = disc(i, 29), sz = Math.sqrt(1 - sx * sx - sy * sy), s = sky.shadow.camera, reach = l.reach ?? 3.2; sky.target.position.set(c.look[0], c.look[1], c.look[2]); sky.position.set(sx, sz * .86 + sy * .5, sz * .5 - sy * .86).multiplyScalar(9).add(sky.target.position); // from everywhere above and in front
      sky.color.set(l.sky); sky.intensity = l.fill * 1.5; back.intensity = l.fill * .5; s.left = s.bottom = -reach; s.right = s.top = reach; s.near = 1; s.far = 18; s.updateProjectionMatrix(); world.environmentIntensity = .3 * l.fill;
      renderer.setRenderTarget(one); renderer.clear(); renderer.render(world, cam);
      add.uniforms.glass.value.set(cam.near, cam.far, e[5] * wide * SH / 2, focus); add.uniforms.part.value = 1 / COUNT; pass(add, sum);
    }
    if (a !== b) scene.move(t, things);
    fill.uniforms.gap.value = 1.9 / Math.sqrt(COUNT); pass(fill, done); Object.entries({time: t, expo: last.exposure, warm: last.warm}).forEach(([k, x]) => { film.uniforms[k].value = x; }); pass(film, null);
    if (gl.isContextLost()) document.documentElement.style.filter = 'brightness(0)'; // words over an empty picture would hide the loss from the check
    if (gl.isContextLost()) throw new Error('The graphics chip gave up on this picture: make the scene simpler, or make the solid version.');
    say(t);
  }
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let now = window.__hfThreeTime || 0; addEventListener('hf-seek', (e) => { now = e.detail.time; drawAt(now); }); drawAt(now); wait();
  if (ask.has('probe')) console.log('STAGE ' + JSON.stringify({took: ask.get('probe').split(',').map((t) => { const a = performance.now(); drawAt(+t); wait(); return performance.now() - a; })}));
}
const wrong = (e) => { console.log('STAGE ' + JSON.stringify({error: `${e.message}\n${e.stack}`})); globalThis.CRAFT.bad(e); };
globalThis.film = (scene) => { start(scene).then(globalThis.CRAFT.done, wrong); };
