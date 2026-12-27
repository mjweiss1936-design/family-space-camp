// The last thing that happens to every picture: bright things glow past their edges, colors get richer,
// corners get a little darker, and views from high up get the shallow focus of a tiny model village.
import * as THREE from 'three';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o });

export class Look {
  // levels: how far the glow spreads
  constructor(r, { levels = 6, samples = 4 } = {}) {
    this.r = r; this.levels = levels; this.samples = samples; const X = r.getContext(); this.off = !(X.getExtension('EXT_color_buffer_float') || X.getExtension('EXT_color_buffer_half_float')); this.w = this.h = 0; this.mips = []; this.ups = [];
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const v = x => ({ value: x }), V2 = () => v(new THREE.Vector2());
    const DOWN = `varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform vec2 cut;
vec4 s(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(40.));c=mix(vec3(0.),c,greaterThanEqual(c,vec3(0.)));
#ifdef FIRST
float b=max(c.r,max(c.g,c.b)),k=clamp(b-cut.x+cut.y,0.,2.*cut.y);k=k*k/(4.*cut.y+1e-4);c*=max(k,b-cut.x)/max(b,1e-4);return vec4(c,1.)/(1.+b*.35);
#else
return vec4(c,1.);
#endif
}
void main(){vec4 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));gl_FragColor=vec4(c.rgb/c.w,1.);}`;
    this.first = pass({ t: v(null), px: V2(), cut: v(new THREE.Vector2(1, .35)) }, DOWN, { FIRST: 1 }); this.down = pass({ t: v(null), px: V2(), cut: v(new THREE.Vector2()) }, DOWN);
    this.up = pass({ t: v(null), b: v(null), px: V2(), k: v(.8) }, `varying vec2 u;uniform sampler2D t,b;uniform vec2 px;uniform float k;vec3 s(float x,float y){return texture2D(t,u+vec2(x,y)*px).rgb;}
void main(){vec3 c=(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.)+(s(-.5,-.5)+s(.5,-.5)+s(-.5,.5)+s(.5,.5))*2.)/12.;gl_FragColor=vec4(mix(texture2D(b,u).rgb,c,k),1.);}`);
    this.end_ = pass({ t: v(null), b: v(null), f: v(null), glow: v(.7), expo: v(1.05), sat: v(1.1), con: v(.22), vig: v(.3), lift: v(new THREE.Color(0, 0, 0)), warm: v(new THREE.Color(1, 1, 1)), tilt: v(0), band: v(new THREE.Vector3(.5, .16, .5)), jolt: v(0), time: v(0), asp: v(1.7), edge: v(new THREE.Color(0, 0, 0)) }, `varying vec2 u;uniform sampler2D t,b,f;uniform float glow,expo,sat,con,vig,tilt,jolt,time,asp;uniform vec3 lift,warm,band,edge;
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float q=1.-.0576/(p-.52);c*=q/p;float g=1.-1./(.15*(p-q)+1.);return mix(c,vec3(q),g);}
void main(){vec2 d=u-.5;vec3 c;
if(jolt>.01){vec2 o=d*jolt*.012;c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b);}else c=texture2D(t,u).rgb;c=mix(vec3(0.),c,greaterThanEqual(c,vec3(0.)));
if(tilt>.01){float a=smoothstep(band.y,band.y+band.z,abs(u.y-band.x))*tilt;c=mix(c,texture2D(f,u).rgb,a);}
c+=texture2D(b,u).rgb*glow;c=neutral(max(c,0.)*expo*warm);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(.41666))-.055,step(.0031308,c));
c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,sat);c=mix(c,c*c*(3.-2.*c),con);c+=lift*(1.-c)*(1.-c);
float r=length(d*vec2(min(asp,1.9)*.72,1.));c*=1.-vig*smoothstep(.3,.95,r);c+=edge*smoothstep(.28,.8,r);
c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`);
    this.mood();
  }
  // How a scene wants to look. Anything left out goes back to normal.
  mood({ glow = .8, cut = 1, soft = .35, expo = 1.05, sat = 1.1, con = .25, vig = .36, lift = '#02040c', warm = '#ffffff', tilt = 0, band = [.5, .16, .5], spread = .6 } = {}) { const U = this.end_.uniforms; U.glow.value = glow; U.expo.value = expo; U.sat.value = sat; U.con.value = con; U.vig.value = vig; U.lift.value.set(lift).convertLinearToSRGB(); U.warm.value.set(warm); U.tilt.value = tilt; U.band.value.set(...band); this.first.uniforms.cut.value.set(cut, soft); this.up.uniforms.k.value = spread; }
  // the shallow focus of a tiny model village, 0 to 1
  blur(k) { this.end_.uniforms.tilt.value = k; }
  size(w, h) {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (w === this.w && h === this.h) return; this.free(); this.w = w; this.h = h; this.main = target(w, h, { depthBuffer: true, samples: this.samples }); this.end_.uniforms.asp.value = w / h;
    let a = w, b = h; for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(target(a, b)); if (i < this.levels - 1) this.ups.push(target(a, b)); }
  }
  // how finely to draw: samples smooth the edges, levels spread the glow
  grade(samples, levels) { if (samples === this.samples && levels === this.levels) return; this.samples = samples; this.levels = levels; const { w, h } = this; this.w = 0; if (w) this.size(w, h); }
  free() { this.main?.dispose(); this.soft?.forEach(t => t.dispose()); this.soft = null; for (const t of [...this.mips, ...this.ups]) t.dispose(); this.mips = []; this.ups = []; this.w = 0; }
  begin() { this.r.setRenderTarget(this.main); this.r.clear(); }
  blit(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  end({ jolt = 0, time = 0, edge = null } = {}) {
    const { r, mips: M, ups: S } = this, n = this.levels, auto = r.autoClear; r.autoClear = false; const F = this.first.uniforms, D = this.down.uniforms, U = this.up.uniforms, E = this.end_.uniforms;
    F.t.value = this.main.texture; F.px.value.set(1 / this.w, 1 / this.h); this.blit(this.first, M[0]); for (let i = 1; i < n; i++) { const s = M[i - 1]; D.t.value = s.texture; D.px.value.set(1 / s.width, 1 / s.height); this.blit(this.down, M[i]); }
    let last = M[n - 1]; for (let i = n - 2; i >= 0; i--) { U.t.value = last.texture; U.b.value = M[i].texture; U.px.value.set(1 / last.width, 1 / last.height); this.blit(this.up, S[i]); last = S[i]; }
    if (E.tilt.value > .01) { // the out-of-focus copy
      this.soft ||= [2, 4, 8, 4].map(k => target(this.w / k | 0, this.h / k | 0)); let s = this.main; for (const [i, t] of this.soft.entries()) { if (i < 3) { D.t.value = s.texture; D.px.value.set(1 / s.width, 1 / s.height); this.blit(this.down, t); } else { U.t.value = s.texture; U.b.value = s.texture; const k = U.k.value; U.k.value = 0; D.t.value = s.texture; D.px.value.set(1 / s.width, 1 / s.height); this.blit(this.down, t); U.k.value = k; } s = t; } E.f.value = s.texture;
    }
    E.t.value = this.main.texture; E.b.value = last.texture; E.jolt.value = jolt; E.time.value = time % 61; if (edge) E.edge.value.copy(edge); else E.edge.value.setRGB(0, 0, 0); this.blit(this.end_, null); r.autoClear = auto;
  }
}

