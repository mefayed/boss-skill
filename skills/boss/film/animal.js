// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// A dog, a cat or a rabbit with real strands of fur, for films drawn with three. animal.md tells how to use it.
// The body is one soft surface round simple balls and rods. It is measured once, standing; bones move it after that.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], side = (p, s) => [p[0] * s, p[1], p[2]];
const flat = (v, n) => add(v, n, -dot(v, n)); // the part of v that lies on the skin
const hash = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
function noise(p, s) { // soft clouds, 0 to 1
  const [x, y, z] = p.map(Math.floor), [u, v, w] = p.map((a) => ease(0, 1, a - Math.floor(a))), at = (i, j, k) => hash(x + i, y + j, z + k, s);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

// Measures in metres, standing, for one side. head: the middle of the skull; the face is measured from there.
const KINDS = {
  dog: {
    colours: {coat: '#dda15e', patches: '#8a4a25', chest: '#fff0da', eyes: '#7d3f16', nose: '#17110f', inner: '#c98d78'},
    head: [0, .335, .135], skull: [.092, .082, .086], cheek: [.046, -.026, .026, .043], muzzle: [0, -.030, .082, .036, .026, .042], lobe: [.017, -.040, .100, .023, .018, .025], brow: [.036, .049, .060, .020, .010, .012],
    jaw: [-.063, .080, .024, .012, .034], hinge: [0, -.048, .016], nose: [-.020, .0205, .0150], eye: [.56, .15, .0225], pupil: [1.12, .58], lip: [[0, -.030], [0, -.0495], [.009, -.0535], [.024, -.0525], [.039, -.043], [.050, -.029]],
    chest: [.186, .060, .070, .078, .080], belly: [.180, -.020, .065, .066, .085], hips: [.182, -.090, .066, .070, .070], neck: [[.215, .062, .056], [.300, .115, .054]],
    front: [.050, .160, .066, .100, .052, .036, .062, .026], hind: [.054, .160, -.095, .098, -.066, .036, -.102, .026], thigh: [.034, .050, .046], paw: [.029, .021, .036], hindPaw: [.029, .021, .038],
    tail: [[.205, -.145, .021], [.246, -.182, .019], [.296, -.200, .016], [.340, -.192, .010]], collar: .245, step: .105, lift: .032, slant: 0, lid: .98, sit: [.098, -.078, .98],
    ears: {base: [.058, .060, -.008], tip: [.088, .112, -.004], balls: [[1, [.070, .080, -.008], [.026, .034, .012], [0, .25, -.55]], [2, [.090, .098, .008], [.028, .018, .011], [0, .35, -.35]], [2, [.104, .074, .022], [.023, .030, .008], [-.30, .45, .30]], [2, [.110, .050, .031], [.013, .022, .006], [-.30, .45, .25]]]},
    fur: {body: .028, chest: .038, leg: .015, paw: .008, head: .017, cheek: .027, muzzle: .0065, ear: .011, tail: .040},
  },
  cat: {
    colours: {coat: '#a9a39c', patches: '#4d4a4b', chest: '#fbf6ee', eyes: '#9c9a45', nose: '#c9767a', inner: '#e3b1a6'},
    head: [0, .262, .108], skull: [.071, .057, .062], cheek: [.036, -.015, .018, .032], muzzle: [0, -.020, .050, .022, .015, .018], lobe: [.0115, -.026, .058, .0155, .0115, .013], brow: [.030, .030, .046, .016, .008, .010],
    jaw: [-.040, .050, .014, .007, .018], hinge: [0, -.030, .012], nose: [-.0155, .0078, .0056], eye: [.56, .03, .0182], pupil: [1.30, .74], lip: [[0, -.021], [0, -.0315], [.006, -.0350], [.016, -.0340], [.026, -.0265]],
    chest: [.140, .052, .046, .052, .056], belly: [.138, -.020, .045, .048, .080], hips: [.142, -.085, .046, .052, .056], neck: [[.165, .058, .038], [.232, .096, .036]],
    front: [.034, .128, .058, .080, .046, .026, .054, .0165], hind: [.038, .128, -.088, .080, -.058, .026, -.096, .017], thigh: [.024, .042, .038], paw: [.0195, .0145, .026], hindPaw: [.0195, .0145, .030],
    tail: [[.160, -.130, .014], [.186, -.180, .0135], [.232, -.206, .013], [.282, -.202, .010]], collar: .184, step: .085, lift: .024, slant: .14, lid: .98, sit: [.070, -.066, 1.02],
    ears: {base: [.040, .040, -.006], tip: [.054, .076, -.006], balls: [[1, [.043, .050, -.006], [.029, .024, .009], [0, .30, -.30]], [1, [.050, .070, -.006], [.019, .024, .007], [0, .30, -.32]], [2, [.056, .090, -.006], [.0085, .018, .005], [0, .30, -.32]]]},
    fur: {body: .016, chest: .025, leg: .009, paw: .006, head: .010, cheek: .019, muzzle: .0045, ear: .007, tail: .024},
  },
  rabbit: {
    colours: {coat: '#c2a27e', patches: '#7d5f48', chest: '#fff8ec', eyes: '#4a2413', nose: '#d58f8a', inner: '#eab9ab'},
    head: [0, .172, .082], skull: [.051, .052, .056], cheek: [.027, -.016, .020, .029], muzzle: [0, -.014, .044, .025, .020, .020], lobe: [.0105, -.021, .054, .0140, .011, .012], brow: [.027, .028, .024, .013, .006, .011],
    jaw: [-.035, .044, .012, .006, .016], hinge: [0, -.026, .010], nose: [-.0095, .0068, .0048], eye: [.80, .16, .0160], pupil: [1.25, .80], lip: [[0, -.015], [0, -.0255], [.005, -.0295], [.012, -.0285], [.019, -.0225]],
    chest: [.088, .034, .046, .050, .048], belly: [.084, -.018, .056, .058, .062], hips: [.088, -.062, .062, .070, .062], neck: [[.105, .045, .034], [.145, .070, .034]],
    front: [.028, .078, .044, .050, .038, .018, .050, .014], hind: [.046, .074, -.066, .048, -.030, .018, -.078, .017], thigh: [.030, .046, .050], paw: [.015, .012, .022], hindPaw: [.018, .013, .040],
    tail: [[.080, -.124, .012], [.086, -.134, .018], [.092, -.140, .016], [.096, -.142, .010]], collar: .122, step: .115, lift: .02, slant: 0, lid: .98, sit: [.076, -.040, .78],
    ears: {base: [.017, .042, -.014], tip: [.030, .112, -.020], balls: [[1, [.021, .062, -.015], [.014, .032, .008], [0, .35, -.14]], [1, [.026, .092, -.018], [.0185, .036, .007], [0, .35, -.14]], [2, [.032, .130, -.022], [.0175, .040, .006], [0, .35, -.14]]]},
    fur: {body: .017, chest: .021, leg: .010, paw: .008, head: .010, cheek: .014, muzzle: .0055, ear: .0055, tail: .024},
  },
};

// ---- the skin: distance to the parts, then a net of triangles round them
const ball = (bone, o, r, fur, flow, tilt) => ({bone, o, r, fur, flow, turn: tilt && turnOf(tilt)});
const rod = (bone, o, to, r, s, fur, flow) => ({bone, o, v: sub(to, o), r, s, fur, flow});
function turnOf([x, y, z]) { // rows of the way back into a tilted ball
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [[c * e, a * f + b * d * e, b * f - a * d * e], [-c * f, a * e - b * d * f, b * e + a * d * f], [d, -b * c, a * c]];
}
function reach(q, x, y, z) {
  let a = x - q.o[0], b = y - q.o[1], c = z - q.o[2];
  if (q.v) { const v = q.v, t = clamp((a * v[0] + b * v[1] + c * v[2]) / (v[0] * v[0] + v[1] * v[1] + v[2] * v[2])); return Math.hypot(a - v[0] * t, b - v[1] * t, c - v[2] * t) - mix(q.r, q.s, t); }
  if (q.turn) { const [i, j, k] = q.turn, n = a * k[0] + b * k[1] + c * k[2], m = a * j[0] + b * j[1] + c * j[2]; a = a * i[0] + b * i[1] + c * i[2]; b = m; c = n; }
  const [u, v, w] = q.r, k = Math.hypot(a / u, b / v, c / w); return k < .02 ? -Math.min(u, v, w) : k * (k - 1) / Math.hypot(a / u / u, b / v / v, c / w / w);
}
const field = (piece) => (x, y, z) => { let s = 0; for (const q of piece.parts) s += Math.exp(-reach(q, x, y, z) / piece.soft); return -piece.soft * Math.log(s + 1e-30); };
const slope = (f, [x, y, z], e = .0008) => { const d = f(x, y, z); return unit([f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d]); };
const shoot = (f, from, way) => { let t = 0; for (let i = 0; i < 40; i++) t -= f(...add(from, way, t)) * .8; return add(from, way, t); }; // from inside to the skin
function net(f, piece, cell) { // one point in every cell the skin runs through, four of them make a face
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of piece.parts) for (const [o, r] of q.v ? [[q.o, q.r], [add(q.o, q.v), q.s]] : [[q.o, Math.max(...q.r)]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], o[i] - r - .02); hi[i] = Math.max(hi[i], o[i] + r + .02); }
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / cell) + 1), D = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(D.length).fill(-1), step = [1, n[0], n[0] * n[1]], P = [], I = [];
  for (let z = 0, i = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, i++) D[i] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const i = x + y * step[1] + z * step[2], at = (c) => D[i + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]], sum = [0, 0, 0]; let hits = 0;
    for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) if (!(c >> a & 1) && at(c) < 0 !== at(c | 1 << a) < 0) { const t = at(c) / (at(c) - at(c | 1 << a)); hits++; for (let b = 0; b < 3; b++) sum[b] += b === a ? t : c >> b & 1; }
    if (!hits) continue;
    let p = [x, y, z].map((v, b) => lo[b] + (v + sum[b] / hits) * cell); for (let k = 0; k < 2; k++) p = add(p, slope(f, p), -f(...p));
    id[i] = P.length; P.push(p);
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, v = [x, y, z]; if (!v[b] || !v[c] || D[i] < 0 === D[i + step[a]] < 0) continue; const q = [id[i], id[i - step[b]], id[i - step[b] - step[c]], id[i - step[c]]]; if (D[i] >= 0) q.reverse(); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  return {P, I};
}

