// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// A small film stage: camera, one key light, sky, shadows, materials, lens and words. It knows no subject: scene.js beside it
// calls film({...}) with the place, the light, the colours, the camera and the hero. film.mjs makes, looks at and renders it.
// Every picture is a pure function of the second: no clock, no chance. Units: make the hero about 2 tall or long, standing on y = 0.
(() => {
const PRELUDE = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
#define sat(x) clamp(x,0.,1.)
uniform sampler2D envT,firstT;uniform sampler3D gritT;
uniform float time,keySize,fill,haze;uniform vec2 res;uniform int stagePass;uniform vec3 stageStep; // stageStep: which moment this is, the most there may be, and how many this picture is made of
uniform vec3 eye,look,keyAt,keyCol;uniform vec4 lensing; // lensing: length, sharp distance, sharp depth, blur
out vec4 frag;
struct Mat{vec3 col;float rough,metal,coat,sheen,soft,mirror,glass;vec3 glow;};
int id;             // which thing map() found; put() sets it
bool fine=false;    // true while a surface is looked at closely: add small relief only then
bool through=false; // true behind glass: leave the glass out of map() then
float px=.002;      // how much of the world one pixel covers here

// ---- materials: Mat m=metal(brass,.3); then change any field
Mat matte(vec3 c){return Mat(c,.85,0.,0.,0.,0.,0.,0.,vec3(0));}
Mat rubber(vec3 c){return Mat(c,.55,0.,0.,.12,0.,0.,0.,vec3(0));}
Mat cloth(vec3 c){return Mat(c,.95,0.,0.,.6,.15,0.,0.,vec3(0));}
Mat skin(vec3 c){return Mat(c,.45,0.,0.,.15,.45,0.,0.,vec3(0));}
Mat metal(vec3 c,float rough){return Mat(c,rough,1.,0.,0.,0.,sat(1.-rough*4.),0.,vec3(0));}
Mat coat(vec3 c){return Mat(c,.6,0.,1.,0.,0.,0.,0.,vec3(0));}
Mat glass(vec3 tint){return Mat(tint,.05,0.,1.,0.,0.,1.,1.,vec3(0));}
Mat glow(vec3 c){return Mat(vec3(.02),.6,0.,0.,0.,0.,0.,0.,c);}

// ---- noise, all from 0 to 1 around .5
float rand(ivec3 c){uint h=uint(c.x)*2654435789u^uint(c.y)*1640531535u^uint(c.z)*3266489909u;h=(h^(h>>14))*2024237689u;h=(h^(h>>12))*1332534557u;return float((h^(h>>15))>>8)/16777216.;}
float rand(vec2 c){return rand(ivec3(floor(c),7));}
float noise(vec3 p){ivec3 c=ivec3(floor(p));vec3 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);ivec2 o=ivec2(0,1);
  vec4 a=vec4(rand(c),rand(c+o.yxx),rand(c+o.xyx),rand(c+o.yyx)),b=vec4(rand(c+o.xxy),rand(c+o.yxy),rand(c+o.xyy),rand(c+o.yyy));
  a=mix(a,b,f.z);vec2 y=mix(a.xy,a.zw,f.y);return mix(y.x,y.y,f.x);}
// fine grain at f grains to the unit; it fades by itself where a pixel is larger than a grain, so it never flickers
float grit(vec3 p,float f){float l=log2(px*f)+.4;return .6*textureLod(gritT,p*f/64.,l).r+.4*textureLod(gritT,p.zxy*f*.0337+.31,l+1.1).r;}
float layers(vec3 p){return .5*noise(p)+.28*noise(p*2.07+3.1)+.22*grit(p,4.3);}
vec2 cells(vec3 p){ivec3 c=ivec3(floor(p-.5));vec2 r=vec2(9,0); // pebbles: distance to the nearest middle, and its own random number
  for(int i=0;i<8;i++){ivec3 k=c+ivec3(i&1,(i>>1)&1,i>>2);float a=rand(k);vec3 m=vec3(k)+.5+.6*(vec3(a,rand(k+91),fract(a*57.3))-.5);float d=length(p-m);if(d<r.x)r=vec2(d,fract(a*311.7));}return r;}

// ---- shapes: distance to the surface, negative inside
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float rbox(vec3 p,vec3 b,float r){return box(p,b-r)-r;}
float rect(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float seg(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*sat(dot(p-a,v)/dot(v,v)));}
float capsule(vec3 p,vec3 a,vec3 b,float r){vec3 v=b-a;return length(p-a-v*sat(dot(p-a,v)/dot(v,v)))-r;}
float torus(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;}
float ball(vec3 p,vec3 r){float k=length(p/r);return k<.001?-min(r.x,min(r.y,r.z)):k*(k-1.)/length(p/(r*r));}
float extrude(float shape,float z,float h){vec2 q=vec2(shape,abs(z)-h);return min(max(q.x,q.y),0.)+length(max(q,0.));}
vec2 revolve(vec3 p){return vec2(length(p.xz),p.y);}                                  // hand this to any flat shape
float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;} // k: how wide the seam melts
float both(float a,float b,float k){return -join(-a,-b,k);}                           // only where both are
float cut(float a,float b,float k){return -join(-a,b,k);}                             // a without b
vec3 bend(vec3 p,float k){p.xy=turn(k*p.x)*p.xy;return p;}                            // curls a thing that lies along x
float rep(float x,float gap,float n){return x-gap*clamp(round(x/gap),-n,n);}          // 2n+1 copies in a row
vec2 ring(vec2 p,float n){float a=6.28319/n;return turn(round(atan(p.y,p.x)/a)*a)*p;} // n copies round a middle
void put(inout float d,float e,int i){if(e<d){d=e;id=i;}} // only with map()'s own d; build one part out of pieces with min and join
// put costly shapes inside a ball: if(!skip(d,p,middle,radius)){...}
bool skip(inout float d,vec3 p,vec3 c,float r){float b=length(p-c)-r;if(b<.3)return false;if(b<d){d=b;id=-1;}return true;}
// a sign: u from 0 to 1, y up; rgb is its colour, a is 0 where nothing is drawn
vec4 ink(sampler2D s,vec2 u){vec2 e=step(abs(u-.5),vec2(.5));vec4 c=textureLod(s,vec2(u.x,1.-u.y),max(log2(px*float(textureSize(s,0).y)*.7),0.));return vec4(pow(c.rgb/max(c.a,.001),vec3(2.2)),c.a*e.x*e.y);}
float outside(float d,float past){return length(vec2(past,max(d,0.)))+min(d,0.);} // never longer than the real way there, or a ray would jump over the shape
float flatShape(sampler2D s,vec2 p){vec2 q=clamp(p,-.99,.99);float past=length(p-q);vec2 g=(q*.5+.5)*256.-.5;if(!fine)return outside(texture(s,(g+.5)/256.).r,past);
  vec2 f=fract(g),e=1.-f,a=e*e*e/6.,d=f*f*f/6.,b=2./3.-f*f*(1.-.5*f),l=a+b,x=floor(g)-.5+b/l,y=floor(g)+1.5+d/(1.-l);x/=256.;y/=256.; // rounder than the table itself, so no facets show
  return outside(mix(mix(texture(s,y).r,texture(s,vec2(x.x,y.y)).r,l.x),mix(texture(s,vec2(y.x,x.y)).r,texture(s,x).r,l.x),l.y),past);}
