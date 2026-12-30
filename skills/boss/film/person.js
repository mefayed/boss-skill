// A person for a film: person('ann', {settings}) gives {code, look(pose), ball(n), body}. people.md says how to use it.
// Every pose is written for one plain man of 1.78 m, in metres, facing +z, his left at +x; the function fits it to any body. Only the names in the last line leave this file, and a scene may still take them for itself.
{
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (v) => v.map((x) => x / Math.hypot(...v));
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const world = (v, at, turn) => { const c = Math.cos(turn), z = Math.sin(turn); return add([c * v[0] + z * v[2], v[1], -z * v[0] + c * v[2]], at); };
const local = (v, at, turn) => world(add(v, at, -1), [0, 0, 0], -turn);
const hand = (F, N) => { const f = norm(F); return [f, norm(add(N, f, -dot3(N, f)))]; }; // fingers point along F, the palm looks along N
// two bones: the joint between a and b, bent towards f
const joint = (a, b, la, lb, f) => {
  const v = add(b, a, -1), D = Math.min(Math.hypot(...v), (la + lb) * .999), k = (la * la - lb * lb + D * D) / (2 * D), x2 = la * la - k * k, s = ((la + lb) / .87) ** 2, h = Math.sqrt((x2 + Math.hypot(x2, .0016 * s)) / 2 + .0002 * s), u = norm(v); // never quite straight, so an elbow does not snap
  const n = norm(add(f, u, -dot3(f, u)));
  return a.map((x, i) => x + u[i] * k + n[i] * h);
};
// metres: thigh, shin, shoe (1 is a man's), T hip to shoulder, S half the shoulders, half the hips, upper arm, forearm, hand, eyes above the shoulders, unit (half a head), thickness of arm and leg
const BODY = {
  adult: {thigh: .375, shin: .36, shoe: 1.08, T: .42, S: .170, hip: .082, up: .27, fore: .25, hand: .195, eyes: .250, unit: .168, arm: .052, leg: .080},
  old: {thigh: .35, shin: .335, shoe: 1.05, T: .405, S: .160, hip: .084, up: .265, fore: .245, hand: .195, eyes: .235, unit: .168, arm: .050, leg: .078},
  child: {thigh: .21, shin: .20, shoe: .70, T: .275, S: .108, hip: .055, up: .175, fore: .16, hand: .125, eyes: .19, unit: .150, arm: .037, leg: .055},
};
const num = (x) => (+x).toFixed(5), vec = (...x) => `vec3(${x.flat().map(num).join(',')})`, rgb = (hex) => vec([1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2));
// shader words that all people share: once in the hero's text, before their code
const PERSON_WORDS = `
vec3 pq,pw; // where on its own part a person was met: pq in the part's own place, pw for the grain
#define PART(e,i,q,w) {float e_=(e);if(e_<d){d=e_;id=i;pq=q;pw=w;}}
#define HOLD(e) {float e_=(e);if(e_<d){d=e_;id=-1;}}
float cone(vec3 p,vec3 a,vec3 b,float r,float s){vec3 v=b-a;float t=sat(dot(p-a,v)/dot(v,v));return length(p-a-v*t)-mix(r,s,t);}
float curtain(vec3 p,vec3 a,vec3 b,float r,float flare){vec2 v=b.xz-a.xz;float t=sat(dot(p.xz-a.xz,v)/(dot(v,v)+.002));vec3 c=p-mix(a,b,t);return length(vec3(c.x,max(c.y,0.),c.z))-r-flare*max(-c.y,0.);} // cloth that hangs from a bone
float bell(float x,float w){x/=w;return exp(-x*x);}
vec3 along(vec3 v,vec3 x,vec3 y){return vec3(dot(v,x),dot(v,y),dot(v,cross(x,y)));}
// how far a face is from its smile: x and y on the face, how much it smiles
float grinY(float x,float sm){return -.60-.02*sm+(.25+.85*sm)*x*x;}
float mouthGap(vec2 m,float g,float open){return max(max(m.y-g,g-.25*open*(1.-m.x*m.x*13.)-m.y),abs(m.x)-.28);}
// a hand 1 long, the wrist at 0, fingers along y, the palm looks along z, the thumb at +x
float handOf(vec3 h,float curl,float spread,out float nail){
  float a=rbox(h-vec3(-.005,.25,0),vec3(.19-.06*sat(.30-h.y),.225,.068),.062);a=join(a,ball(h-vec3(.115,.20,.045),vec3(.095,.17,.075)),.07);a=join(a,cone(h*vec3(1.,1.,1.2),vec3(0,-.12,0),vec3(0,.08,0),.112,.122),.10);nail=9.;
  for(int i=0;i<4;i++){float x=float(i)-1.5,s=i==0?.74:i==1?.95:i==2?1.:.90;vec3 q=h-vec3(x*.108,.465-.020*x*x,.0);q.xy=turn(-x*(.05*(1.-curl)+spread*.22))*q.xy;
    float c=curl*(1.+.08*x);q.yz=turn(c*.75)*q.yz;float f=capsule(q,vec3(0),vec3(0,.24*s,0),.058);q.y-=.24*s;q.yz=turn(c*1.35)*q.yz;f=join(f,capsule(q,vec3(0),vec3(0,.16*s,0),.0545),.02);
    q.y-=.16*s;q.yz=turn(c*.8)*q.yz;f=join(f,capsule(q,vec3(0),vec3(0,.095*s,0),.050),.02);nail=min(nail,ball(q-vec3(0,.095*s,-.0394),vec3(.0336,.044,.0174)));a=join(a,f,.022);}
  float o=.4*spread;vec3 t1=vec3(.25+.03*o,.24,.085),t2=mix(vec3(.31+.13*o,.44-.05*o,.10),vec3(.19,.41,.20),sat(curl*1.3));return join(a,join(cone(h,vec3(.12,.07,.04),t1,.0725,.0667),cone(h,t1,t2,.065,.052),.03),.05);}
float footOf(vec3 f,float side,out float nail){f.x*=side; // side 1: the big toe towards +x
  float s=join(ball(f-vec3(0,-.004,-.045),vec3(.026,.028,.030)),ball(f-vec3(0,-.008,.012),vec3(.027,.020,.062)),.03);s=join(s,ball(f-vec3(.001,-.015,.062),vec3(.034,.015,.030)),.025);s=join(s,capsule(f,vec3(0,.01,-.030),vec3(0,.035,-.034),.023),.03);nail=9.;
  for(int i=0;i<5;i++){float x=float(i),r=i==0?.0105:.0078-.0005*x;vec3 t=f-vec3(.022-.0128*x-(i==0?0.:.003),-.020,.096-.0045*x*x*.55-(i==0?0.:.002));s=join(s,min(ball(t+vec3(0,0,.010),vec3(r*.92,r*.9,.018)),length(t)-r),.004);nail=min(nail,ball(t-vec3(0,r*.72,.003),vec3(r*.62,r*.35,r*.75)));}
  return max(s,-.031-f.y);}
`;
const person = (id, settings) => {
  const w = {age: 'adult', build: 1, soft: false, skin: '#a8765a', hair: '#1d1412', head: 'short', cover: '#232b3a', face: 'none', top: 'shirt', shirt: '#6f9cc4', legs: '#232b3a', tie: null, apron: null, feet: 'shoes', from: 100, onChest: '', onHead: '', inHand: '', ...settings};
  const kid = w.age === 'child', old = w.age === 'old', soft = kid || w.soft, robe = w.top === 'robe', long_ = w.head === 'long', b = {...BODY[w.age]};
  if (w.soft && !kid) { b.S *= .90; b.arm *= .90; b.hand *= .93; b.hip *= 1.05; }
  const {T, S, unit: U, arm: A, leg: L} = b, n = num, u = (name) => id + name, P = (i) => w.from + i, leg = (b.thigh + b.shin) / .87, reach = (b.up + b.fore) / .562;
  const eye = soft ? {x: .34, z: .56, R: kid ? .275 : .262} : {x: .325, z: .575, R: .232};

  // ---- the pose becomes numbers for the shader
  const STAND = {at: [0, 0, 0], turn: 0, hip: [.95, 0], sway: 0, lean: 0, twist: 0, roll: 0, FL: [.10, .085, .02], FR: [-.10, .085, -.02], pitch: [0, 0], kneeL: [.1, 0, 1], kneeR: [-.1, 0, 1], WL: [.25, .88, .05], WR: [-.25, .88, .05], HL: hand([.02, -1, .12], [-1, 0, 0]), HR: hand([-.02, -1, .12], [1, 0, 0]), EL: [.3, 0, -1], ER: [-.3, 0, -1], curl: [.35, .35], spread: [0, 0], head: null, look: null, blink: 0, smile: .4, brow: .3, open: 0};
  const look = (pose) => {
    const o = {...STAND, ...pose}, spin = (v) => { let [x, y, z] = v; [x, z] = [Math.cos(o.twist) * x + Math.sin(o.twist) * z, -Math.sin(o.twist) * x + Math.cos(o.twist) * z]; [x, y] = [Math.cos(o.roll) * x - Math.sin(o.roll) * y, Math.sin(o.roll) * x + Math.cos(o.roll) * y]; return [x, Math.cos(o.lean) * y - Math.sin(o.lean) * z, Math.sin(o.lean) * y + Math.cos(o.lean) * z]; };
    const hip = [o.sway * leg, .085 * b.shoe + (o.hip[0] - .085) * leg, o.hip[1] * leg], up = (v) => add(hip, spin(v)), sh = (k) => up([k * S, T, -.01]), was = (k) => add([o.sway, ...o.hip], spin([k * .185, .445, -.01]));
    const foot = (f) => [f[0] * b.hip / .09, f[1] * b.shoe, f[2] * leg], FL = foot(o.FL), FR = foot(o.FR), KL = joint(add(hip, [b.hip, 0, 0]), FL, b.thigh, b.shin, o.kneeL), KR = joint(add(hip, [-b.hip, 0, 0]), FR, b.thigh, b.shin, o.kneeR);
    // a wrist: where the pose has it, at a point of the place, or on the own knee; never farther than the arm is long
    const wrist = (h, k) => h.wrist ? local(h.wrist, o.at, o.turn) : h.knee ? add(k > 0 ? KL : KR, h.knee, leg) : add(sh(k), add(h, was(k), -1), reach);
    const far = (s, x) => { const v = add(x, s, -1), l = Math.hypot(...v), m = (b.up + b.fore) * .995; return l > m ? add(s, v, m / l) : x; };
    const SL = sh(1), SR = sh(-1), WL = far(SL, wrist(o.WL, 1)), WR = far(SR, wrist(o.WR, -1)), root = up([0, T + .01, -.02]), nape = add(root, spin([0, b.eyes * .45, 0]));
    // where to look: the head turns most of the way by itself, unless the pose says how; both eyes then meet at the point
    const point = o.look && local(o.look, o.at, o.turn), limit = (x, m) => Math.max(-m, Math.min(m, x));
    const to = point && add(point, add(nape, [0, b.eyes * .55, 0]), -1), [yaw, down, tilt] = o.head ?? (to ? [limit(Math.atan2(to[0], to[2]) * .6, 1), limit(-Math.atan2(to[1], Math.hypot(to[0], to[2])) * .7, .5), 0] : [0, 0, 0]);
    const turnHead = (v) => { let [x, y, z] = v; [x, y] = [Math.cos(tilt) * x - Math.sin(tilt) * y, Math.sin(tilt) * x + Math.cos(tilt) * y]; [y, z] = [Math.cos(down) * y - Math.sin(down) * z, Math.sin(down) * y + Math.cos(down) * z]; return [Math.cos(yaw) * x + Math.sin(yaw) * z, y, -Math.sin(yaw) * x + Math.cos(yaw) * z]; };
    const H = add(nape, turnHead([0, b.eyes * .55 - .01, .16 * U])), axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(turnHead);
    const gaze = (k) => { if (!point) return [0, 0]; const v = add(point, add(H, turnHead([k * eye.x * U, 0, eye.z * U])), -1), [x, y, z] = axes.map((a) => dot3(a, v)); return [limit(Math.atan2(x, z), .5), limit(Math.atan2(y, Math.hypot(x, z)), .42)]; };
    const all = {At: o.at, Turn: [Math.cos(o.turn), Math.sin(o.turn)], P: hip, X: spin([1, 0, 0]), Y: spin([0, 1, 0]), N: root, H, HX: axes[0], HY: axes[1], SL, SR, EL: joint(SL, WL, b.up, b.fore, o.EL), ER: joint(SR, WR, b.up, b.fore, o.ER), WL, WR, KL, KR, FL, FR, Pitch: o.pitch, HLF: o.HL[0], HLN: o.HL[1], HRF: o.HR[0], HRN: o.HR[1], Hand: [...o.curl, ...o.spread], Gaze: [...gaze(1), ...gaze(-1)], Face: [o.blink, o.smile, o.brow, o.open]};
    const pts = [H, WL, WR, all.EL, all.ER, FL, FR, KL, KR, hip], mid = [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2);
    all.Ball = [...mid, Math.max(...pts.map((p, i) => Math.hypot(...add(p, mid, -1)) + (i ? .21 : 1.75 * U)))]; // a ball that holds all of the person
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [id + k, v]));
  };
  const ball = (m) => [...world(m[id + 'Ball'].slice(0, 3), m[id + 'At'], Math.atan2(m[id + 'Turn'][1], m[id + 'Turn'][0])), m[id + 'Ball'][3]];

  // ---- the head, in its own units: 1 is half its height, 0 lies between the eyes, m is f with both halves laid on one
  const SKULL = [0, .26, -.08, .90, .84, .90], c0 = vec(SKULL.slice(0, 3)), r0 = vec(SKULL.slice(3)), CAP = .585;
  const lidEdges = (sm, blink) => `x_=e.x/R,up=R*(${soft ? '.62-.56*x_*x_+.10*x_' : `${old ? '.44' : '.52'}-.46*x_*x_+.08*x_`}),lo=-R*(.60-.50*x_*x_-.16*${sm});up=mix(up,lo+.02*R,${blink});`;
  const shape = `s=ball(f-${c0},${r0});s=join(s,ball(f-vec3(0,${soft ? '-.40,.15),vec3(.62,.50,.58)' : '-.45,.14),vec3(.65,.57,.61)'}),.42);${soft ? '' : 's=join(s,ball(f-vec3(0,-.86,.42),vec3(.27,.17,.22)),.28);'}
      s=join(s,ball(m-vec3(.36,-.30+.03*sm,.44),vec3(.27,.21,.24)),.30);s=join(s,capsule(m,vec3(.0,.25,.75),vec3(.44,.26,.60),.05),.22);s=cut(s,ball(m-vec3(.32,.0,1.),vec3(.23,.17,.24)),.24);`;
  const ear = w.head === 'ghutra' || w.head === 'scarf' ? '' : `{vec3 a=m-vec3(.865,-.13,-.06);a.xz=turn(.52)*a.xz;a.yz=turn(.16)*a.yz;a/=${kid ? '.98' : '1.05'};float l=length(vec2(a.y/(.255+.10*a.y),a.z/.165)),o=ball(a,vec3(.062,.255,.160));o=cut(o,ball(a-vec3(.062,.015,.02),vec3(.060,.170,.100)),.025);
      o=join(o,length(vec2((l-.86)*.17,a.x-.036))-.026,.03);o=join(o,capsule(a,vec3(.022,.09,-.055),vec3(.020,-.09,-.045),.018),.03);o=join(o,ball(a-vec3(.030,-.02,.105),vec3(.028,.050,.032)),.03);s=join(s,o,.05);}`; // rim, inner fold, the small flap in front, lobe
  const eyes = `vec3 e=m-${vec(eye.x, 0, eye.z)};float R=${n(eye.R)},${lidEdges('sm', 'blink')}
      PART((length(e)-R)*${n(U)},${P(3)},vec3(e.x*sign(f.x),e.yz)/R,f)
      s=join(s,max(length(e)-R*1.10,-max(max(e.y-up,lo-e.y),-e.z)),.045);`;
  const nose = soft ? `s=join(s,ball(f-vec3(0,-.25,.80),vec3(.095,.080,.10)),.10);` : `s=join(s,cone(f,vec3(0,.10,.75),vec3(0,-.26,.89),.055,.095),.15);s=join(s,ball(f-vec3(0,-.29,.905),vec3(.135,.112,.120)),.08);s=join(s,ball(m-vec3(.110,-.325,.835),vec3(.075,.066,.085)),.06);`;
  const mouth = `float g=grinY(m.x,sm),gap=mouthGap(f.xy,g,open),front=step(.2,f.z),low=g-.25*open*(1.-m.x*m.x*13.)-.062;
      s+=.035*front*smoothstep(.36,.20,m.x)*bell(f.y-g,.022)-.020*front*smoothstep(.24,.06,m.x)*bell(f.y-low,.045);s=cut(s,max(gap,.50-f.z),.018);
      if(open>.01){PART(max(gap+.004,max(g-.062-f.y,abs(f.z-.60+.5*m.x*m.x)-.05))*${n(U * .8)},${P(16)},f,f) PART(max(gap,ball(f-vec3(0,-.83,.48),vec3(.15,.085,.13)))*${n(U * .8)},${P(11)},f,f)}`;
  const lines = !old ? '' : `s+=front*(.014*bell(f.y-.50-.05*cos(f.x*7.),.018)*smoothstep(.42,.2,m.x)+.012*bell(f.y-.60-.04*cos(f.x*6.),.018)*smoothstep(.38,.2,m.x)+.016*bell(seg(m.xy,vec2(.20,-.36),vec2(.36,-.58)),.022)+.010*bell(seg(m.xy,vec2(.22,-.24),vec2(.46,-.20)),.020));`; // an old face: brow, cheeks, under the eyes
  const beard = `float ${u('Beard')}(vec3 m){${w.face === 'beard' ? `float g=grinY(m.x,${u('Face')}.y);return max(max(min(m.y-mix(-.50,-.10,smoothstep(.24,.66,m.x)),max(abs(m.y+.475+.15*m.x)-.060,m.x-.33)),(1.-length(vec2(m.x/.27,(m.y-g+.055+.12*${u('Face')}.w)/(.060+.13*${u('Face')}.w))))*.13),.24-m.z);` : 'return 9.;'}}\n`;
  const faceHair = {beard: `s-=.065*smoothstep(.012,-.03,${u('Beard')}(m));`}[w.face] ?? '';
  const moustache = w.face !== 'moustache' ? '' : `{vec3 k=m-vec3(0,.02*sm,0);float o=join(cone(k,vec3(.050,-.455,.835),vec3(.19,-.495,.775),.058,.052),cone(k,vec3(.19,-.495,.775),vec3(.345,-.470,.640),.052,.013),.05);if(fine)o+=.010*(noise(vec3(k.x*8.,k.y*34.+k.x*20.,2.))-.5);PART(o*${n(U * .8)},${P(4)},k,f)}`;
  const brows = `{vec3 k=m-vec3(0,.04*brow${old ? '-.01' : ''},0);float o=join(cone(k,vec3(.150,${soft ? '.338' : '.315'},.835),vec3(.33,.350,.790),${soft ? '.024,.027' : '.034,.037'}),cone(k,vec3(.33,.350,.790),vec3(.53,.255,.665),${soft ? '.027' : '.037'},.010),.03);if(fine)o+=.008*(noise(vec3(k.x*30.-k.y*30.,k.y*9.,1.))-.5);PART(o*${n(U * .8)},${P(4)},k,f)}`;
  // hair that lies close: a shell on the bare skull inside a drawn edge, with room for the ear
  const close = (edge, thick = .036) => `{float ha=both(bare-${num(thick)},${edge},${num(thick * 1.2)});ha=cut(ha,ball(m-vec3(.90,-.13,-.04),vec3(.20,.285,.205)),.03);if(fine)ha+=.006*(noise(vec3(f.x*30.,f.y*9.,f.z*30.))-.5);PART(ha*${n(U * .8)},${P(4)},f,f)}`;
  const HEAD = {
    none: '',
    bald: close(`max(both(max(m.z-.05+.45*m.y,m.z+.10),m.y-.30,.25),-.36-m.y)-.012*sin(atan(m.z,m.y)*13.)`, .075),
    cap: `${close(`max(m.z-.17,-.42-m.y+.22*smoothstep(-.20,-.05,m.z))`)}
      {vec3 c=f-vec3(0,${n(CAP)},-.08);c.yz=turn(-.12)*c.yz;vec3 r=${r0}*vec3(1.05,1.04,1.04)+.025;float cr=max(ball(c-vec3(0,${n(.26 - CAP + .12)},0),r),-.035-c.y),cr0=cr,an=atan(c.x,c.z);
      if(fine)cr+=.007*smoothstep(.045,.0,abs(sin(an*3.)))*step(.13,c.y)-.008*smoothstep(.012,.0,abs(c.y-.13))-.004*smoothstep(.13,.12,c.y);PART(cr*${n(U * .85)},${P(9)},c,c)
      float k=${n(Math.sqrt(1 - ((CAP - .26) / .84) ** 2))},rx=r.x*k,rz=r.z*k,y=c.y-.02+.24*max(c.z-rz*.8,0.)+.26*c.x*c.x/rx,pe=max(max(abs(y)-.024,(length(vec2(c.x/(rx*.93),(c.z-rz*.62)/(rz*.78)))-1.)*rx*.6),rz*.45-c.z);PART((pe-.012)*${n(U * .7)},${P(9)},c,c)
      ${w.onHead}}`,
    ghutra: `{float an=atan(f.x,f.z),fy=f.y;vec3 r=${r0}+.055;float cl=ball(f-${c0},r),fl=smoothstep(.35,-1.5,fy),tw=mix(r.x,r.x*1.25,fl),tz=mix(r.z,r.z*1.12,fl);
      float tube=(length(vec2(f.x/tw,(f.z+.08)/tz))-1.)*tw*.85-.055*(sin(an*7.+1.6*sin(fy*2.3)+.6)*.5+.5*sin(an*13.+2.*fy))*smoothstep(.15,-.7,fy);tube=max(tube,max(fy-.30,-1.42-.18*f.z-fy));cl=join(cl,tube,.30);cl=max(cl,-(cl+.085)); // a shell
      float op=max(max(m.x-.61-.05*smoothstep(-.3,-1.2,fy)-.10*smoothstep(-.2,.35,-fy),fy-.50+.10*exp(-f.x*f.x*60.)+.55*m.x*m.x),.05-f.z);cl=max(cl,-op)-.012;PART(cl*${n(U * .62)},${P(9)},f,f) // open in front, with the dent over the forehead
      vec3 k=f-vec3(0,.697,-.09);k.yz=turn(-.13)*k.yz;float rr=(length(k.xz)/.885-1.)*.84;PART(min(length(vec2(rr,k.y))-.042,length(vec2(rr+.02,k.y-.075))-.040)*${n(U * .8)},${P(10)},k,k)}`,
    scarf: `{float cl=join(bare-.050,cone(f,vec3(0,-.72,-.10),vec3(0,-1.25,-.05),.58,.92),.20);cl-=.016*sin(f.y*13.+f.x*5.+2.*sin(f.x*3.))*smoothstep(-.80,-1.05,f.y);
      float op=(length(vec2(f.x/(.70+.10*f.y),(f.y+.18)/.72))-1.)*.6;cl+=.012*bell(op-.10,.03);cl=max(max(cl,-(cl+.06)),-max(op,.06-f.z))-.012;PART(cl*${n(U * .7)},${P(9)},f,f)}`,
    short: `{vec3 c=f-${c0};float an=atan(c.x,c.z),t=c.y,ha=ball(c,${r0}+.085),sw=an+.55*sin(t*2.4)+.35*f.x,fringe=.42+.35*(f.x-.12)*(f.x-.12)-.07*abs(sin(f.x*9.+1.2));ha=both(ha,min(fringe-f.y,f.z-.10),.03);ha=max(ha,-.12-f.y-.55*max(-f.z-.1,0.));
      ha-=.030*(pow(abs(sin(sw*5.+t*2.2)),.6)-.5)+(fine?.010*(noise(vec3(sw*28.,t*3.,2.))-.5)+.006*(noise(vec3(sw*70.,t*5.,4.))-.5):0.);PART(ha*${n(U * .6)},${P(4)},vec3(sw,t,0),f)}`,
  }[long_ ? 'short' : w.head];
  const longHair = !long_ ? '' : `{float o=join(ball(f-vec3(0,-.10,-.42),vec3(.855,.72,.46)),ball(f-vec3(0,-.72,-.40),vec3(.648,.62,.30)),.3),sw=f.x*9.+1.5*sin(f.y*3.);o-=.022*sin(sw*2.)+(fine?.008*(noise(vec3(sw*9.,f.y*3.,2.))-.5):0.);PART(max(o,f.z-.02)*${n(U * .7)},${P(4)},vec3(sw,f.y,0),f)}`;
  const wide = ['ghutra', 'scarf', 'long'].includes(w.head);
  const head = `vec3 h=along(q-${u('H')},${u('HX')},${u('HY')})/${n(U)};float hb=(length(h-vec3(0,${wide ? '-.3' : '.05'},0))-${wide ? '1.75' : w.head === 'cap' ? '1.52' : '1.35'})*${n(U)};
    if(hb>.10){HOLD(hb)}else{vec3 f=h,m=vec3(abs(f.x),f.yz);float s,blink=${u('Face')}.x,sm=${u('Face')}.y,brow=${u('Face')}.z,open=${u('Face')}.w;
      ${shape}float bare=s;${ear}${eyes}${nose}${mouth}${lines}${faceHair}
      PART(s*${n(U * .8)},${P(1)},f,f)
      ${brows}${moustache}${HEAD}${longHair}}
    PART(cone(q,${u('N')},${u('H')}+(${u('HY')}*-.62-cross(${u('HX')},${u('HY')})*.05)*${n(U)},${n(U * .36)},${n(U * .34)})*.9,${P(2)},q,q)`;

  // ---- the body
  const sleeve = (s) => { const [a, e, r] = [`S${s}`, `E${s}`, `W${s}`].map(u); return `{vec3 v=${r}-${e},o=${e}-${a};float ne=length(q-${e}),x=join(cone(q,${a},${e},${n(A * 1.12)},${n(A)}),cone(q,${e},${r}-normalize(v)*${n(A * 1.5)},${n(A)},${n(A * (robe ? 1.0 : .80))}),${n(A * .45)});
      if(ne<${n(A * 3)}){float in_=dot(normalize(q-${e}+1e-4),normalize(v-o+1e-3)),k=smoothstep(${n(A * 3)},${n(A * .6)},ne);x+=k*(${n(A * .07)}*sin(dot(q-${e},normalize(v+o))*${n(2.4 / A)})*(.35+.65*sat(in_+.3))+${n(A * .16)}*(noise(q*${n(.75 / A)}+${s === 'L' ? '3.' : '8.'})-.5));} // creases at the elbow
      ar=min(ar,x);vec3 z=normalize(v);float c=dot(q-${r},z);PART(max(abs(length(q-${r}-z*c)-${n(A * (robe ? .98 : .80))})-${n(A * .08)},abs(c+${n(A * .75)})-${n(A * .62)})*.8-.002,${P(12)},q,q)}`; };
  // flat things that lie on the cloth: an outline seen from the front, a height over the cloth, a thickness
  const quad = (p, pts) => pts.reverse().map((a, i) => { const c = pts[(i + 1) % pts.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return `dot(${p}-vec2(${n(a[0])},${n(a[1])}),vec2(${n((c[1] - a[1]) / l)},${n((a[0] - c[0]) / l)}))`; }).reduce((x, y) => `max(${x},${y})`);
  const chest = `float to=ball(u-vec3(0,${n(T * .70)},0),vec3(${n(S * 1.02)},${n(T * .52)},${n(S * .70)}));to=join(to,ball(u-vec3(0,${n(T * .24)},${n(S * .06 * w.build)}),vec3(${n(S * .84 * w.build)},${n(T * .44)},${n(S * .64 * w.build)})),${n(S * .5)});
      to=join(to,capsule(vec3(abs(u.x),u.yz),vec3(.03,${n(T * 1.02)},-.014),vec3(${n(S * .86)},${n(T * .975)},-.010),${n(A * 1.12)}),${n(S * .4)});${robe ? '' : `to=join(to,(length(u.xz/vec2(${n(S * .92 * w.build)},${n(S * .72 * w.build)}))-1.)*${n(S * .7)}+max(${n(T * .13)}-u.y,0.)+max(u.y-${n(T * .24)},0.),.03);`}
      {vec2 v=vec2(abs(u.x),u.y);float an=atan(u.x,u.z);to+=.0045*(u.x>0.?1.:.72)*(bell(seg(v,vec2(${n(S * .92)},${n(T * .74)}),vec2(${n(S * .45)},${n(T * .52)})),${n(S * .07)})+.8*bell(seg(v,vec2(${n(S * .90)},${n(T * .66)}),vec2(${n(S * .62)},${n(T * .34)})),${n(S * .08)}))+.006*(noise(vec3(u.x*13.+u.y*8.,u.y*7.-u.x*5.,u.z*9.))-.5)${robe ? '' : `-.005*sin(an*8.+2.*noise(u*12.))*smoothstep(${n(T * .42)},${n(T * .16)},u.y)`};}
      ${robe ? '' : `to=max(both(to,((length(u.xz/vec2(${n(S * .87 * w.build)},${n(S * .67 * w.build)}))-1.)*${n(S * .66)}-1.4*max(u.y-${n(T * .165)},0.))*.6,.02),${n(T * .14)}-u.y);`}if(fine)to+=.0014*smoothstep(.0035,.0,abs(abs(u.x)-.018))*step(0.,u.z)*step(${n(T * (robe ? .35 : .2))},u.y);`;
  const arms = `float body=to;${sleeve('L')}${sleeve('R')}to=join(to,ar,${n(A * .7)});`;
  const band = `float ne=length((u-vec3(0,0,-.018)).xz*vec2(1.,.95)),cy=u.y-${n(T + .050)}+.32*u.z;`;
  const collar = `{${band}${robe ? `to=join(to,max(abs(ne-${n(U * .42)})-.006,abs(cy+.004)-.016),.012);` : `PART(max(abs(ne-${n(U * .43)})-.004,abs(cy)-.016)*.7-.002,${P(12)},q,q)
      if(u.z>0.){vec2 v=vec2(abs(u.x),u.y);float leaf=${quad('v', [[.006, T + .030], [.060, T + .062], [.080, T + .020], [.050, T - .042]])};PART((max(leaf,abs(body-.0045)-.0040)-.002)*.6,${P(12)},q,q)
        ${w.tie ? `float ty=(${n(T * 1.01)}-u.y)/${n(T)};PART(max(max(abs(u.x)-mix(${n(.0155 * S / .165)},${n(.036 * S / .165)},smoothstep(.0,.72,ty)),max(-ty-.02,(ty-.84)*${n(T)}+abs(u.x)*.7)),abs(body-.002)-.0065)*.7-.001,${P(17)},q,q) PART((max(${quad('v', [[-.001, T + .030], [.019, T + .030], [.012, T - .012], [-.001, T - .012]])},abs(body-.005)-.0075)-.002)*.6,${P(17)},q,q)` : ''}}`}}`;
  const apron = !w.apron ? '' : `if(u.z>-.02){float on=${robe ? 'body' : 'join(body,lg,.05)'};vec2 v=vec2(abs(u.x),u.y);float bib=join(rect(v-vec2(0,${n(T * .52)}),vec2(${n(S * .60)},${n(T * .30)}),.02),rect(v-vec2(0,${n(-L * 1.2)}),vec2(${n(S * .98)},${n(T * .26 + L * 1.2)}),.03),.10);bib=min(bib,max(abs(v.x-${n(S * .46)})-.010,abs(v.y-${n(T * .92)})-${n(T * .14)}));
      if(fine)on+=.004*sin(u.x*42.+2.*noise(u*9.))*smoothstep(${n(T * .25)},${n(-T * .3)},u.y);PART((max(bib,abs(on-.006)-.005)-.002)*.6,${P(18)},q,q)}`;
  const foot = (s) => { const side = s === 'L' ? 1 : -1; return `{vec3 f=q-${u('F' + s)};f.yz=turn(${u('Pitch')}.${s === 'L' ? 'x' : 'y'})*f.yz;f/=${n(b.shoe)};float o=length(f-vec3(0,-.02,.05))-.20;if(o>.08){HOLD(o*${n(b.shoe)})}else{
      ${w.feet === 'shoes' ? `float x=join(ball(f-vec3(0,-.047,.098),vec3(.054,.034,.082)),ball(f-vec3(0,-.02,-.02),vec3(.044,.058,.062)),.05);x=join(x,cone(f,vec3(0,-.030,.075),vec3(0,.010,.0),.034,.044),.05);x=join(x,cone(f,vec3(0,.0,-.015),vec3(0,.035,-.014),.046,.040),.03);x=max(x,-.060-f.y);
      if(fine)x+=.003*smoothstep(.003,.0,abs(f.z-.112+f.x*f.x*5.))-.004*smoothstep(.2,.9,sin(f.z*230.))*step(abs(f.x),.020)*smoothstep(.030,.045,f.z)*smoothstep(.100,.085,f.z); // toe cap, laces
      PART(x*${n(b.shoe * .85)},${P(7)},f,f) PART((extrude(cone(vec3(f.x,0,f.z),vec3(0,0,-.045),vec3(${n(side * .006)},0,.105),.040,.050),f.y+.071,.010)-.004)*${n(b.shoe)},${P(8)},f,f)`
      : `float na,x=footOf((f+vec3(0,.03,0))/1.45,${n(-side)},na)*1.45;PART(x*${n(b.shoe * .8)},${P(2)},vec3(0),f) PART(na*${n(b.shoe * 1.16)},${P(15)},f,f)
      ${w.feet === 'sandals' ? `PART((extrude(cone(vec3(f.x,0,f.z),vec3(0,0,-.045),vec3(${n(side * .006)},0,.115),.042,.055),f.y+.077,.008)-.004)*${n(b.shoe)},${P(8)},f,f) PART((max(abs(x-.004)-.004,abs(f.z-.045)-.026)-.001)*${n(b.shoe * .8)},${P(7)},f,f)` : ''}`}}}`; };
  const shin = (h, s) => `join(cone(q,${h},${u('K' + s)},${n(L * 1.06)},${n(L * .84)}),max(cone(q,${u('K' + s)},${u('F' + s)},${n(L * .84)},${n(L * .80)}),dot(q-${u('F' + s)},normalize(${u('F' + s)}-${u('K' + s)}))-.012),${n(L * .5)})`;
  const trousers = robe ? '' : `{vec3 hl=${u('P')}+${vec(b.hip, 0, 0)},hr=${u('P')}-${vec(b.hip, 0, 0)};float kn=min(length(q-${u('KL')}),length(q-${u('KR')})),an=min(length(q-${u('FL')}),length(q-${u('FR')}));lg=min(${shin('hl', 'L')},${shin('hr', 'R')});
      lg=join(lg,ball(u-vec3(0,${n(T * .06)},-.006),vec3(${n(b.hip + L * 1.02)},${n(T * .22)},${n(S * .70 * w.build)})),${n(L * .7)});
      lg+=${n(L * .035)}*sin(q.y*${n(3.6 / L)}+q.z*${n(1.8 / L)}+q.x*9.)*(smoothstep(${n(L * 2)},${n(L * .5)},kn)+1.2*smoothstep(${n(L * 2.4)},${n(L * .8)},an))+${n(L * .09)}*(noise(q*vec3(${n(.8 / L)},${n(.45 / L)},${n(.8 / L)}))-.5);PART(lg*.8,${P(6)},q,q)
      float wa=(length(u.xz/vec2(${n(S * .87 * w.build)},${n(S * .67 * w.build)}))-1.)*${n(S * .66)},th=min(capsule(q,mix(hl,${u('KL')},.3),${u('KL')},${n(L * 1.02)}),capsule(q,mix(hr,${u('KR')},.3),${u('KR')},${n(L * 1.02)})); // a raised thigh covers the belt
      PART(max(max(wa-.006,abs(u.y-${n(T * .125)})-.020),.02-th)*.8-.002,${P(13)},u,u) PART(rbox(u-vec3(0,${n(T * .125)},${n(S * .67 * w.build + .008)}),vec3(.026,.020,.006),.004),${P(14)},u,u)}`;
  // a long robe or dress: cloth hangs from the chest, the thighs and the shins down to the hem
  const skirt = !robe ? '' : `{vec3 hl=${u('P')}+${vec(b.hip * .6, 0, 0)},hr=${u('P')}-${vec(b.hip * .6, 0, 0)};float hem=max(min(${u('FL')}.y,${u('FR')}.y)-${n(b.shoe * .045)},.012),k=${n(L * 1.6)};
      float r=join(curtain(q,hl,${u('KL')},${n(L * 1.18)},.10),curtain(q,hr,${u('KR')},${n(L * 1.18)},.10),k);r=join(r,join(curtain(q,${u('KL')},${u('FL')},${n(L * .72)},.10),curtain(q,${u('KR')},${u('FR')},${n(L * .72)},.10),k),k*.7);
      vec3 mi=q-${u('P')}-vec3(0,${n(T * .45)},0);vec2 co=vec2(length(mi.xz/vec2(1.,.84))-${n(S * .70)}-.105*max(-mi.y,0.),mi.y);r=join(r,(length(max(co,0.))+min(max(co.x,co.y),0.))*.9,.10);r=join(r,ball(u-vec3(0,${n(T * .06)},0),vec3(${n(S * .84)},${n(T * .3)},${n(S * .72)})),.08);
      vec2 c=.3*(${u('KL')}.xz+${u('KR')}.xz)+.4*${u('P')}.xz;float an=atan(q.x-c.x,q.z-c.y);r+=${n(L * .15)}*(1.-1.6*abs(sin(an*3.5+1.8*noise(vec3(q.x*3.,q.y*1.6,q.z*3.)))))*smoothstep(${u('P')}.y,hem,q.y)+${n(L * .10)}*(noise(q*vec3(9.,5.,9.))-.5);to=join(to,max(r,hem-q.y),.09);}`;
  const hands = ['L', 'R'].map((s, i) => { const [W, F, N] = [`W${s}`, `H${s}F`, `H${s}N`].map(u), held = i ? w.inHand : ''; return `{vec3 v=(q-${W})/${n(b.hand)},h=vec3(dot(v,cross(${F},${N}))*${i ? '1.' : '-1.'},dot(v,${F}),dot(v,${N}));float o=length(h-vec3(.02,.40,.06))-${held ? '.90' : '.62'};if(o>.3){HOLD(o*${n(b.hand)})}else{float na,x=handOf(h,${u('Hand')}.${'xy'[i]},${u('Hand')}.${'zw'[i]},na);PART(x*${n(b.hand * .85)},${P(2)},h,h) PART(na*${n(b.hand * .85)},${P(15)},h,h)${held}}}`; }).join('\n    ');
  const code = `${beard}void ${id}(inout float d,vec3 p){
    vec3 q=p-${u('At')};q=vec3(${u('Turn')}.x*q.x-${u('Turn')}.y*q.z,q.y,${u('Turn')}.y*q.x+${u('Turn')}.x*q.z);float out_=length(q-${u('Ball')}.xyz)-${u('Ball')}.w;if(out_>.2){HOLD(out_)return;}
    vec3 u=along(q-${u('P')},${u('X')},${u('Y')});float ar=9.,lg=9.;
    ${foot('L')}${foot('R')}${trousers}
    {${chest}${skirt}${arms}${collar}
      PART(to*${robe ? '.66' : '.78'},${P(5)},u,q)${apron}${w.onChest}}
    ${hands}
    ${head}
  }\n`;

  // ---- what it is made of
  const cloth = (c) => `{m=cloth(${c}*(.94+.12*layers(pw*7.)));m.sheen=.35;m.soft=.12;}`, hairTone = rgb(w.hair);
  const face = `vec3 a=vec3(abs(pq.x),pq.yz);float sm=${u('Face')}.y,open=${u('Face')}.w,front=step(.2,pq.z);
      m.col=mix(m.col,m.col*vec3(1.20,.78,.70),.5*smoothstep(.36,.05,length(a-vec3(.50,-.26,.62))));m.col=mix(m.col,m.col*vec3(1.14,.80,.73),.55*smoothstep(.24,.06,length(pq-vec3(0,-.29,.95))));m.col=mix(m.col,m.col*vec3(1.1,.78,.72),.6*smoothstep(.82,.95,a.x)); // cheeks, nose, ears
      {vec3 e=a-${vec(eye.x, 0, eye.z)};float R=${n(eye.R)},${lidEdges('sm', u('Face') + '.x')}m.col=mix(m.col,${hairTone}*.5,smoothstep(.035,.02,abs(length(e)-R*1.10))*smoothstep(${w.soft ? '.070,.046' : kid ? '.050,.030' : '.040,.024'},abs(e.y-up-.012))*step(R*.25,e.z)*smoothstep(1.02,.9,abs(x_)));} // lashes
      float g=grinY(a.x,sm),low=g-.25*open*(1.-a.x*a.x*13.)-.055;m.col=mix(m.col,m.col*vec3(1.,.66,.62),${soft ? '.40' : '.45'}*front*smoothstep(.24,.12,a.x)*bell(pq.y-low,.045));
      m.col=mix(m.col,m.col*vec3(.42,.20,.18),smoothstep(.022,.006,abs(pq.y-g))*smoothstep(.34,.28,a.x)*front);if(open>.01)m.col=mix(m.col,vec3(.07,.010,.010),smoothstep(.012,-.012,mouthGap(pq.xy,g,open))*front);
      ${w.face !== 'beard' ? '' : `{float k=smoothstep(.006,-.006,${u('Beard')}(a));m.col=mix(m.col,${hairTone}*(.75+.5*noise(vec3(pq.x*34.,pq.y*8.,pq.z*34.))),k);m.soft*=1.-k;m.rough=mix(m.rough,.6,k);}`}`;
  const mat = `Mat ${id}Mat(int i){Mat m=matte(vec3(.3));i-=${w.from};
    if(i==1||i==2||i==15){m=skin(${rgb(w.skin)});m.rough=.50;m.soft=.5;if(i==1){${face}}else if(i==2){m.col=mix(m.col,m.col*vec3(1.12,.82,.74),.25*smoothstep(.45,.7,pq.y));}else{m.col=mix(m.col,m.col*vec3(1.25,1.05,1.)+.05,.8);m.rough=.32;}
      m.glow=m.col*textureLod(envT,vec2(.5),7.).rgb*fill*.24;return m;} // light that wanders inside skin: folds never go black
    if(i==3){vec2 to=pw.x>0.?${u('Gaze')}.xy:${u('Gaze')}.zw;vec3 g=vec3(sin(to.x)*cos(to.y),sin(to.y),cos(to.x)*cos(to.y)),v=normalize(pq);float c=dot(v,g),r=acos(clamp(c,-1.,1.))/.65;vec3 t=v-g*c;
      m=coat(vec3(.86,.83,.79));vec3 iris=mix(vec3(.050,.018,.007),vec3(.30,.13,.045),smoothstep(.25,-.75,t.y/.6)*.9+.1*noise(vec3(atan(t.x,t.y)*9.,r*3.,1.)));iris*=1.-.75*smoothstep(.72,1.,r);
      m.col=mix(m.col,iris,smoothstep(1.03,.95,r));m.col=mix(m.col,vec3(.003),smoothstep(.54,.48,r));m.rough=.15;m.coat=.35;if(length(v.xy-g.xy-vec2(-.17,.20))<.105)m.glow=vec3(1.3);if(length(v.xy-g.xy-vec2(.15,-.18))<.05)m.glow=vec3(.35);return m;}
    if(i==4){m=matte(${hairTone}*(.8+.5*noise(vec3(pq.x*16.,pq.y*5.,pq.z*9.))));m.rough=.42;m.sheen=.35;return m;}
    if(i==5){${cloth(rgb(w.shirt))}return m;}if(i==12){${cloth(rgb(w.shirt) + '*1.07')}return m;}if(i==6){${cloth(rgb(w.legs))}return m;}if(i==9){${cloth(rgb(w.cover))}return m;}
    if(i==17){${cloth(rgb(w.tie ?? w.shirt))}return m;}if(i==18){${cloth(rgb(w.apron ?? w.shirt))}return m;}
    if(i==7){m=coat(vec3(.024,.019,.016)*(.8+.5*layers(pw*30.)));m.coat=.4;return m;}if(i==8)return rubber(vec3(.02));if(i==10)return matte(vec3(.012)*(1.+2.*step(.5,fract(atan(pq.x,pq.z)*22.+pq.y*9.))));
    if(i==11)return skin(vec3(.45,.10,.09));if(i==16)return coat(vec3(.80,.77,.70));if(i==13)return rubber(vec3(.03,.028,.026));if(i==14)return metal(vec3(.57,.33,.10),.32);return m;}\n`;
  return {code: code + mat, look, ball, body: b, leg, arm: reach};
};
Object.assign(globalThis, {person, hand, PERSON_WORDS, add, norm, world, local});
}