// ---- the strands: light runs along a hair, glows through its tip, and never reaches its root
const HAIR_IN = `attribute vec2 blade; attribute vec4 comb, clump; uniform float wet, wide; varying float vUp, vLuck; varying vec3 vAlong;\n`;
const HAIR_PLACE = `#include <skinning_vertex>
  mat3 turned = mat3(skinMatrix); vec3 out_ = normalize(objectNormal), lie = turned * comb.xyz, heap = turned * clump.xyz * (1. + .5 * wet);
  float T = blade.x, L = comb.w * (1. - .12 * wet), up = mix(.70, .16, wet);
  transformed += L * (out_ * up * (T - .42 * T * T) + lie * (.42 * T + .50 * T * T)) + heap * T * T; transformed.y = max(transformed.y - L * .14 * T * T, .0006);
  vec3 along = L * (out_ * up * (1. - .84 * T) + lie * (.42 + T)) + heap * 2. * T; along.y -= L * .28 * T; vUp = T; vLuck = max(clump.w, 0.); vAlong = normalize(normalMatrix * along);`;
const HAIR_WIDE = `#include <project_vertex>
  float thick = max((clump.w < 0. ? .0004 : .00030 + .013 * comb.w) * wide * length(modelMatrix[0].xyz), -mvPosition.z / (projectionMatrix[1][1] * 1080.)); // never thinner than a pixel of a full HD picture
  mvPosition.xyz += normalize(cross(vAlong, mvPosition.xyz)) * blade.y * thick * (1. - T * T * .92); gl_Position = projectionMatrix * mvPosition;`;
const HAIR_LIGHT = `uniform float wet; varying float vUp, vLuck; varying vec3 vAlong;
  void furLight(const in IncidentLight l, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight r) {
    vec3 A = normalize(vAlong), D = l.direction, H = normalize(D + V); float al = dot(A, D), ah = dot(A, H), nl = dot(N, D), wrap = saturate((nl + .30) / 1.30);
    float shine = pow(sqrt(max(0., 1. - ah * ah)), mix(18., 70., wet)) * saturate(nl * 1.5 + .3) * vUp;
    float through = pow(saturate(.5 - .5 * dot(V, D)), 3.) * vUp * vUp * (1. - abs(dot(N, V)));
    r.directDiffuse += l.color * m.diffuseColor * RECIPROCAL_PI * (wrap * mix(1., sqrt(max(0., 1. - al * al)), .45) + through * 2.2);
    r.directSpecular += l.color * shine * (.030 + .10 * wet) * mix(vec3(1.), m.diffuseColor, .5);
  }
  #undef RE_Direct
  #define RE_Direct furLight\n`;