`;
const STAGE = `
#line 1 9
vec3 around(vec3 d,float blur){return textureLod(envT,vec2(atan(d.z,d.x)/6.28319+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5),blur).rgb;}
float world(vec3 p){id=-1;float d=map(p);
#ifdef GROUND
  if(p.y<d){d=p.y;id=0;}
#endif
  return d;}
vec2 inside(vec3 o,vec3 d){ // where a ray enters and leaves the balls that hold everything
#ifdef BALLS
  vec2 r=vec2(1e4,-1);for(int i=0;i<BALLS;i++){vec4 b=balls[i];vec3 v=o-b.xyz;float h=dot(v,d),q=h*h-dot(v,v)+b.w*b.w;if(q<=0.)continue;q=sqrt(q);if(q>h)r=vec2(min(r.x,max(-h-q,0.)),max(r.y,q-h));}return r;
#else
  return vec2(0,40);
#endif
}
float shadow(vec3 p,vec3 l,float end){vec2 b=inside(p,l);if(b.y<0.)return 1.;float r=1.,t=max(b.x,.008);end=min(end,b.y);
  for(int i=0;i<64;i++){id=-1;float d=map(p+l*t);if(id>=0)r=min(r,.5+.5*d/(t*keySize));t+=clamp(d,.01,.4);if(r<.02||t>end)break;}r=sat(r);return r*r*(3.-2.*r);}
// how much sky a point sees; the small first steps make the tight dark line where things touch
float openness(vec3 p,vec3 n){if(inside(p,n).y<0.&&inside(p,vec3(0,1,0)).y<0.)return 1.;
  float o=0.,w=0.,k=1.,h=.014;for(int i=0;i<5;i++){float d=world(p+n*h);if(id>=0)o+=k*sat(1.-d/h);w+=k;k*=.82;h*=2.5;}return pow(sat(1.-o/w),1.5);}
vec3 normalAt(vec3 p,float e){vec3 n=vec3(0);for(int i=0;i<4;i++){vec3 k=vec3(i==0||i==3,i>1,(i&1)==1)*2.-1.;id=-1;n+=k*map(p+k*e);}return normalize(n);}
float shine(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=max(r*r,.004),nh=sat(dot(n,h)),q=nh*nh*(a*a-1.)+1.,g=.5+.5*a,nl=sat(dot(n,l)),nv=sat(dot(n,v));
  return min(a*a/(3.14159*q*q)*nl/(4.*mix(1.,nl,1.-g*.5)*mix(1.,nv,1.-g*.5)+.05),14.);}