// What shiny things reflect indoors: long ceiling lamps, cool walls, a glowing window ahead and a darker floor.
export function studio(r, { a = '#5a6694', b = '#d3dcf6', c = '#8fdcff', lamp = 7 } = {}) {
  const s = new THREE.Scene(), C = k => ({ value: new THREE.Color(k) }), p = new THREE.PMREMGenerator(r), auto = r.autoClear, tone = r.toneMapping; r.autoClear = true; r.toneMapping = THREE.NoToneMapping;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: C(a), b: C(b), c: C(c), k: { value: lamp } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 a,b,c;uniform float k;float bar(vec2 q,vec2 s){vec2 e=smoothstep(s+.08,s-.08,abs(q));return e.x*e.y;}
void main(){vec3 v=normalize(d);vec3 q=mix(a*.42,b*.62,smoothstep(-.35,.55,v.y));q*=.86+.14*smoothstep(.0,.1,abs(fract(v.y*3.)-.5));if(v.y>.02){vec2 p=v.xz/v.y;float l=0.;for(int i=-1;i<2;i++){l+=bar(p-vec2(-.95,float(i)*2.3),vec2(.24,.9))+bar(p-vec2(.95,float(i)*2.3),vec2(.24,.9));}q+=vec3(1.,.97,.92)*k*l*smoothstep(.05,.3,v.y);}
q+=c*1.5*smoothstep(.55,.95,-v.z)*smoothstep(.5,.0,abs(v.y-.12));gl_FragColor=vec4(q,1.);}` }))); const t = p.fromScene(s, .015); p.dispose(); r.autoClear = auto; r.toneMapping = tone; return t.texture;
}
// The same for the open air or open space: whatever sky was painted.
export function skyEnv(r, cube) { const p = new THREE.PMREMGenerator(r), auto = r.autoClear, tone = r.toneMapping; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; const t = p.fromCubemap(cube); p.dispose(); r.autoClear = auto; r.toneMapping = tone; t.texture.free = () => t.dispose(); return t.texture; }
let hall; // one of those is enough for a page
export const indoors = r => hall ||= studio(r);

// Keeps the picture smooth. If pictures come too slowly, draw them a step less finely; if that does not help,
// something else sets the pace (a phone saving its battery, for one), so go back up and leave it alone.
export class Pace {
  constructor(steps, use) { this.steps = steps; this.use = use; this.i = 0; this.t = []; this.rest = 150; this.slow = 0; use(steps[0]); }
  go(i) { this.i = i; this.use(this.steps[i]); this.rest = 40; this.t = []; }
  // after a change of scene the first pictures always take longer
  pause(n = 120) { this.rest = Math.max(this.rest, n); this.t = []; }
  frame(ms) { // milliseconds since the last picture
    if (this.off || ms > 300) return; if (this.rest > 0) { this.rest--; return; } this.t.push(ms); if (this.t.length < 90) return; const m = this.t.sort((a, b) => a - b)[58]; this.t = [];
    if (m < 20.5) { this.slow = 0; return; } if (!this.slow) { this.slow = m; this.from = this.i; } else if (this.i >= this.from + 2 && m > this.slow * .88) { this.off = true; this.go(this.from); return; }
    if (this.i < this.steps.length - 1) this.go(this.i + 1); else this.off = true;
  }
}