const HAIR_COLOUR = `#include <color_fragment>
  float grown = smoothstep(-.15, .75, vUp); diffuseColor.rgb = mix(diffuseColor.rgb * diffuseColor.rgb * .42, diffuseColor.rgb, grown) * (.86 + .28 * vLuck) * mix(1., .50, wet);`;
const EYE_IN = `uniform vec3 iris; uniform vec2 wideness; varying vec3 vBall;\n`;
const EYE_COLOUR = `#include <color_fragment>
  { vec3 b = normalize(vBall); float a = acos(clamp(b.z, -1., 1.)), round_ = atan(b.y, b.x), r = a / wideness.x;
    float thread = .82 + .18 * sin(round_ * 41. + 3. * sin(round_ * 7.)) * smoothstep(.45, .9, r);
    vec3 c = iris * thread * mix(.55, 2.1, smoothstep(.35, -.75, b.y + .25 * b.x)); // the light that fell in at the top comes out at the bottom
    c = mix(c, vec3(.006, .004, .004), 1. - smoothstep(wideness.y - .05, wideness.y + .07, a)); c *= 1. - .85 * smoothstep(.80, 1.0, r);
    diffuseColor.rgb = mix(c, vec3(.80, .74, .70) * mix(1., .35, smoothstep(1.1, 1.5, r)), smoothstep(.98, 1.05, r)) * mix(1., .40, smoothstep(.15, .85, b.y)); }`;
const EYE_SHINE = `#include <emissivemap_fragment>
  { vec3 n = normalize(vNormal); float big = 1. - smoothstep(.17, .205, distance(n, normalize(vec3(-.36, .42, .83)))), small = 1. - smoothstep(.055, .085, distance(n, normalize(vec3(.30, -.24, .92))));
    totalEmissiveRadiance += vec3(1., .985, .95) * (big * .95 + small * .45); }`;