vec3 rim(vec3 f0,float c,float r){return f0+(max(vec3(1.-r),f0)-f0)*pow(1.-sat(c),5.);}
vec3 lit(vec3 p,vec3 n,vec3 v,Mat m){
  vec3 l=keyAt-p,span=keyAt-look;float far2=dot(l,l),dist=sqrt(far2);l/=dist;vec3 key=keyCol*dot(span,span)/far2;
  float nl=dot(n,l),nv=dot(n,v),w=m.soft,o=openness(p,n);
  if(nl>-w){key*=shadow(p+n*.006,l,dist);
#ifdef MASK
    key*=lightMask(p,l);
#endif
  }else key=vec3(0);
  float a=max((nl+w)/((1.+w)*(1.+w)),0.);vec3 warm=mix(vec3(1),vec3(1.,.55,.38),w*sat(1.-nl*1.6)); // light that crept through skin comes out red
  vec3 f0=mix(vec3(.04),m.col,m.metal),body=m.col*(1.-m.metal)*(1.-m.glass),r=reflect(-v,n);
  float so=mix(1.,o,.85),keep=1.-m.mirror;
  vec3 c=body*(key*a*warm+around(n,5.)*fill*mix(vec3(o),pow(vec3(o),1.-.6*body),.8));
  c+=(key*shine(n,v,l,max(m.rough,keySize))*rim(f0,dot(normalize(v+l),v),0.)+around(r,1.+m.rough*4.)*rim(f0,nv,m.rough)*fill*so*keep)*(1.-.5*m.sheen);
  if(m.coat>0.){float F=rim(vec3(.04),nv,0.).x*m.coat;c=c*(1.-F)+key*shine(n,v,l,max(.08,keySize))*.05*m.coat+around(r,1.)*F*fill*so*keep;}
  if(m.sheen>0.)c+=m.sheen*(.25+.75*m.col)*pow(1.-sat(nv),3.)*(around(n,4.)*fill*o+key*sat(nl+.3)*.4);
  return c+m.glow;
}
vec4 picture(vec2 at){ // light, and how blurred: below 0 in front of the sharp part, above 0 behind it
  vec2 uv=(at-.5*res)/min(res.x,res.y);vec3 f=normalize(look-eye),s=normalize(cross(f,vec3(0,1,0))),d=normalize(f*lensing.x+s*uv.x+cross(s,f)*uv.y),o=eye,ray=d;
  vec3 sum=vec3(0),w=vec3(1);float gone=0.,first=1e3;through=false;
  for(int b=0;b<3;b++){
    fine=false;float end=1e3;int hit=-1;
#ifdef GROUND
    if(d.y<-1e-4){end=-o.y/d.y;hit=0;}
#endif
    vec2 r=inside(o,d);float t=r.x,lim=min(r.y,end);
    for(int i=0;i<150&&t<lim;i++){id=-1;float e=map(o+d*t);if(e<.00035*(t+gone)+.0001||(i==149&&e<.02)){hit=max(id,1);end=t;break;}t+=e;}
    vec3 p=o+d*end;if(hit<0||end>200.){sum+=w*min(sky(d),vec3(20));break;}
    if(b==0)first=end*dot(d,f);gone+=end;px=gone/(lensing.x*min(res.x,res.y));fine=true;vec3 n=vec3(0,1,0);Mat m;
    if(hit==0){
#ifdef GROUND
      m=ground(p);
#ifdef RELIEF
      float e=max(px,.0015),h=relief(p.xz);n=normalize(vec3(h-relief(p.xz+vec2(e,0)),e,h-relief(p.xz+vec2(0,e))));
#endif
#endif
    }else{n=normalAt(p,max(px*.75,.0009));m=material(hit,p,n);}
    if(dot(n,d)>0.)n=normalize(n-d*dot(n,d)*1.02);
    fine=false;vec3 c=lit(p,n,-d,m);
    if(haze>0.){float k=exp(-haze*end);sum+=w*around(d,4.)*(1.-k);w*=k;}
    sum+=w*c;
    if(m.glass>0.){vec3 k=rim(vec3(.05),dot(n,-d),0.);sum+=w*k*min(sky(reflect(d,n)),vec3(8));w*=(1.-k)*m.col*m.glass;d=refract(d,n,1./1.12);o=p;through=true;}
    else if(m.mirror>.02){w*=rim(mix(vec3(.04),m.col,m.metal),dot(n,-d),0.)*m.mirror;d=reflect(d,n);o=p+n*.004;}
    else break;
    if(max(w.x,max(w.y,w.z))<.015)break;
  }
#ifdef MASK
  if(haze>0.){float a=0.,z=min(first,12.);for(int i=0;i<12;i++){vec3 q=eye+ray*z*(float(i)+rand(at))/12.;a+=lightMask(q,normalize(keyAt-q));}sum+=keyCol*a/12.*z*haze*.12;}
#endif
  return vec4(min(sum,vec3(24)),clamp(sign(first-lensing.y)*max(abs(first-lensing.y)-lensing.z,0.)/first*lensing.w,-1.,1.));
}
vec3 even(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
vec2 stagePlace(int k){return k==0?vec2(.125,.375):k==1?vec2(-.125,-.375):k==2?vec2(.375,-.125):vec2(-.375,.125);} // four places inside a pixel
float stageNeeds(vec2 at){return texelFetch(firstT,ivec2(at/res*vec2(textureSize(firstT,0))),0).r;} // how many moments this pixel needs, 0 where nothing moves
void main(){
  vec2 at=gl_FragCoord.xy;
  if(stagePass==0){vec2 u=at/vec2(128,64)-.5;u*=vec2(6.28319,3.14159);vec3 d=vec3(cos(u.x)*cos(u.y),sin(u.y),sin(u.x)*cos(u.y)),c;px=.05;
#ifdef GROUND
    if(d.y<0.){vec3 p=vec3(look.x,0,look.z)+vec3(d.x,0,d.z)*min(1.2/-d.y,30.);c=ground(p).col*(keyCol*sat(normalize(keyAt-look).y)+sky(vec3(0,1,0))*fill*.8);}else
#endif
    c=sky(d);frag=vec4(min(c,vec3(5)),1);return;}
  if(stagePass==1){if(stageStep.z>0.&&stageNeeds(at)>0.)discard;frag=picture(at+stagePlace(0));return;}
  if(stagePass==3){frag=picture(at);return;}
  if(stagePass==4){ // what changed against the small picture in firstT, and how much there is to change: their ratio is the way a thing went
    ivec2 i=ivec2(at),e=ivec2(res)-1;vec3 a=sqrt(even(texelFetch(firstT,i,0).rgb)),m=abs(sqrt(even(picture(at).rgb))-a),x=abs(sqrt(even(texelFetch(firstT,min(i+ivec2(1,0),e),0).rgb))-a),y=abs(sqrt(even(texelFetch(firstT,min(i+ivec2(0,1),e),0).rgb))-a);
    frag=vec4(max(m.r,max(m.g,m.b)),length(vec2(max(x.r,max(x.g,x.b)),max(y.r,max(y.g,y.b)))),0,0);return;}
  if(stagePass==6){float far=0.; // for a square of 16 dots: the longest way that anything goes in it or into it
    for(int i=0;i<25;i++){vec2 o=vec2(i%5-2,i/5-2),q=textureLod(firstT,(at+o)/res,2.).rg;float way=q.r<.002?0.:4.*q.r/max(q.g,.01);if(way>=.75&&way>=16.*(max(abs(o.x),abs(o.y))-1.))far=max(far,max(way,stageStep.x));}
    frag=vec4(far<=0.?0.:far<2.4?4.:min(stageStep.y,far<=10.?8.:far<=24.?16.:32.));return;}
  if(stagePass==5){if(stageNeeds(at)!=stageStep.z)discard;vec4 q=picture(at+stagePlace((int(stageStep.x)+int(at.y))%4));frag=vec4(even(q.rgb),q.a+4.)/stageStep.z;return;} // the 4 marks a pixel that is done
  // second look: only where neighbours differ does a pixel get three more rays
  ivec2 i=ivec2(at);frag=texelFetch(firstT,i,0);if(frag.a>2.){frag=vec4(frag.rgb/max(1.-max(frag.r,max(frag.g,frag.b)),.01),frag.a-4.);return;}vec3 c=even(frag.rgb),df=vec3(0);
  for(int k=0;k<4;k++){int z=(k&1)*2-1;ivec2 o=k<2?ivec2(z,0):ivec2(0,z);vec4 q=texelFetch(firstT,clamp(i+o,ivec2(0),ivec2(res)-1),0);df=max(df,q.a>2.?vec3(1):abs(even(q.rgb)-c));}
  if(max(df.r,max(df.g,df.b))<.04+.08*abs(frag.a))return;
  vec4 s=vec4(c,frag.a);for(int k=0;k<3;k++){vec4 q=picture(at+stagePlace(k+1));s+=vec4(even(q.rgb),q.a);}
  s*=.25;frag=vec4(s.rgb/max(1.-max(s.r,max(s.g,s.b)),.01),s.a);
}`;
// The lens: blur by distance, glow round bright things, film curve, darker corners, grain.
const LENS = `#version 300 es
precision highp float;precision highp int;out vec4 frag;uniform sampler2D src;uniform vec2 res;uniform float time,expo;
float speck(uvec2 c){uint h=c.x*2654435789u^c.y*3266489909u;h=(h^(h>>14))*2024237689u;return float((h^(h>>15))>>8)/16777216.;}
void main(){vec2 u=gl_FragCoord.xy/res;float big=min(res.x,res.y)/1080.*30.;vec4 c=textureLod(src,u,0.);vec3 s=c.rgb;float w=1.;
  if(abs(c.a)>.02||textureLod(src,u,5.).a<-.01){float mine=abs(c.a)*big,lod=clamp(log2(mine*.2+.01),0.,2.);
    for(int i=1;i<44;i++){float r=sqrt(float(i)/44.)*big,a=float(i)*2.399963;vec4 q=textureLod(src,u+vec2(cos(a),sin(a))*r/res,lod);float k=smoothstep(r-1.5,r+.5,q.a>c.a?min(q.a*big,mine)*step(0.,q.a)-min(q.a,0.)*big:abs(q.a)*big);if(c.a>0.&&q.a>=0.)k*=smoothstep(.6,.95,q.a/c.a);s+=q.rgb*k;w+=k;}}
  vec3 col=s/w,b=vec3(0);for(int l=3;l<8;l++){vec2 e=exp2(float(l))*.5/res;for(int k=0;k<4;k++){vec3 g=textureLod(src,u+e*vec2((k&1)*2-1,(k>>1)*2-1),float(l)).rgb;b+=max(g-1.1,0.)*.25;}}
  col=(col+b*.07)*expo;vec2 v=(u-.5)*1.3;col*=1.-.34*dot(v,v);
  float y=pow(dot(col,vec3(.25,.65,.1)),1.28);y/=y+.47;vec3 k=pow(col,vec3(1.28));col=k/(k+.47);col=mix(col,vec3(y),.35*smoothstep(.75,1.,y)); // the brightest colours turn pale, as on film
  col=pow(col,vec3(1./2.2));col+=(speck(uvec2(gl_FragCoord.xy)+uint(time*60.+.5)*7919u)-.5)*.022*(1.-.5*y);frag=vec4(col,1);}`;
const SPECK = [`#version 300 es
in vec4 at;out float a;void main(){gl_Position=vec4(at.xy,0,1);gl_PointSize=at.z;a=at.w;}`, `#version 300 es
precision highp float;in float a;out vec4 frag;uniform vec3 col;void main(){float r=length(gl_PointCoord-.5)*2.;frag=vec4(col*a*smoothstep(1.,.2,r),0);}`];

// ---- small helpers a scene may use too
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const EASE = {soft: (x) => .5 - .5 * Math.cos(Math.PI * x), even: (x) => x, out: (x) => 1 - (1 - x) ** 3, in: (x) => x ** 3, both: (x) => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2};
const mix = (a, b, k) => Array.isArray(a) ? a.map((x, i) => mix(x, b[i], k)) : a + (b - a) * k;
// between second a and second b the value goes from `from` to `to` (numbers or lists): ramp(t, 1, 2.5, 0, 1, 'out')
const ramp = globalThis.ramp = (t, a, b, from = 0, to = 1, ease = 'soft') => mix(from, to, EASE[ease](clamp01((t - a) / (b - a))));
const colour = (hex) => [1, 3, 5].map((i) => +((parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(4));
const chance = (i, k) => { let x = Math.imul(i * 7919 + k * 104729 + 13, 1597334677); x = Math.imul(x ^ (x >>> 15), 2246822519); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => v.map((x) => x / Math.hypot(...v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Where between two moments a value jumps, as a cut does: [last moment before, first moment after], or null. see(t) gives a list of numbers.
// What only moves changes less and less in a shorter time; a jump stays as large in however short a time.
const jump = (from, to, see, least) => {
  let a = see(from), b = see(to); const whole = a.map((x, i) => Math.abs(x - b[i])), left = (p, q) => Math.max(...whole.map((w, i) => w > least ? Math.abs(p[i] - q[i]) / w : 0));
  if (!whole.some((w) => w > least)) return null;
  for (let i = 0; i < 10; i++) { const mid = (from + to) / 2, m = see(mid); if (left(a, m) > left(m, b)) { to = mid; b = m; } else { from = mid; a = m; } }
  return left(a, b) > .5 ? [from, to] : null;
};

// A drawn outline becomes a table of distances: 256 across, for the square from -1 to 1, y up.
const outline = (draw) => {
  const N = 1024, S = 4, g = Object.assign(document.createElement('canvas'), {width: N, height: N}).getContext('2d', {willReadFrequently: true});
  g.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2); g.beginPath(); draw(g); g.fill();
  const on = g.getImageData(0, 0, N, N).data, out = new Float32Array(256 * 256);
  const away = (inside) => { // to the nearest dot that is inside (or outside): along each row, then down each column
    const f = new Float32Array(N * N), at = new Int32Array(N), edge = new Float32Array(N + 1), col = new Float32Array(N);
    for (let y = 0; y < N; y++) for (const back of [0, 1]) for (let i = 0, d = 4e3; i < N; i++) { const k = y * N + (back ? N - 1 - i : i); d = on[k * 4 + 3] > 127 === inside ? 0 : d + 1; f[k] = back ? Math.min(f[k], d) : d; }
    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) col[y] = f[y * N + x] ** 2;
      let n = 0; at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity;
      for (let y = 1; y < N; y++) { let m; while ((m = (col[y] + y * y - col[at[n]] - at[n] ** 2) / (2 * (y - at[n]))) <= edge[n]) n--; at[++n] = y; edge[n] = m; edge[n + 1] = Infinity; }
      for (let y = 0, k = 0; y < N; y++) { while (edge[k + 1] < y) k++; f[y * N + x] = Math.sqrt((y - at[k]) ** 2 + col[at[k]]); }
    }
    return f;
  };
  const a = away(true), b = away(false);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[(y / S | 0) * 256 + (x / S | 0)] += (a[y * N + x] - b[y * N + x]) / (S * S) * 2 / N;
  return out;
};

// ---- the words: a whole line as its voice starts, or word by word as they are said
// The name that opens the last line becomes one large word on a row of its own.
const nameFirst = (words, name) => {
  const bare = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), n = words.findIndex((_, j) => bare(words.slice(0, j + 1).map((w) => w.text).join('')) === bare(name)) + 1;
  if (!n) throw new Error(`"words" has the name "${name}", but the last line does not begin with it.`);
  return [{text: name, start: words[0].start, big: true}, ...words.slice(n)];
};
const EAST = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\u3000-\u303f\uff00-\uffef]/u;
function overlay(root, {lang, lines, seconds}, style = {}, family, W, H) {
  const rtl = ['ar', 'he', 'fa', 'ur'].includes(lang.toLowerCase().split('-')[0]);
  const tight = ['zh', 'ja'].includes(lang); // written without spaces, except where no Chinese or Japanese letter or mark is beside it
  const els = lines.map((line, i) => {
    const s = {at: [8, 8], width: 84, size: 8, weight: 700, font: family, colour: '#ffffff', shadow: 'none', align: 'start', spacing: 0, height: 1.12, byWord: false, ...(Array.isArray(style) ? style[Math.min(i, style.length - 1)] : style)};
    const el = document.createElement('div'), left = Math.min(90, Math.max(5, s.at[0])), size = s.size / 100 * Math.min(W, H);
    el.dir = rtl ? 'rtl' : 'ltr'; el.lang = lang;
    Object.assign(el.style, {position: 'absolute', left: left + '%', top: Math.max(5, s.at[1]) + '%', width: Math.min(95 - left, s.width) + '%', font: `${s.weight} ${size}px/${rtl ? Math.max(1.5, s.height) : s.height} ${s.font}`, letterSpacing: rtl ? 0 : s.spacing + 'em', color: s.colour, textShadow: s.shadow, textAlign: s.align});
    // words stay plain inline text, so a name of two words inside Arabic keeps its order
    const words = s.name && i === lines.length - 1 ? nameFirst(line.words, s.name) : line.words;
    words.forEach((w, j) => {
      const b = document.createElement('span'); b.style.position = 'relative'; b.textContent = w.text; el.append(j && !(tight && (EAST.test(words[j - 1].text.slice(-1)) || EAST.test(w.text[0]))) ? ' ' : '', b);
      if (w.big) Object.assign(b.style, {display: 'block', fontSize: (s.nameSize ?? s.size * 2.2) / s.size + 'em', letterSpacing: el.style.letterSpacing});
    });
    root.append(el);
    return {el, starts: words.map((w) => s.byWord ? w.start : line.start)};
  });
  return (t) => els.forEach(({el, starts}, i) => {
    for (let k = parseFloat(el.style.fontSize); k > 12 && (el.scrollWidth > el.clientWidth + 1 || el.offsetTop + el.offsetHeight > H * .95); el.style.fontSize = k + 'px') k *= .96; // too large for its place
    const line = lines[i], next = lines[i + 1]?.start ?? seconds + 9, out = Math.max(line.end, Math.min(line.end + 1.2, next - .35)), left = ramp(t, out, Math.max(out + .04, Math.min(out + .25, next - .08)), 1, 0);
    const show = t < line.start - .06 ? 0 : i === els.length - 1 ? 1 : left;
    el.style.visibility = show > 0 ? 'visible' : 'hidden'; el.style.opacity = show;
    starts.forEach((from, j) => { const k = ramp(t, from - .06, from + .2, 0, 1, 'out'), b = el.children[j].style; b.opacity = k; b.top = (1 - k) * .16 + 'em'; });
  });
}

function start(scene) {
  const ask = new URLSearchParams(location.search), cv = document.getElementById('c'), W = cv.width, H = cv.height;
  const scale = Math.min(1, Math.max(.1, +(ask.get('scale') || window.__hyperframes?.getVariables?.().scale) || 1)), SW = cv.width = Math.round(W * scale), SH = cv.height = Math.round(H * scale); // the picture may be drawn smaller; words stay full size
  const told = {fps: 60, smear: 32, ...window.__hyperframes?.getVariables?.()}, fps = +(ask.get('fps') ?? told.fps), most = +(ask.get('smear') ?? told.smear); // most moments that may be laid over each other in one picture
  const gl = cv.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false, alpha: false});
  if (!gl?.getExtension('EXT_color_buffer_float') || !gl.getExtension('OES_texture_float_linear')) throw new Error('This computer cannot draw the solid picture: make the drawn (flat) version.');
  const program = (vs, fs) => {
    const p = gl.createProgram(), at = {}, find = (n) => at[n] ??= gl.getUniformLocation(p, n);
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('GLSL ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'at'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('GLSL ' + gl.getProgramInfoLog(p));
    return {p, set: (n, v) => Array.isArray(v) ? gl[`uniform${v.length}fv`](find(n), v) : gl.uniform1f(find(n), v), whole: (n, v) => gl.uniform1i(find(n), v), fours: (n, v) => gl.uniform4fv(find(n), v)};
  };
  // everything the scene names becomes a word its shader code can use
  const first = scene.numbers?.(0) ?? {}, balls = scene.bounds?.(first, 0), shapes = Object.entries(scene.shapes ?? {}), signs = Object.entries(scene.signs ?? {}), has = (re, name) => re.test(`${scene.place}\n${scene.hero}`) ? `#define ${name}\n` : '';
  const names = Object.entries(first).map(([n, v]) => `uniform ${Array.isArray(v) ? 'vec' + v.length : 'float'} ${n};\n`).join('') + Object.entries(scene.colours).map(([n, v]) => `const vec3 ${n}=vec3(${colour(v)});\n`).join('')
    + shapes.map(([n]) => `uniform sampler2D ${n}T;float ${n}(vec2 p){return flatShape(${n}T,p);}\n`).join('') + signs.map(([n]) => `uniform sampler2D ${n};\n`).join('') + (balls ? `#define BALLS ${balls.length}\nuniform vec4 balls[BALLS];\n` : '')
    + has(/\bMat\s+ground\s*\(/, 'GROUND') + has(/\bfloat\s+relief\s*\(/, 'RELIEF') + has(/\bfloat\s+lightMask\s*\(/, 'MASK');
  const TRI = '#version 300 es\nin vec2 at;void main(){gl_Position=vec4(at,0,1);}';
  const main = program(TRI, `${PRELUDE}${names}\n#line 1 1\n${scene.place}\n#line 1 2\n${scene.hero}\n${STAGE}`), lens = program(TRI, LENS), dust = scene.specks ? program(...SPECK) : null;
  const tri = gl.createBuffer(), dots = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (slot, min, wrap, kind = gl.TEXTURE_2D) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(kind, x); for (const [k, v] of [['MIN_FILTER', min], ['MAG_FILTER', min === gl.NEAREST ? min : gl.LINEAR], ['WRAP_S', wrap], ['WRAP_T', kind === gl.TEXTURE_2D ? gl.CLAMP_TO_EDGE : wrap], ['WRAP_R', wrap]]) gl.texParameteri(kind, gl['TEXTURE_' + k], v); return x; };
  const target = (slot, w, h, min, wrap) => { const tex = texture(slot, min, wrap), fb = gl.createFramebuffer(); gl.texStorage2D(gl.TEXTURE_2D, min === gl.NEAREST ? 1 : 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA16F, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return {tex, fb, slot, w, h}; };
  const MIP = gl.LINEAR_MIPMAP_LINEAR, HOLD = gl.CLAMP_TO_EDGE, env = target(0, 128, 64, MIP, gl.REPEAT), raw = target(1, SW, SH, gl.NEAREST, HOLD), done = target(2, SW, SH, MIP, HOLD);
  texture(3, MIP, gl.REPEAT, gl.TEXTURE_3D); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 64, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({length: 64 ** 3}, (_, i) => chance(i, 3) * 255)); gl.generateMipmap(gl.TEXTURE_3D);
  const boards = signs.map(([name, s], i) => { const slot = 4 + shapes.length + i; texture(slot, MIP, HOLD); return {...s, name, slot, g: Object.assign(document.createElement('canvas'), {width: s.width, height: s.height}).getContext('2d')}; });
  const say = overlay(document.getElementById('root'), window.TIMING, scene.words, scene.fonts?.length ? `"${scene.fonts[0].replace(/\.\w+$/, '')}", sans-serif` : 'sans-serif', W, H);

  const pass = (to, n) => { // drawn in strips, so a slow graphics chip is never held so long that the system stops it
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h); main.whole('stagePass', n); gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < 8; i++) { const y = Math.round(to.h * i / 8); gl.scissor(0, y, to.w, Math.round(to.h * (i + 1) / 8) - y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
    gl.disable(gl.SCISSOR_TEST);
  };
  const bind = (x, on) => { gl.activeTexture(gl.TEXTURE0 + x.slot); gl.bindTexture(gl.TEXTURE_2D, on ? x.tex : null); };
  const see = (t) => { // everything the scene says about one moment
    const n = scene.numbers?.(t) ?? {}, l = {colour: '#ffffff', power: 3, size: .03, fill: 1, haze: 0, ...scene.light(t, n)}, c = {lens: 2, sharp: .8, blur: 1, exposure: 1, ...scene.camera(t, n)}, f = unit(sub(c.look, c.eye));
    return {t, n, l, c, f, focus: dot(sub(c.focus ?? c.look, c.eye), f)};
  };
  const give = ({t, n, l, c, focus}, w = SW, h = SH) => {
    for (const [k, v] of Object.entries({...n, time: t, res: [w, h], eye: c.eye, look: c.look, lensing: [c.lens, focus, c.sharp, c.blur], keyAt: l.from, keyCol: colour(l.colour).map((x) => x * l.power), keySize: l.size, fill: l.fill, haze: l.haze})) main.set(k, v);
    if (balls) main.fours('balls', scene.bounds(n, t).flat());
  };
  const paint = ({t, n}, list = boards) => { for (const b of list) { b.g.setTransform(1, 0, 0, 1, 0, 0); b.g.clearRect(0, 0, b.width, b.height); b.draw(b.g, t, n); gl.activeTexture(gl.TEXTURE0 + b.slot); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b.g.canvas); gl.generateMipmap(gl.TEXTURE_2D); } };

  // ---- the smear of fast movement: a picture is the light of half the time until the next one, as in a film camera
  const live = boards.filter((b) => b.draw.length > 1), ticks = /\btime\b/.test(`${scene.place}\n${scene.hero}`); // live: signs that change with time; ticks: the shader code uses the second itself
  const [hint, needs] = most ? [target(2, Math.ceil(SW / 4), Math.ceil(SH / 4), MIP, HOLD), target(2, Math.ceil(SW / 16), Math.ceil(SH / 16), gl.NEAREST, HOLD)] : [];
  const small = (x, w, h) => { give(x, w, h); pass({...raw, w, h}, 3); };
  // how far the camera moves the picture between two moments, in dots, at the distance that is sharp
  const travel = (a, b) => {
    const side = (x) => unit(cross(x.f, [0, 1, 0])), on = (x, p) => { const v = sub(p, x.c.eye), z = Math.max(dot(v, x.f), .01) / x.c.lens / Math.min(SW, SH); return [dot(v, side(x)) / z, dot(v, cross(side(x), x.f)) / z]; };
    return Math.max(...[0, 1, -1].map((k) => a.c.eye.map((v, i) => v + a.focus * (a.f[i] + side(a)[i] * k * SW / 2 / Math.min(SW, SH) / a.c.lens))).map((p) => Math.hypot(...sub(on(a, p), on(b, p)))));
  };
  // The time the picture at second t is open. It never reaches over a cut: that would show a ghost of the other shot.
  const open = (t) => {
    let a = Math.max(0, t - .25 / fps), b = t + .25 / fps;
    const trim = (look, least) => { const before = jump(a, t, look, least), after = jump(t, b, look, least); if (before) a = before[1]; if (after) b = after[0]; };
    trim((x) => { const {n, l, c} = see(x); return [Object.values(n), c.eye, c.look, c.lens, l.from, l.power, colour(l.colour)].flat(3); }, 1e-4);
    // a cut inside the shader code shows only in the picture: 8 by 4 parts of a very small one
    if (ticks) trim((x) => { const got = new Float32Array(64 * 32 * 4), parts = Array(96).fill(0); small(see(x), 64, 32); gl.readPixels(0, 0, 64, 32, gl.RGBA, gl.FLOAT, got); got.forEach((v, i) => { const k = i % 4, d = i >> 2; if (k < 3) parts[((d >> 6 >> 3) * 8 + ((d & 63) >> 3)) * 3 + k] += Math.sqrt(Math.max(v, 0) / (1 + v)) / 64; }); return parts; }, .02);
    return [a, b];
  };
  // Lays moments of the open time over each other in `raw`, only where something moves, and more of them where it goes far. False: nothing moves.
  const smear = (t) => {
    const [a, b] = open(t), got = new Float32Array(needs.w * needs.h * 4), at = (x) => { const s = see(x); paint(s, live); return s; };
    small(at(a), hint.w, hint.h); bind(raw, true); give(at(b), hint.w, hint.h); pass(hint, 4); bind(raw, false);
    bind(hint, true); gl.generateMipmap(gl.TEXTURE_2D); main.whole('firstT', 2); main.set('res', [needs.w, needs.h]); main.set('stageStep', [travel(see(a), see(b)), most, 0]); pass(needs, 6);
    gl.readPixels(0, 0, needs.w, needs.h, gl.RGBA, gl.FLOAT, got); bind(needs, true);
    const counts = [4, 8, 16, 32].filter((n) => got.includes(n)); if (!counts.length) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, raw.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const n of counts) for (let i = 0; i < n; i++) { give(at(a + (b - a) * (i + .5) / n)); main.set('stageStep', [i, most, n]); pass(raw, 5); }
    gl.disable(gl.BLEND); return true;
  };
  function drawAt(t) {
    const now = see(t), {l, c, focus} = now;
    paint(now); gl.useProgram(main.p); for (const x of [env, raw, done]) bind(x, false);
    give(now); main.set('stageStep', [0, 0, 0]);
    main.whole('firstT', 1); main.whole('gritT', 3); shapes.forEach(([k], i) => main.whole(k + 'T', 4 + i)); boards.forEach((b) => main.whole(b.name, b.slot));
    pass(env, 0); bind(env, true); gl.generateMipmap(gl.TEXTURE_2D);
    const moves = most > 0 && smear(t);
    if (most) { paint(now, live); give(now); if (!moves) main.set('stageStep', [0, 0, 0]); }
    pass(raw, 1); bind(done, false); main.whole('firstT', 1); bind(raw, true); pass(done, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(done, true); gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(lens.p); lens.whole('src', 2); lens.set('res', [SW, SH]); lens.set('time', t); lens.set('expo', c.exposure); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (dust) floating(t, focus, c.blur, colour(l.colour));
    if (gl.isContextLost()) document.documentElement.style.filter = 'brightness(0)'; // words over an empty picture would hide the loss from the check
    if (gl.isContextLost()) throw new Error('The graphics chip gave up on this picture: make the scene simpler, or the drawn (flat) version.');
    say(t);
  }
  function floating(t, focus, blur, tint) { // specks adrift in the air, most of them out of focus
    const list = [], drift = (i, k, v) => { const x = chance(i, k) + t * v * (.5 + chance(i, k + 9)); return (x - Math.floor(x)) * 2 - 1; };
    for (let i = 0; i < scene.specks; i++) { const off = Math.abs(1 - 1 / (.45 + .75 * chance(i, 1))); list.push(drift(i, 2, .02), drift(i, 3, -.012), (3 + 3 * chance(i, 4) + 26 * off * blur) * Math.min(SW, SH) / 1080, (.4 + .6 * Math.sin(t * 1.4 + i * 2.4) ** 2) * chance(i, 5) * .3 / (1 + 5 * off)); }
    gl.useProgram(dust.p); dust.set('col', tint); gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, scene.specks); gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  // film.mjs asks how long pictures take: reading one dot back makes the page wait until the picture is really there
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let now = window.__hfThreeTime || 0, ready = false;
  addEventListener('hf-seek', (e) => { now = e.detail.time; if (ready) drawAt(now); });
  return Promise.all([...document.fonts].map((f) => f.load())).then(() => {
    // only now: a shape may be a letter
    shapes.forEach(([, draw], i) => { texture(4 + i, gl.LINEAR, HOLD); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 256, 256, 0, gl.RED, gl.FLOAT, outline(draw)); });
    ready = true; drawAt(now);
    if (ask.has('probe')) { wait(); console.log('STAGE ' + JSON.stringify({took: ask.get('probe').split(',').map((t) => { const a = performance.now(); drawAt(+t); wait(); return performance.now() - a; })})); }
  });
}
// The renderer waits for this promise, so no picture is taken before the letters are here.
globalThis.film = Object.assign((scene) => {
  const drawn = new Promise((done) => done(start(scene))).catch((e) => { console.log('STAGE ' + JSON.stringify({error: `${e.message}\n${e.stack}`})); throw e; });
  (window.__hf ??= {}).buildReady = {...window.__hf.buildReady, stage: drawn};
}, {jump, overlay}); // real.mjs lays the same words over clips
})();