export function animal(THREE, settings = {}) {
  const {kind = 'dog', fur = 1, seed = 7, collar} = settings, M = KINDS[kind];
  if (!M) throw new Error(`animal: kind is dog, cat or rabbit, not ${kind}`);
  const tint = Object.fromEntries(Object.entries(M.colours).map(([k, v]) => [k, new THREE.Color(settings[k] ?? v).toArray()]));
  const H = M.head, F = M.fur, at = {}, on = (p) => add(H, p), both = (f) => [1, -1].forEach((s) => f(s, s > 0 ? 'L' : 'R'));
  let luck = 0; const dice = () => hash(++luck, 17, 91, seed);

  // Where the bones turn, and the parts that hang on them. L is the animal's left, +x.
  const main = {soft: .0095 * H[1] / .3, parts: []}, ears = [], put = (...x) => main.parts.push(...x), deep = (m) => [m[2], m[3], m[4]];
  for (const b of ['hips', 'belly', 'chest']) { at[b] = [0, M[b][0], M[b][1]]; put(ball(b, at[b], deep(M[b]), b === 'chest' ? F.chest : F.body, b === 'chest' ? [0, -1, -.35] : [0, -.45, -1])); }
  at.neck = [0, M.neck[0][0], M.neck[0][1]]; at.head = add(H, [0, -.35 * M.skull[1], -.2 * M.skull[2]]); at.jaw = on(M.hinge);
  put(rod('neck', at.neck, [0, M.neck[1][0], M.neck[1][1]], M.neck[0][2], M.neck[1][2], F.chest, [0, -1, -.3]), ball('head', H, M.skull, F.head), ball('head', on(M.muzzle), M.muzzle.slice(3), F.muzzle), ball('jaw', on([0, M.jaw[0], M.jaw[1]]), deep(M.jaw), F.muzzle, [0, -.3, -1]));
  M.tail.forEach(([y, z, r], i) => { at[`tail${i}`] = [0, y, z]; if (i) put(rod(`tail${i - 1}`, at[`tail${i - 1}`], at[`tail${i}`], M.tail[i - 1][2], r, F.tail * (kind === 'rabbit' ? 1 : [.75, 1, 1.1][i - 1]), sub(at[`tail${i}`], at[`tail${i - 1}`]))); });
  both((s, S) => {
    const C = M.cheek, ear = {soft: .003, parts: []}; ears.push(ear);
    at[`cheek${S}`] = on(side(C, s)); at[`brow${S}`] = on(side(M.brow, s)); at[`lip${S}`] = on([M.lip.at(-1)[0] * s, M.lip.at(-1)[1], C[2]]); at[`ear${S}`] = on(side(M.ears.base, s)); at[`tip${S}`] = on(side(M.ears.tip, s));
    put(ball(`cheek${S}`, at[`cheek${S}`], [C[3], C[3], C[3]], F.cheek), ball('head', on(side(M.lobe, s)), M.lobe.slice(3), F.muzzle), ball(`brow${S}`, at[`brow${S}`], M.brow.slice(3), F.head * .7));
    for (const [n, o, r, [x, y, z]] of M.ears.balls) ear.parts.push(ball(n === 1 ? `ear${S}` : `tip${S}`, on(side(o, s)), r, F.ear, n === 2 && kind === 'dog' ? [0, -1, .1] : [.25 * s, 1, 0], [x, y * s, z * s]));
    for (const [name, m, paw] of [['front', M.front, M.paw], ['hind', M.hind, M.hindPaw]]) {
      const [x, y0, z0, y1, z1, y2, z2, r] = m, n = name + S, foot = [x * s, paw[1] + .002, z2 + paw[2] * .45];
      at[`${n}0`] = [x * s, y0, z0]; at[`${n}1`] = [x * s, y1, z1]; at[`${n}2`] = [x * s, y2, z2];
      put(ball(`${n}0`, add(at[`${n}0`], [-.12 * x * s, -.012, 0]), name === 'hind' ? M.thigh : [r * 1.15, r * 1.6, r * 1.35], F.leg * 1.25, [0, -1, -.4]), rod(`${n}0`, at[`${n}0`], at[`${n}1`], r * 1.15, r, F.leg, [0, -1, -.3]), rod(`${n}1`, at[`${n}1`], at[`${n}2`], r, r * .88, F.leg, [0, -1, -.15]), ball(`${n}2`, foot, paw, F.paw, [0, -.5, 1]));
    }
  });

  // Things that sit on the skin: eyes, nose, lips, collar.
  const skinOf = field(main), eyes = [], [turnOut, rise, R] = M.eye, noseAt = shoot(skinOf, on([0, M.nose[0], 0]), [0, 0, 1]);
  both((s) => { const way = unit([Math.sin(turnOut) * s, Math.sin(rise), Math.cos(turnOut)]); eyes.push(add(shoot(skinOf, on([0, 0, 0]), way), way, -.50 * R)); });
  const lipHalf = M.lip.map(([x, y]) => shoot(skinOf, on([x, y, 0]), [0, 0, 1])), smooth = (list, n, closed) => new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), closed).getPoints(n).map((p) => p.toArray());
  const lips = [smooth(lipHalf.slice(0, 2), 6), smooth([...lipHalf.slice(1).reverse().map((p) => side(p, -1)), ...lipHalf.slice(2)], 44)], neckMid = [0, M.collar, mix(M.neck[0][1], M.neck[1][1], .35)];
  const lipLine = lips.flat(), strap = collar && smooth(Array.from({length: 24}, (_, i) => { const a = i / 24 * TAU; return shoot(skinOf, neckMid, unit([Math.sin(a), -.50 * Math.cos(a), Math.cos(a)])); }), 72, true);
  const near = (list, p) => { let d = 9; for (const q of list) d = Math.min(d, far(p, q)); return d; };
  // The mouth: a cut along the lips makes the head two pieces, so the chin can drop. Above 0: the chin's side.
  const lipY = (x) => { const l = M.lip; let i = 2; while (i < l.length - 1 && x > l[i][0]) i++; return mix(l[i - 1][1], l[i][1], clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
  const chin = (x, y, z, wider = 0) => { const a = Math.abs(x), down = H[1] + lipY(a) - y; return Math.min(down, wall(x, y, z) + wider); }, wall = (x, y, z) => Math.min(lipEnd * 1.04 - Math.abs(x) - (H[1] + lipY(Math.abs(x)) - y) * .5, z - H[2] - M.hinge[2] * 1.4), lipEnd = M.lip.at(-1)[0];
  const chinPull = (p) => { const w = ease(0, .30, wall(...p) / lipEnd), rest = pullAt(main, p, .011 * H[1] / .3); let sum = 0; for (const [b, v] of rest) if (!/lip/.test(b)) { sum += v * w; rest.set(b, v * (1 - w)); } return rest.set('jaw', sum); }; // full in the middle, none at the corners: the cheeks stretch

  // The colours of the coat, with soft edges.
  const {coat, patches, chest, inner} = tint, dark = [.012, .008, .008];
  function paint(p, bone, n) {
    const h = sub(p, H).map((v, i) => v / M.skull[i]), k = noise(p.map((v) => v * 55 / (H[1] / .3)), seed) - .5, x = Math.abs(h[0]) + k * .22, isHead = /head|cheek|brow|lip/.test(bone); let c = coat;
    const over = (colour, amount) => { c = blend(c, colour, clamp(amount)); };
    if (kind === 'dog') {
      if (isHead) { over(patches, ease(.98, .72, Math.hypot(h[0] - .56, h[1] - .30, h[2] - .55) + k * .35)); over(chest, ease(.62, .44, x + .55 * ease(-.2, .9, h[1]) - .25 * ease(.6, 1.1, h[2]) * ease(.2, -.2, h[1])) * ease(-.1, .35, h[2])); }
      if (/hips|belly|tail0|hind.0/.test(bone)) over(patches, ease(.105, .080, Math.hypot(p[0] - .02, (p[1] - .245) * .9, p[2] + .055) + k * .03));
      if (/ear|tip/.test(bone)) over(patches, 1);
      if (/brow/.test(bone)) c = blend(coat, patches, .32);
      if (/tail2/.test(bone)) over(chest, ease(.305, .325, p[1] + k * .02));
    }
    if (kind === 'cat') {
      if (/hips|belly|chest|neck|0$/.test(bone) && !isHead) over(patches, ease(.15, .75, Math.sin(p[2] * 175 + Math.sin(p[1] * 60) * .9 + k * 3.2)) * ease(.085, .125, p[1]) * .85);
      if (/(front|hind).1|tail/.test(bone)) over(patches, ease(.1, .7, Math.sin((/tail/.test(bone) ? p[1] + p[2] * -.7 : p[1]) * 260 + k * 2)) * .85);
      if (/tail2/.test(bone)) over(patches, ease(.262, .275, p[1]));
      if (isHead) { over(patches, ease(.2, .8, Math.sin(h[0] * 15 + 1.57) + k) * ease(.45, .75, h[1]) * .85); over(patches, ease(.3, .8, Math.sin(h[1] * 13 + Math.abs(h[0]) * 3)) * ease(.72, .95, Math.abs(h[0])) * .7); }
      if (isHead) over(chest, ease(.50, .32, x + ease(-.25, .35, h[1]) * .5) * ease(.2, .6, h[2]));
    }
    if (kind === 'rabbit') {
      if (/ear|tip/.test(bone)) over(patches, ease(.105, .15, p[1] - H[1]) * .8);
      if (isHead) { over(patches, ease(.42, .15, x) * ease(-.1, .3, h[1]) * .45); over(chest, ease(1.75, 1.25, far(p, eyes[p[0] > 0 ? 0 : 1]) / R) * .8); over(chest, ease(-.18, -.42, h[1] + k * .3)); }
      if (/tail/.test(bone)) over(chest, 1);
    }
    if (/chest|neck|belly|front.0/.test(bone)) over(chest, ease(-.05, .40, (bone === 'belly' ? -.2 : n[2]) - .9 * n[1] - Math.abs(p[0]) * 9 + k * .5 - (kind === 'rabbit' ? .1 : 0)) * ease(-.2, 1, (p[1] - M.front[3]) / (M.front[1] - M.front[3]) + k * .5));
    if (/2$/.test(bone) || (kind !== 'rabbit' && /(front|hind).1/.test(bone))) over(chest, ease(.26, .16, p[1] / at.hips[1] + k * .1));
    if (/ear|tip/.test(bone)) over(inner, ease(.35, .75, n[2] * (bone.startsWith('tip') && kind === 'dog' ? -1 : 1)) * (kind === 'dog' ? .5 : .85));
    return c;
  }

  // All skin in one list: place, way out, colour, how long the fur is and which way it lies, bones.
  const names = [...Object.keys(at), 'lidL', 'lowL', 'lidR', 'lowR'], P = [], N = [], C = [], fluff = [], lies = [], bonesAt = [], pulls = [], I = [];
  const grow = (p, n, c, long, lie, pull) => { const top = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0); while (top.length < 4) top.push(['hips', 0]); P.push(p); N.push(n); C.push(c); fluff.push(long); lies.push(lie); bonesAt.push(top.map((b) => names.indexOf(b[0]))); pulls.push(top.map((b) => b[1] / sum)); };
  const pullAt = (piece, p, soft) => { const w = new Map(); for (const q of piece.parts) if (q.bone !== 'jaw') w.set(q.bone, (w.get(q.bone) ?? 0) + Math.exp(-Math.max(reach(q, ...p), -.02) / soft)); if (piece === main) both((s, S) => { const a = (p[0] * s - lipEnd) / (lipEnd * .33), b = (p[1] - H[1] - lipY(Math.abs(p[0]))) / (lipEnd * .24); w.set(`lip${S}`, p[2] > H[2] ? 5 * Math.exp(-a * a - b * b) : 0); }); return w; }; // the corners of the mouth have a bone of their own
  const shape = (piece, f, cell, only) => {
    const got = net(f, piece, cell * mix(1, H[1] / .335, .7)), base = P.length, isHead = !ears.includes(piece);
    for (const p of got.P) {
      const inside = isHead && skinOf(...p) < -.0018, n = slope(isHead && !inside ? skinOf : f, p), pull = only ? chinPull(p) : pullAt(piece, p, isHead ? .011 * H[1] / .3 : .006); let long = 0, all = 0, lie = [0, 0, 0], most = 0, bone;
      for (const q of piece.parts) { const w = Math.exp(-reach(q, ...p) / piece.soft); all += w; long += w * q.fur; lie = add(lie, q.flow ? unit(q.flow) : unit(sub(p, add(noseAt, [0, -.004, -.02]))), w); if (w > most) { most = w; bone = q.bone === 'jaw' ? 'head' : q.bone; } }
      long /= all; lie = unit(/tail/.test(bone) ? lie : flat(lie, n));
      eyes.forEach((e) => { const d = far(p, e) / R; lie = unit(flat(blend(lie, unit(sub(p, e)), ease(2.3, 1.25, d)), n)); long = d < .95 ? 0 : Math.min(long, mix(.0032, .03, ease(1.1, 3.2, d))); }); // fur grows away from the eye and stays short beside it
      if (isHead) long = inside ? 0 : Math.min(long, .0012 + near(lipLine, p) * .48);
      if (strap) long = Math.min(long, .001 + near(strap, p) * .75);
      const bare = inside && (only || wall(...p) > lipEnd * .22 || skinOf(...p) < -.0030) ? [.022, .003, .004] : blend(dark, paint(p, bone, n).map((v) => v * (.30 + .25 * v)), ease(.95, 1.40, near(eyes, p) / R));
      grow(p, n, bare, long, lie, pull);
    }
    for (const i of got.I) I.push(base + i);
  };
  const hollow = (sign, more, wider) => (...p) => { const s = skinOf(...p); return Math.max(s, sign * chin(...p, wider) - more + clamp((-s - .001) * .8, 0, lipEnd * .30)); }; // deeper in, the two pieces leave room for a mouth
  shape(main, hollow(1, .0008), .0056); shape({...main, parts: main.parts.filter((q) => q.bone === 'jaw' || (q.bone === 'head' && q.fur === F.muzzle))}, hollow(-1, .0014, .0022), .0036, true);
  ears.forEach((ear) => shape(ear, field(ear), .0034));
  const tube = (list, wideR, tallR, colour, closed, pullOf = (p) => pullAt(main, p, .011 * H[1] / .3)) => { // a band along the skin: lips and collar
    const base = P.length, n = 8;
    list.forEach((p, i) => { const a = list[closed ? (i + list.length - 2) % (list.length - 1) : Math.max(0, i - 1)], b = list[closed ? (i + 1) % (list.length - 1) : Math.min(list.length - 1, i + 1)], along = unit(sub(b, a)), out = slope(skinOf, p), up = unit([along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]]), pull = pullOf(p), end = !closed && (i === 0 || i === list.length - 1) ? .35 : 1;
      for (let j = 0; j < n; j++) { const c = Math.cos(j / n * TAU), s = Math.sin(j / n * TAU); grow(add(add(add(p, out, closed ? wideR * .8 : wideR * .6), out, c * wideR * end), up, s * tallR * end), unit(add([0, 0, 0].map((_, k) => out[k] * c / wideR), up, s / tallR)), colour, 0, along, pull); }
      if (i) for (let j = 0; j < n; j++) { const q = base + (i - 1) * n + j, r = base + (i - 1) * n + (j + 1) % n; I.push(q, r, q + n, r, r + n, q + n); } });
  };
  const thin = H[1] / .335 * .0011; lips.forEach((l) => tube(l, thin, thin, dark)); tube(lips[1].map((p) => add(p, [0, -thin * .6, 0])), thin * .9, thin * .9, dark, false, chinPull); if (strap) tube(strap, .0028, kind === 'dog' ? .0085 : .0055, new THREE.Color(collar).toArray(), true, () => new Map([['neck', 1]]));
  // Lids: half a ball over the eye that turns; fur on it, a dark edge.
  const lidR = 1.055 * R;
  both((s, S) => ['lid', 'low'].forEach((name, low) => {
    const e = eyes[s > 0 ? 0 : 1], pull = new Map([[name + S, 1]]), base = P.length, rows = 16, cols = 28, c = paint(add(e, [s * R * .5, low ? -R * 1.1 : R * 1.1, R * .4]), 'head', [0, 0, 1]); at[name + S] = e;
    for (let i = 0; i <= rows + 3; i++) for (let j = 0; j < cols; j++) {
      const roll = Math.max(0, i - rows), a = (Math.min(i, rows) / rows) * TAU / 4, b = j / cols * TAU, r = i > rows ? lidR - [0, .0, .035, .085][roll] * R : lidR, y = i > rows ? -[0, .035, .055, .03][roll] * R : Math.cos(a) * r, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], up = low ? -1 : 1;
      grow(add(e, [Math.sin(a) * Math.cos(b) * r, y * up, Math.sin(a) * Math.sin(b) * r]), [n[0], n[1] * up, n[2]], i >= rows ? dark : c.map((v) => v * .6), i >= rows || i < 2 ? 0 : F.muzzle * .55, unit(flat([0, up, 0], [n[0], n[1] * up, n[2]])), pull);
      if (i) { const q = base + (i - 1) * cols, k = (j + 1) % cols, w = [q + j, q + k, q + cols + j, q + k, q + cols + k, q + cols + j]; I.push(...(low ? w.reverse() : w)); }
    }
  }));

  // Strands: more of them where they are short, gathered in clumps, none two alike.
  const count = Math.round(mix(40000, 280000, clamp(fur)) * (kind === 'dog' ? 1 : .8)), cut = [0]; let sum = 0;
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], u = sub(P[b], P[a]), v = sub(P[c], P[a]), long = Math.max(fluff[a], fluff[b], fluff[c]); sum += long < .0011 ? 0 : size([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]) / (long + .006); cut.push(sum); }
  const root = new Float32Array(count * 3), wayOut = new Float32Array(count * 3), colour = new Float32Array(count * 3), comb = new Float32Array(count * 4), clump = new Float32Array(count * 4), who = new Uint16Array(count * 4), pull = new Float32Array(count * 4);
  let t = 0; const whiskers = kind === 'dog' ? 0 : 14;
  for (let i = 0; i < count; i++) {
    const goal = (i + dice()) / count * sum; while (cut[t + 1] < goal && t < cut.length - 2) t++;
    let u = dice(), v = dice(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const K = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], W = [1 - u - v, u, v], even = (list) => add(add(list[K[0]].map((x) => x * W[0]), list[K[1]], u), list[K[2]], v), main_ = K[W.indexOf(Math.max(...W))];
    let p = even(P), n = unit(even(N)), lie = even(lies), long = K.reduce((a, q, j) => a + fluff[q] * W[j], 0) / (K.reduce((a, q, j) => a + (fluff[q] ? W[j] : 0), 0) || 1) * (.62 + .55 * dice() + (dice() > .96 ? .25 : 0)), own = names[bonesAt[main_][0]], lid = /^(lid|low)/.test(own), c = lid ? C[K.find((q) => fluff[q])].map((x) => x / .6) : paint(p, own === 'jaw' ? 'head' : own, n), heap = [0, 0, 0];
    if (i < whiskers) { const s = i % 2 ? 1 : -1, y = (i >> 1) / (whiskers / 2); p = shoot(skinOf, on([s * M.lobe[0] * (1 + .35 * y), M.lobe[1] + .003 - .006 * y + .003 * dice(), 0]), [0, 0, 1]); n = unit([s * .9, .1, .5]); lie = unit([s, .30 - .5 * y, .05]); long = M.skull[0] * (.75 + .35 * dice()); c = [.9, .88, .84]; } else {
      const cell = .006 + long * .28, g = p.map((x) => Math.floor(x / cell)); let best = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const [x, y, z] = [g[0] + a, g[1] + b, g[2] + e], q = [(x + hash(x, y, z, seed + 1)) * cell, (y + hash(x, y, z, seed + 2)) * cell, (z + hash(x, y, z, seed + 3)) * cell], d = far(p, q); if (d < best) { best = d; heap = sub(q, p); } }
      heap = flat(heap, n).map((x) => x * .52 * ease(.003, .016, long)); lie = add(lie, [dice() - .5, dice() - .5, dice() - .5], .68); lie = unit(/tail/.test(own) ? lie : flat(lie, n)); c = c.map((x) => x * (.93 + .14 * dice()));
    }
    if ((near(eyes, p) < R * 1.09 && !lid) || size(sub(p, noseAt).map((x, j) => x / [M.nose[1], M.nose[2], M.nose[1]][j])) < .8 || (K.some((q) => !fluff[q]) && !lid && !/^(ear|tip)/.test(own) && skinOf(...p) < -.0020)) long = 0;
    if (own === 'tail2') { const end = at.tail3, way = unit(sub(end, at.tail2)), v = sub(end, p); heap = add(heap, flat(v, way), .50 * ease(.030, 0, dot(v, way))); } // the tail ends in a point
    const holds = new Map(); K.forEach((q, j) => bonesAt[q].forEach((b, m) => holds.set(b, (holds.get(b) ?? 0) + pulls[q][m] * W[j]))); const best = i < whiskers ? [[names.indexOf('head'), 1]] : [...holds].sort((a, b) => b[1] - a[1]).slice(0, 4), whole = best.reduce((a, b) => a + b[1], 0);
    // light that the body itself keeps away: under the chin, between the legs
    const hide = clamp(.45 + skinOf(...add(p, n, .03)) / .03 * .72, .3, 1);
    root.set(p, i * 3); wayOut.set(n, i * 3); colour.set(c.map((x) => x * mix(hide, 1, .25)), i * 3); comb.set([...lie, long], i * 4); clump.set([...heap, i < whiskers ? -1 : dice()], i * 4);
    best.forEach(([b, w], m) => { who[i * 4 + m] = b; pull[i * 4 + m] = w / whole; });
  }

  // ---- three's side: bones, meshes, materials
  const group = new THREE.Group(), V = (p) => new THREE.Vector3(...p), bone = Object.fromEntries(names.map((n) => [n, new THREE.Bone()])), Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  for (const n of names) { bone[n].position.set(...at[n]); group.add(bone[n]); }
  group.updateMatrixWorld(true); const bones = names.map((n) => bone[n]), skeleton = new THREE.Skeleton(bones), wet = {value: 0}, wide = {value: Math.sqrt(280000 / count * (kind === 'dog' ? 1 : .8))};
  const many = (T, list, n) => new THREE.BufferAttribute(new T(list.flat()), n), skinGeo = new THREE.BufferGeometry(), hairGeo = new THREE.InstancedBufferGeometry(), each = (a, n) => new THREE.InstancedBufferAttribute(a, n);
  for (const [n, a] of Object.entries({position: many(Float32Array, P, 3), normal: many(Float32Array, N, 3), color: many(Float32Array, C, 3), skinIndex: many(Uint16Array, bonesAt, 4), skinWeight: many(Float32Array, pulls, 4)})) skinGeo.setAttribute(n, a);
  for (const [n, a] of Object.entries({position: each(root, 3), normal: each(wayOut, 3), color: each(colour, 3), comb: each(comb, 4), clump: each(clump, 4), skinIndex: each(who, 4), skinWeight: each(pull, 4)})) hairGeo.setAttribute(n, a);
  hairGeo.setAttribute('blade', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, .3, -1, .3, 1, .65, -1, .65, 1, 1, 0]), 2)); skinGeo.setIndex(I); hairGeo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]); hairGeo.instanceCount = count;
  const hair = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, side: THREE.DoubleSide}), skin = new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .9, specularIntensity: .15, side: THREE.DoubleSide, shadowSide: THREE.BackSide}), wrap = (m, words) => { m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, words.uniforms); for (const [part, from, to] of words.text) sh[part] = sh[part].replace(from, () => to); }; m.customProgramCacheKey = () => words.key; };
  wrap(hair, {key: 'boss-fur', uniforms: {wet, wide}, text: [['vertexShader', '#include <common>', `#include <common>\n${HAIR_IN}`], ['vertexShader', '#include <skinning_vertex>', HAIR_PLACE], ['vertexShader', '#include <project_vertex>', HAIR_WIDE], ['fragmentShader', '#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${HAIR_LIGHT}`], ['fragmentShader', '#include <color_fragment>', HAIR_COLOUR],
    ['fragmentShader', '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); { vec3 A = normalize(vAlong), V = normalize(vViewPosition); normal = normalize(normal + .35 * normalize(V - A * dot(A, V))); }']]});
  wrap(skin, {key: 'boss-skin', text: [['fragmentShader', '#include <color_fragment>', '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(.022, .003, .004);']]}); // the skin from inside: only seen in an open mouth
  for (const [geo, material] of [[skinGeo, skin], [hairGeo, hair]]) { const m = new THREE.SkinnedMesh(geo, material); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = material === skin; group.add(m); }
  const wetLook = (color, more) => new THREE.MeshPhysicalMaterial({color: new THREE.Color(...color), roughness: .35, clearcoat: 1, clearcoatRoughness: .12, ...more}), fix = (n, geo, material, p) => { const m = new THREE.Mesh(geo, material); m.position.copy(V(sub(p, at[n]))); m.receiveShadow = true; bone[n].add(m); return m; };
  const eyeMat = wetLook([1, 1, 1], {roughness: .25, clearcoatRoughness: .25}); wrap(eyeMat, {key: 'boss-eye', uniforms: {iris: {value: tint.eyes}, wideness: {value: M.pupil}}, text: [['vertexShader', '#include <common>', '#include <common>\nvarying vec3 vBall;'], ['vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;'], ['fragmentShader', '#include <common>', `#include <common>\n${EYE_IN}`], ['fragmentShader', '#include <color_fragment>', EYE_COLOUR], ['fragmentShader', '#include <emissivemap_fragment>', EYE_SHINE]]});
  const eyeBall = new THREE.SphereGeometry(R, 48, 32), balls = eyes.map((e) => fix('head', eyeBall, eyeMat, e)), noseGeo = new THREE.SphereGeometry(1, 40, 28), np = noseGeo.attributes.position, [, nw, nh] = M.nose;
  for (let i = 0; i < np.count; i++) { let [x, y, z] = [np.getX(i), np.getY(i), np.getZ(i)]; const hole = Math.exp(-((Math.abs(x) - .47) ** 2 / .030 + (y + .18 - .25 * Math.abs(x)) ** 2 / .022)) * (z > 0), line = Math.exp(-(x * x) / .004) * ease(.2, -.4, y) * (z > 0); np.setXYZ(i, x * nw * mix(1.04, .62, ease(.35, -1, y)), y * nh, (z * .78 - hole * .42 - line * .10) * nh); }
  noseGeo.computeVertexNormals(); fix('head', noseGeo, wetLook(tint.nose, {roughness: .45, clearcoat: .8, clearcoatRoughness: .25}), add(noseAt, [0, 0, -.1 * nh]));
  const lipLow = Math.min(...M.lip.map((l) => l[1])), tongueAt = on([0, lipLow + lipEnd * .05, M.jaw[1] * .72]), tongue = fix('jaw', new THREE.SphereGeometry(1, 32, 20), wetLook([.80, .20, .22], {roughness: .5, clearcoat: .5}), tongueAt), tongueSize = [lipEnd * .48, lipEnd * .13, M.jaw[4] * .95];
  if (strap) fix('neck', new THREE.SphereGeometry(kind === 'dog' ? .0125 : .0085, 28, 20), new THREE.MeshStandardMaterial({color: '#e8b54a', metalness: 1, roughness: .28}), add(strap[0], [0, -.013, .005])).castShadow = true;
  const grip = new THREE.Group(); let held = 0; bone.head.add(grip);

  function pose(s = {}, before = s) {
    const {sit = 0, walk, tilt = 0, blink = 0, smile = 0, mouth = 0, tail, ears = 0, breathe = 0, paw = 0} = s, glad = clamp(smile), sad = clamp(-smile), hop = kind === 'rabbit', going = walk !== undefined, beat = going ? walk : 0, air = Math.sin(breathe * TAU * .38), swing = (k, late = 0) => going ? Math.sin(TAU * (k * beat - late)) : 0;
    wet.value = clamp(s.wet ?? 0);
    const set = (n, from, q) => { bone[n].quaternion.copy(q); if (from) bone[n].position.copy(V(sub(at[n], at[from])).applyQuaternion(bone[from].quaternion).add(bone[from].position)); }, turned = (n, p) => V(sub(p, at[n])).applyQuaternion(bone[n].quaternion).add(bone[n].position);
    const turnTo = (look, from) => { if (!look) return [0, 0]; const [x, y, z] = sub(look, from); return [clamp(Math.atan2(x, z), -1.25, 1.25), clamp(Math.atan2(y, Math.hypot(x, z)), -.7, .95)]; };
    // the body: hips first, then up the back. The head leads a turn, the chest follows with `before`.
    const [sitY, sitZ, lean] = M.sit, headAt = [0, mix(H[1], H[1] + .02, sit), mix(H[2], H[2] - .06, sit)], [yaw, pitch] = turnTo(s.look, headAt), [yaw0, pitch0] = turnTo(before.look, headAt), tilt0 = before.tilt ?? 0;
    const rock = hop ? swing(1) * .16 : 0, back = -lean * sit + rock, sway = going && !hop ? swing(1) : 0;
    bone.hips.position.set(sway * .004, mix(at.hips[1], sitY, sit) + (hop ? Math.max(0, swing(1, .1)) * .035 : swing(2, .1) * .005), mix(at.hips[2], sitZ, sit)); set('hips', null, Q(back * .72, sway * .05 + (tail === undefined ? 0 : Math.sin(TAU * tail) * .035), sway * .035));
    set('belly', 'hips', Q(back * .92, sway * .02, 0)); set('chest', 'belly', Q(back, yaw0 * .16 - sway * .05, -sway * .03)); bone.chest.scale.setScalar(1 + air * .012);
    const nod = going ? swing(hop ? 1 : 2, .22) * .035 : air * .006, down = sad * .16 + nod - pitch; set('neck', 'chest', Q(down * .35 - sit * .10, yaw * .45, 0)); set('head', 'neck', Q(down, yaw * .82, tilt + sway * .02));
    // legs: each paw has its place, the knee finds its own
    both((c, S) => ['front', 'hind'].forEach((name, hind) => {
      const n = name + S, [hip, knee, ankle] = [0, 1, 2].map((i) => at[n + i]), goal = V(ankle); let toe = 0, out = 0;
      if (going) { const u = (((hop ? beat + (hind ? .42 : 0) + (c > 0 ? .03 : 0) : beat + (hind ? 0 : .28) + (c > 0 ? 0 : .5)) % 1) + 1) % 1, on_ = hop ? .5 : .62, step = M.step; if (u < on_) goal.z += mix(.5, -.5, u / on_) * step; else { const v = (u - on_) / (1 - on_); goal.z += mix(-.5, .5, ease(0, 1, v)) * step; goal.y += Math.sin(v * TAU / 2) * M.lift; toe = Math.sin(v * TAU / 2) * mix(.9, -.1, v); } }
      if (hind) { goal.z = mix(goal.z, sitZ + (hop ? .010 : .060) * H[1] / .335, sit); goal.x += c * sit * .016; out = c * sit * .22; } else goal.z = mix(goal.z, M.chest[1] - .004 * sit, sit);
      if (!hind && c > 0 && paw) { goal.y += paw * at.chest[1] * .55; goal.z += paw * .055; toe = paw * .5; }
      const from = turned(hind ? 'hips' : 'chest', hip), a = far(hip, knee), b = far(knee, ankle), line = goal.clone().sub(from), d = clamp(line.length(), Math.abs(a - b) + .001, a + b - .0004), way = line.clone().normalize(), bend = new THREE.Vector3(0, 0, hind ? 1 : -1); bend.addScaledVector(way, -bend.dot(way)).normalize();
      const x = (a * a - b * b + d * d) / (2 * d), kneeAt = from.clone().addScaledVector(way, x).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - x * x))), swingTo = (p, q, p1, q1) => new THREE.Quaternion().setFromUnitVectors(V(unit(sub(q, p))), q1.clone().sub(p1).normalize());
      bone[`${n}0`].position.copy(from); set(`${n}0`, null, swingTo(hip, knee, from, kneeAt)); bone[`${n}1`].position.copy(kneeAt); set(`${n}1`, null, swingTo(knee, ankle, kneeAt, goal)); bone[`${n}2`].position.copy(goal); set(`${n}2`, null, Q(toe, out, 0));
    }));
    // face
    const h = bone.head.quaternion, face = (n, q, move) => { set(n, 'head', h.clone().multiply(q)); if (move) bone[n].position.add(V(move).applyQuaternion(h)); }, u = R / .0225, open = clamp(mouth) * (kind === 'dog' ? .42 : .32);
    set('jaw', 'head', h.clone().multiply(Q(Math.max(open, held)))); tongue.scale.set(...tongueSize); tongue.position.copy(V(sub(tongueAt, at.jaw))); const loll = kind === 'dog' ? clamp(mouth) * glad : 0; tongue.position.z += loll * .018; tongue.position.y -= loll * .004; tongue.rotation.x = loll * .30;
    const headBack = h.clone().invert(), goal = s.look && V(s.look);
    both((c, S) => {
      const e = eyes[c > 0 ? 0 : 1], ball_ = balls[c > 0 ? 0 : 1], rest = c * turnOut * .22; let gx = rest, gy = 0;
      if (goal) { const [x, y, z] = goal.clone().sub(turned('head', e)).applyQuaternion(headBack).toArray(); gx = clamp(Math.atan2(x, z), rest - .5, rest + .5); gy = clamp(Math.atan2(y, Math.hypot(x, z)), -.35, .35); }
      ball_.rotation.set(-gy, gx, 0, 'YXZ');
      const shut = clamp(blink), roll = c * (M.slant - sad * .34), yawLid = c * turnOut * .62, top = mix(mix(M.lid, M.lid * .6, Math.max(sad, glad * .12)) + gy * .45, -.30, shut), low = mix(mix(-.80, -.50, glad), -.34, shut);
      face(`lid${S}`, Q(0, yawLid, roll).multiply(Q(-top))); face(`low${S}`, Q(0, yawLid, 0).multiply(Q(-low)));
      face(`brow${S}`, Q(0, 0, -c * (.12 + sad * .45)), [-c * .003 * sad * u, (.0035 * sad + .003 * glad) * u - shut * .002 * u, .001 * sad]);
      face(`cheek${S}`, Q(), [c * .003 * glad * u, (.006 * glad - .003 * sad) * u, -.002 * glad]); face(`lip${S}`, Q(), [c * (.004 * glad - .002 * sad) * u, (.006 * glad - .009 * sad) * u - (M.lip.at(-1)[1] - lipLow) * .7 * sad, -.002 * glad * u]);
      // ears: up when keen, back and low when sad, and late in every move
      const lag = clamp((yaw - yaw0) * 1.1 + (tilt0 - tilt) * .8, -.5, .5), nodLag = clamp((pitch - pitch0) * 1.1, -.5, .5) + swing(hop ? 1 : 2, .38) * (hop ? .16 : .10), low_ = clamp(sad - ears, -1, 1), back_ = low_ * (kind === 'dog' ? .35 : hop ? 1.05 : .55), out = low_ * (hop ? .15 : .42) + glad * .10;
      face(`ear${S}`, Q(-back_ + nodLag * .35, 0, -c * out + lag * .35)); set(`tip${S}`, `ear${S}`, bone[`ear${S}`].quaternion.clone().multiply(Q(nodLag * .9, 0, lag * .9 - c * (hop ? low_ * .2 : 0))));
    });
    // tail: the wag runs along it, so the tip comes last
    let low = 0, round = bone.hips.rotation.y; for (let i = 0; i < 3; i++) { const wag = tail === undefined ? swing(1, .1 + i * .08) * .12 : Math.sin(TAU * tail - i * .8) * (hop ? .12 : .34), droop = hop ? 0 : sad * (1 - sit) * [.75, .55, .3][i] + sit * (kind === 'cat' ? [1.0, .06, .60][i] : .25); low += droop; round += wag + (kind === 'cat' ? sit * [.5, .7, .8][i] : 0); set(`tail${i}`, i ? `tail${i - 1}` : 'hips', Q(-low, round, 0)); }
    set('tail3', 'tail2', bone.tail2.quaternion);
  }
  // The point between the teeth is the origin of the thing, its x axis runs across the mouth.
  function hold(thing, thick = .02) {
    grip.clear(); held = 0; if (!thing) return;
    const z = Math.min(lipHalf[4][2] + thick / 2 + .003, lipHalf[1][2] - thick * .3) - H[2], y = lipLow - thick / 2; grip.position.copy(V(sub(on([0, y, z]), at.head))); grip.add(thing); held = Math.atan2(thick + M.lip[1][1] - lipLow, z - M.hinge[2]);
  }
  pose();
  return {group, pose, hold, stride: M.step / (kind === 'rabbit' ? .5 : .62)};
}
