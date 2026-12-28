// The trial island: baked light, layered surfaces and a painted distance.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GAIN = 1.30, FLOOR = 1.31, R0 = 7.5, A0 = 24, A1 = 156, EYE = 1.5;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Walking height: the lawn, the central stair and the terrace.
export function heightAt(x, z) {
  const y = -z, r = Math.hypot(x, y), a = Math.atan2(y, x) * 180 / Math.PI;
  if (Math.abs(x) < 1.8 && y > 5.35 && y < 7.6) return Math.min(FLOOR, FLOOR * (y - 5.2) / 2.2);
  return r > R0 - .1 && a > A0 && a < A1 ? FLOOR : 0;
}
export async function island(canvas, { hands, onProgress = () => {}, base = './', quality } = {}) {
  const phone = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(62, 1, .05, 600); scene.add(camera); camera.rotation.order = 'YXZ';
  const TOTAL = 16; let got = 0; const tick = (x) => { onProgress(++got / TOTAL); return x; };
  const tl = new T.TextureLoader(), aniso = Math.min(phone ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
  const tex = async (n, { srgb, repeat, uv = 0, flip = true } = {}) => { const t = await tl.loadAsync(`${base}${n}.webp`); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(repeat); } t.channel = uv; t.flipY = flip; t.anisotropy = /^(stone|moss)$/.test(n) ? aniso : 1; return tick(t); };
  const [info, glb, plants, sky, light, wear, cliffLight, stone, stoneN, moss, mossN, bark, barkN, blossom, ivy, fern] = await Promise.all([
    fetch(base + 'island.json').then((r) => r.json()).then(tick), new GLTFLoader().loadAsync(base + 'island.glb').then(tick), fetch(base + 'plants.bin').then((r) => r.arrayBuffer()).then(tick),
    tex('sky', { srgb: true }), tex('still-light', { srgb: true, uv: 1, flip: false }), tex('still-wear', { uv: 1, flip: false }), tex('cliff-light', { srgb: true, uv: 1, flip: false }),
    // Coordinates are stored divided by sixteen; Blender's V runs the other way.
    ...['stone', 'stone-n', 'moss', 'moss-n', 'bark', 'bark-n'].map((n) => tex(n, { srgb: !n.endsWith('-n'), repeat: 16, flip: false })), ...['blossom', 'ivy', 'fern'].map((n) => tex(n, { srgb: true }))]);
  const sunDir = new T.Vector3(...info.sun), time = { value: 0 }, SUN = new T.Color(1, .74, .48);

  // ---- the painted distance also feeds every reflection ----
  sky.wrapS = T.RepeatWrapping; sky.minFilter = T.LinearMipmapLinearFilter; const plain = new T.DataTexture(new Uint8Array([40, 235, 128, 255]), 1, 1); plain.needsUpdate = true;
  const shell = new T.SphereGeometry(400, 48, 32); const dome = new T.Mesh(shell, new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uSky: { value: sky } }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;uniform sampler2D uSky;void main(){vec3 d=normalize(vD);gl_FragColor=vec4(textureLod(uSky,vec2(atan(d.x,-d.z)*.1591549+.5,asin(d.y)*.3183099+.5),0.).rgb,1.);
#include <colorspace_fragment>
}` })); dome.frustumCulled = false; dome.renderOrder = 9; scene.add(dome); sky.generateMipmaps = true;
  // ---- surfaces: the light is already in the bake, so each pixel only layers detail over it ----
  const shared = { uTime: time, uSun: { value: sunDir }, uSunColor: { value: SUN }, uSky: { value: sky } };
  const SKY = `uniform sampler2D uSky;vec3 skyAt(vec3 d,float lod){return textureLod(uSky,vec2(atan(d.x,-d.z)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),lod).rgb;}`;
  const AIR = `vec3 air(vec3 c,vec3 p){vec3 q=p-cameraPosition;float far=length(q);return mix(c,vec3(.92,.66,.58)+vec3(.34,.14,-.02)*pow(max(dot(q/far,uSun),0.),4.),1.-exp(-max(far-6.,0.)*.0065));}`;
  const END = '\ngl_FragColor.rgb=max(vec3(0.),mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1))),gl_FragColor.rgb,1.15));gl_FragColor.rgb*=gl_FragColor.rgb/(gl_FragColor.rgb+.035);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  function surface(kind, { map, normalMap, bump = 1, lightMap = light, wearMap = wear } = {}) {
    return new T.ShaderMaterial({ vertexColors: true, defines: { [kind.toUpperCase()]: 1, ...(map ? { MAP: 1 } : {}) }, uniforms: { ...shared, map: { value: map }, bumpMap: { value: normalMap }, light: { value: lightMap }, wear: { value: wearMap }, moss: { value: moss }, uGain: { value: info.range * GAIN }, uBump: { value: bump } },
      vertexShader: `attribute vec2 uv1;varying vec2 vUv,vL;varying vec3 vW,vN,vC;void main(){vUv=uv*16.;vL=uv1;vW=position;vN=normal;vC=color.rgb*color.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv,vL;varying vec3 vW,vN,vC;uniform sampler2D map,bumpMap,light,wear,moss;uniform vec3 uSun,uSunColor;uniform float uGain,uBump;${SKY}${AIR}
void main(){vec3 L=texture2D(light,vL).rgb*uGain,k=texture2D(wear,vL).rgb,N=normalize(vN),V=normalize(cameraPosition-vW),c=vC,n=N;float ao=k.g,big=k.b,up=N.y,lit=smoothstep(.9,2.1,L.r),gloss=0.,wet=0.,green=0.;
#ifdef MAP
 c*=texture2D(map,vUv).rgb;vec3 b=texture2D(bumpMap,vUv).rgb;vec2 slope=(b.rg*2.-1.)*uBump;
#endif
#ifdef STONE
 float edge=k.r*smoothstep(.35,.8,ao);
 green=smoothstep(.65,.84,(1.-ao)*.55+max(up,0.)*.10+big*.55+b.b*.16-smoothstep(.0,5.,vW.y)*.10);
 c*=mix(vec3(1.),vec3(.66,.58,.52),smoothstep(.5,1.,1.-ao)*.6);c*=mix(vec3(1.08,1.03,.96),vec3(.80,.76,.80),smoothstep(.35,.75,big));c=mix(c,c*1.20+.07,edge*.8*(1.-green));
 wet=smoothstep(.50,.36,big+b.b*.12)*smoothstep(.96,.99,up)*(1.-smoothstep(.2,1.2,vW.y))*(1.-green)*smoothstep(3.1,3.5,length(vW.xz));c*=1.-.42*wet;slope*=1.-.95*wet;gloss=.10+edge*.10;
#endif
#ifdef TURF
 c*=mix(vec3(.78,.76,.62),vec3(1.28,1.08,.78),big)*1.15;c=mix(c,vec3(.23,.15,.10)*(.6+b.b),smoothstep(.55,.85,(1.-ao)*.7+b.b*.2));
#endif
#ifdef BARK
 green=smoothstep(.52,.72,max(up,0.)*.35+big*.42+(1.-ao)*.30);c=mix(vec3(dot(c,vec3(.33))),c,.62)*1.3;
#endif
 if(green>.01)c=mix(c,texture2D(moss,vUv*1.7).rgb*vec3(1.05,1.,.8),green);
#ifdef MAP
 vec3 dx=dFdx(vW),dy=dFdy(vW);vec2 ux=dFdx(vUv),uy=dFdy(vUv);vec3 p1=cross(dy,N),p2=cross(N,dx),t=p1*ux.x+p2*uy.x,q=p1*ux.y+p2*uy.y;float m=inversesqrt(max(max(dot(t,t),dot(q,q)),1e-12));n=normalize(N+(t*slope.x+q*slope.y)*m*(1.+.5*green));
#endif
 // The bake knows the shape; the fine relief bends that light.
 float bent=(.32+max(dot(n,uSun),0.))/(.32+max(dot(N,uSun),0.));L*=mix(vec3(.90,.93,1.06),vec3(1.10,.97,.78),lit);vec3 o=c*L*mix(1.+.5*(n.y-N.y),clamp(bent,.3,1.8),lit)*mix(.68,1.,smoothstep(.1,.8,ao));
 vec3 H=normalize(uSun+V);float seen=clamp(L.r*.35+L.b*.35,.08,1.);
#ifdef GOLD
 float dull=smoothstep(.35,.9,(1.-ao)*.8+big*.35);c*=mix(1.,.45,dull);vec3 R=reflect(-V,n);float f=pow(1.-max(dot(n,V),0.),4.);o=c*L*.30+mix(vec3(1.),vec3(1.6),f)*c*skyAt(R,mix(3.,5.5,dull))*seen*2.3+c*uSunColor*lit*(pow(max(dot(n,H),0.),mix(160.,24.,dull))*mix(7.,1.2,dull)+.35*max(dot(n,uSun),0.));
#else
 o+=uSunColor*lit*pow(max(dot(n,H),0.),22.)*gloss*2.*(1.-green);
 if(wet>.01){vec3 R=reflect(-V,n);R.y=abs(R.y);float f=.04+.96*pow(1.-max(dot(n,V),0.),4.);o+=wet*(f*skyAt(R,2.5)*(.35+.65*seen)*1.3+uSunColor*lit*pow(max(dot(n,H),0.),420.)*9.);}
#endif
 gl_FragColor=vec4(air(o,vW),1.);${END}}` });
  }
  const mats = {
    stone: surface('stone', { map: stone, normalMap: stoneN, bump: 1.0 }), turf: surface('turf', { map: moss, normalMap: mossN, bump: 1.2 }), bark: surface('bark', { map: bark, normalMap: barkN, bump: 1.2 }), gold: surface('gold'),
    cliff: surface('bark', { map: stone, normalMap: stoneN, bump: 1.5, lightMap: cliffLight, wearMap: plain }),
  };
  // Crystal: a bright rim, the sky on its faces and slow veins of light inside.
  const crystal = (tint) => new T.ShaderMaterial({ vertexColors: !tint, uniforms: { ...shared, uTint: { value: new T.Color(tint || 0xffffff) } }, defines: tint ? { LONE: 1 } : {},
    vertexShader: `varying vec3 vW,vN,vC,vO;uniform vec3 uTint;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vO=position;vN=mat3(modelMatrix)*normal;
#ifdef LONE
 vC=uTint;
#else
 vC=color.rgb*color.rgb;
#endif
 gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW,vN,vC,vO;uniform vec3 uSun,uSunColor;uniform float uTime;${SKY}${AIR}void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=max(dot(N,V),0.),f=pow(1.-nv,3.),warm=step(1.6,vC.r/max(vC.b,.01));vec3 q=(vO-V*.35)*4.5+N*1.7;float vein=sin(q.x+sin(q.y*1.7+q.z))*sin(q.z*1.3+sin(q.x*.8))*.5+.5,thru=pow(max(dot(-V,uSun),0.),2.);
 vec3 inner=mix(vC*vC,vC,.35);inner*=mix(1.5,.72,smoothstep(.1,.9,nv))*(.75+.5*vein);vec3 o=inner*(.62+.85*max(dot(N,uSun),0.)+1.1*thru)+mix(vec3(.62,.30,1.),vec3(1.,.55,.18),warm)*(pow(vein,5.)*.45+f*.9+warm*1.6+(1.-warm)*.22*smoothstep(1.3,.0,vW.y))*(.88+.12*sin(uTime*1.4+vO.x))+skyAt(reflect(-V,N),2.)*(.05+.55*f)+uSunColor*pow(max(dot(N,normalize(uSun+V)),0.),90.)*3.;gl_FragColor=vec4(air(o,vW),1.);${END}}` });
  mats.crystal = crystal();
  glb.scene.traverse((m) => { if (!m.isMesh) return; const name = m.material.name; m.material = mats[m.name.startsWith('cliff') || m.parent?.name.startsWith('cliff') ? 'cliff' : name] || mats.stone; m.matrixAutoUpdate = false; m.updateMatrix(); }); scene.add(glb.scene);

  // ---- plants: one draw each, lit by the light found at each spot ----
  const wind = `float gust=sin(uTime*1.1+at.x*.5+at.z*.35)*.6+sin(uTime*2.7+at.x*1.3+at.z)*.4;`;
  function field(kind, geometry, { map, facing = 'up', sway = .05, back = .4, tint = [0xffffff], cut = .45, share = 1, shine = 1.0, loose = false } = {}) {
    const [from, all] = info.plants[kind] || [0, 0], count = Math.floor(all * share); if (!count) return;
    const src = new Float32Array(plants, from * 4, all * 10), g = new T.InstancedBufferGeometry(); g.index = geometry.index; for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
    const a = new Float32Array(count * 4), b = new Float32Array(count * 4), c = new Float32Array(count * 4), col = new T.Color();
    for (let i = 0; i < count; i++) { const p = src.subarray(i * 10, i * 10 + 10); a.set([p[0], p[1], p[2], p[6]], i * 4); b.set([p[3], p[4], p[5], p[7]], i * 4); col.setHex(tint[i % tint.length]); const v = .86 + .28 * ((i * .618) % 1); c.set([col.r * v, col.g * v, col.b * v, p[8] + .001 + Math.floor(p[9] * 100)], i * 4); }
    g.setAttribute('at', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('nose', new T.InstancedBufferAttribute(b, 4)); g.setAttribute('hue', new T.InstancedBufferAttribute(c, 4)); g.instanceCount = count;
    const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: time, uSun: shared.uSun, uSunColor: shared.uSunColor, map: { value: map || null }, uPush: push }, defines: { ...(map ? { MAP: 1 } : {}), ...(facing === 'up' ? { UP: 1 } : {}), ...(loose ? { LOOSE: 1 } : {}) },
      vertexShader: `attribute vec4 at,nose,hue;varying vec2 vUv;varying vec3 vN,vC,vP;varying vec2 vL;uniform float uTime;uniform vec3 uPush;
void main(){vUv=uv;vec3 n=normalize(nose.xyz);float s=sin(nose.w),c=cos(nose.w);vec3 p=position;vec3 nn=normal;
#ifdef UP
 p.xz=mat2(c,s,-s,c)*p.xz;nn.xz=mat2(c,s,-s,c)*nn.xz;p*=at.w;${wind}float bend=p.y*p.y;p.xz+=vec2(.8,.5)*gust*bend*${(sway * 6).toFixed(3)};
 vec2 away=at.xz+p.xz-uPush.xz;float near=smoothstep(.75,.0,length(away))*step(abs(at.y-uPush.y),.7);p.xz+=normalize(away+.001)*near*p.y*.9;p.y*=1.-near*.55;p+=at.xyz;
#else
 
#ifdef LOOSE
 n=normalize(n+.95*normalize(vec3(sin(at.x*91.7+at.z*37.1),cos(at.y*83.3+at.x*51.9),sin(at.z*71.3+at.y*29.7))+.001));
#endif
 vec3 t=normalize(cross(abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.),n)),b=cross(n,t);p.xy=mat2(c,s,-s,c)*p.xy;${wind}p=at.xyz+(t*p.x+b*p.y+n*p.z)*at.w+(t*.7+b*.4)*gust*${sway.toFixed(3)};nn=normalize(t*nn.x+b*nn.y+n*nn.z);nn=normalize(nn*.30+nose.xyz);
#endif
 vN=nn;vC=hue.rgb;vL=vec2(fract(hue.w),floor(hue.w)*.01);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 vUv;varying vec3 vN,vC,vP;varying vec2 vL;uniform sampler2D map;uniform vec3 uSun,uSunColor;
void main(){vec3 c=vC;
#ifdef MAP
 vec4 t=texture2D(map,vUv);if(t.a<${cut.toFixed(2)})discard;c*=t.rgb;
#else
 c*=mix(.45,1.15,vUv.y);
#endif
 float d=dot(normalize(vN),uSun);vec3 v=normalize(cameraPosition-vP);float thru=pow(max(dot(-v,uSun),0.),3.);
 vec3 l=uSunColor*vL.x*(max(d,0.)*1.9+${back.toFixed(2)}*(.35+max(-d,0.)*.7+thru*2.2))+mix(vec3(.34,.27,.36),vec3(.62,.60,.92),vN.y*.5+.5)*(.35+.85*vL.y)*${shine.toFixed(2)};
 c*=l;float far=length(vP-cameraPosition);c=mix(c,vec3(.92,.66,.58),1.-exp(-max(far-6.,0.)*.0065));gl_FragColor=vec4(c,1.);${END}
}` });
    const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o;
  }
  const push = { value: new T.Vector3(0, -9, 0) };
  // A tuft of curved blades, as real geometry: no see-through pixels to pay for.
  function tuft(n, h, w) { const P = [], N = [], U = [], I = []; for (let k = 0; k < n; k++) { const a = k * 2.4 + .3, r = .05 + .05 * (k % 3), lean = .10 + .16 * ((k * .618) % 1), H = h * (.65 + .5 * ((k * .377) % 1)), dx = Math.cos(a), dz = Math.sin(a), x = dx * r, z = dz * r, b = P.length / 3; for (const [t, q] of [[0, 1], [.55, .7]]) for (const s of [-1, 1]) { P.push(x - dz * w * q * s + dx * lean * t * t, H * t, z + dx * w * q * s + dz * lean * t * t); N.push(dx * .3, 1, dz * .3); U.push(0, t); } P.push(x + dx * lean, H, z + dz * lean); N.push(dx * .3, 1, dz * .3); U.push(0, 1); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
  function cross(w, h, n) { const P = [], N = [], U = [], I = []; for (let k = 0; k < n; k++) { const a = k * Math.PI / n, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, b = P.length / 3; P.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s); for (let i = 0; i < 4; i++) N.push(0, 1, 0); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
  // Slightly cupped cards look fuller from the side.
  const cup = new T.PlaneGeometry(1, 1, 2, 2); { const p = cup.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.55 * (p.getX(i) ** 2 + p.getY(i) ** 2)); cup.computeVertexNormals(); }
  function daisy() { const P = [], N = [], U = [], I = []; for (let f = 0; f < 3; f++) { const ox = [.0, .13, -.10][f], oz = [.05, -.08, -.10][f], h = [.34, .26, .22][f]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = P.length / 3; P.push(ox, h, oz, ox + Math.cos(a - .42) * .062, h + .022, oz + Math.sin(a - .42) * .062, ox + Math.cos(a + .42) * .062, h + .022, oz + Math.sin(a + .42) * .062); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); U.push(0, .55, 0, 1, 0, 1); I.push(b, b + 1, b + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
  field('blossom', cup, { map: blossom, facing: 'out', sway: .035, back: 1.05, tint: [0xffffff, 0xfff2f6, 0xffe2ec], shine: 1.35, loose: true });
  field('ivy', cup, { map: ivy, facing: 'out', sway: .012, back: .4, tint: [0xffffff, 0xf4ffd8, 0xd8f0d0] });
  field('fern', cross(1.15, .95, 3), { map: fern, sway: .05, back: .5, tint: [0xe0dda8, 0xc6cc98] });
  field('grass', tuft(9, .34, .012), { sway: .10, back: .55, tint: [0x8ca14a, 0x788f42, 0xa5ae58, 0x68823f] });
  field('flower', daisy(), { sway: .08, back: .4, tint: [0xffffff, 0xd9a5ff, 0xffd76a, 0xffa3cf], shine: 1.2 });
  const flake = new T.PlaneGeometry(1, 1.25); field('petal', flake, { facing: 'out', sway: 0, back: .3, tint: [0xffa9ca, 0xffc7dc, 0xf58fb8] });

  // ---- water ----
  const ripple = `vec2 rip(vec2 p){vec2 n=vec2(0.);for(int i=0;i<4;i++){float f=float(i),a=f*2.4+.4;vec2 d=vec2(cos(a),sin(a));float k=2.2+f*3.1;n+=d*cos(dot(p,d)*k+uTime*(1.1+f*.33))*(.075/(1.+f*.25));}return n;}`;
  const water = (deep, shallow) => new T.ShaderMaterial({ transparent: true, uniforms: { ...shared, uDeep: { value: new T.Color(deep) }, uShallow: { value: new T.Color(shallow) } }, vertexShader: 'varying vec3 vW;varying vec2 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW;varying vec2 vR;uniform float uTime;uniform vec3 uSun,uSunColor,uDeep,uShallow;${SKY}${AIR}${ripple}void main(){vec3 V=normalize(cameraPosition-vW);vec2 w=rip(vW.xz*2.);vec3 N=normalize(vec3(-w.x*.5,1.,-w.y*.5));float rr=length(vR),f=.03+.97*pow(1.-max(dot(N,V),0.),4.);
 vec2 g=vW.xz*2.6+w*2.4;float ca=pow(1.-abs(sin(g.x+sin(g.y*1.3+uTime*.6))*sin(g.y*1.1-sin(g.x*1.2-uTime*.5))),6.);vec3 body=mix(uDeep,uShallow,smoothstep(.25,1.,rr)*.8+w.x*.6)+vec3(.35,.75,.70)*ca*.16;
 vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 o=body*(1.-f)+skyAt(R,1.5)*f*1.1+uSunColor*pow(max(dot(N,normalize(uSun+V)),0.),500.)*14.;float foam=smoothstep(.95,.99,rr+.012*sin(atan(vR.y,vR.x)*22.+uTime*2.)+w.x*.1);o=mix(o,vec3(.85,.92,.95),foam*.45);gl_FragColor=vec4(air(o,vW),.94);${END}}` });
  const pool = new T.Mesh(new T.CircleGeometry(2.42, 48), water(0x07405c, 0x1c8f98)); pool.rotation.x = -Math.PI / 2; pool.position.y = .10; scene.add(pool);
  const fallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: time }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vUv;uniform float uTime;float h(vec2 p){return fract(sin(dot(p,vec2(12.7,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float y=1.-vUv.y;vec2 p=vec2(vUv.x*9.,y*3.-uTime*2.6);float a=n(p)*.6+n(p*vec2(2.3,1.6)+3.)*.4;float edge=smoothstep(0.,.10,vUv.x)*smoothstep(1.,.90,vUv.x);float k=smoothstep(.30,.75,a);gl_FragColor=vec4(mix(vec3(.45,.72,.82),vec3(1.,.97,.93),k),edge*(.42+.5*k));
#include <colorspace_fragment>
}` });
  const mist = [];
  for (const [x0, y0, z0, x1, y1, z1] of info.falls) {
    const n = 9, P = [], U = [], I = [], a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const t = i / n, w = .19 * (1 + .12 * t), cx = x0 + (x1 - x0) * Math.sqrt(t), cz = z0 + (z1 - z0) * Math.sqrt(t), y = y0 + (y1 - y0) * t * t * .35 + (y1 - y0) * t * .65; for (const s of [-1, 1]) { P.push(cx + Math.cos(a) * w * s, y, cz - Math.sin(a) * w * s); U.push(s * .5 + .5, 1 - t); } if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); scene.add(new T.Mesh(g, fallMat));
    const b = new T.Mesh(new T.CircleGeometry(.76, 28), water(0x0c4f66, 0x2a939c)); b.rotation.x = -Math.PI / 2; const k = Math.hypot(x1, z1); b.position.set(x1 * (R0 - .72) / k, .37, z1 * (R0 - .72) / k); scene.add(b); mist.push([x1, y1, z1]);
  }

  // ---- gold rings turning in the gate, and the seal over the pool ----
  const goldM = new T.ShaderMaterial({ uniforms: shared, vertexShader: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vW,vN;uniform vec3 uSun,uSunColor;${SKY}${AIR}void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),c=vec3(.95,.56,.16);vec3 o=c*(c*skyAt(reflect(-V,N),3.)*2.2+uSunColor*(.5*max(dot(N,uSun),0.)+4.*pow(max(dot(N,normalize(uSun+V)),0.),80.)));gl_FragColor=vec4(air(o,vW),1.);${END}}` }), rings = new T.Group(), spins = [];
  rings.position.set(0, 4.55, -10); for (const [r, w, k] of [[1.32, .05, .35], [1.08, .04, -.5], [.84, .035, .7]]) { const h = new T.Group(), t = new T.Mesh(new T.TorusGeometry(r, w, 8, 72), goldM); h.add(t); for (let i = 0; i < 8; i++) { const s = new T.Mesh(new T.OctahedronGeometry(w * 1.9), goldM); s.position.set(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r, 0); h.add(s); } h.rotation.set(k * 2, k * 3, 0); rings.add(h); spins.push([h, k]); }
  const heart = new T.Mesh(new T.OctahedronGeometry(.36), crystal(0x9a48ff)); heart.scale.y = 1.6; rings.add(heart); scene.add(rings);
  const jewel = new T.Mesh(new T.OctahedronGeometry(.42), heart.material); jewel.scale.y = 1.9; jewel.position.set(0, 1.55, 0); scene.add(jewel);

  // ---- air: shafts, glows, petals, dust ----
  const paint = (draw, w = 128, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const soft = paint((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const glow = (x, y, z, s, c, o) => { const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: c, opacity: o, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); return m; };
  glow(7.5, 1.3, -.1, 5.2, 0x8a3dff, .42); glow(-8.6, .7, 4.7, 2.8, 0x8a3dff, .34); glow(5.2, .5, 6.9, 2.2, 0x8a3dff, .30); glow(8.7, .6, -4, 2.3, 0x8a3dff, .30); const seal = glow(0, 1.55, 0, 2.6, 0xa45cff, .45); glow(0, 4.55, -10, 4.2, 0xa860ff, .42); for (const s of [-1, 1]) glow(s * 2.75, 3, 10.35, 2.2, 0xff9a45, .55);
  const flare = glow(sunDir.x * 300, sunDir.y * 300, sunDir.z * 300, 210, 0xffb877, .50); flare.material.depthTest = true;
  const ray = paint((g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / h, i = (y * w + x) * 4; const s = .55 + .45 * Math.sin(u * 9 + 1) * Math.sin(u * 23 + 2); im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * Math.pow(Math.max(0, 1 - u * u), 1.6) * s * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** .8; } g.putImageData(im, 0, 0); });
  const shafts = []; for (const [x, y, z, w, l, o] of [[-3.6, 0, -1.8, 2.4, 9, .20], [-6.6, 0, 2.6, 2.0, 8, .17], [-1.2, 0, 1.2, 1.5, 9, .13], [2.0, .2, -5.4, 2.6, 11, .20], [.6, 0, -3.6, 1.4, 11, .15], [6.2, 0, -5.2, 1.8, 10, .13]]) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: ray, color: 0xffd09a, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false })); m.position.set(x, y, z).addScaledVector(sunDir, l / 2 - .3); m.userData = { w, l, o }; shafts.push(m); scene.add(m); }
  const NP = phone ? 90 : 160, drift = new T.InstancedMesh(new T.PlaneGeometry(.042, .056), new T.MeshBasicMaterial({ color: 0xff9fc4, side: T.DoubleSide }), NP), seeds = [...Array(NP)].map((_, i) => [(i * .618) % 1, (i * .414) % 1, (i * .732) % 1, .7 + (i * .27) % .6]); drift.frustumCulled = false; scene.add(drift);
  const NM = phone ? 70 : 130, mp = new Float32Array(NM * 3); for (let i = 0; i < NM; i++) mp.set([((i * .618) % 1 - .5) * 18, .3 + ((i * .37) % 1) * 4, ((i * .777) % 1 - .5) * 18], i * 3); const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3)); const motes = new T.Points(mg, new T.PointsMaterial({ map: soft, color: 0xffd9a0, size: .055, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false })); scene.add(motes);
  const birds = new T.Group(); for (let i = 0; i < 7; i++) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .35, 0, 0, -.35, 1.5, 0, -.2, 0, 0, .35, -1.5, 0, -.2, 0, 0, -.35], 3)); const b = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x4a3a5c, side: T.DoubleSide, fog: false })); b.userData = [i * 2.1 + (i % 2) * 1.4, i * .8 - 3, (i * 1.7) % 4]; birds.add(b); } scene.add(birds);

  // ---- you ----
  scene.add(new T.HemisphereLight(0xd4ccff, 0xd79a70, 2.6)); const key = new T.DirectionalLight(0xffcf9a, 3.6); key.position.copy(sunDir); scene.add(key); 
  let rig = null; if (hands) { rig = hands(T, camera); }
  const pos = new T.Vector3(.35, 0, 10.6), vel = new T.Vector3(), input = { x: 0, y: 0 }; let yaw = 0, pitch = .03, vy = 0, step = 0, sway = 0, ground = 0, eye = EYE, jumping = false, last = 0, raf = 0, stopped = true, pr = Math.min(devicePixelRatio || 1, quality || (phone ? 1.5 : 1.6)), slow = 0, spent = 0;
  function solve(p) {
    for (const [x, z, r] of info.solid) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = r + .28; if (d < R && d > 1e-4 && !(Math.abs(heightAt(x, z) - pos.y) > .9 && r < .6)) { p.x = x + dx / d * R; p.z = z + dz / d * R; } }
    const r = Math.hypot(p.x, p.z), gate = Math.abs(p.x) < 1.75 && p.z > 0; if (gate && p.z > 10.2) { p.x = clamp(p.x, -1.6, 1.6); p.z = Math.min(p.z, 18.8); } else if (r > 10.55) { p.x *= 10.55 / r; p.z *= 10.55 / r; }
    if (pos.y > 1 && r > 9.9 && p.z < 0 && Math.abs(p.x) < 1.4) p.z = Math.max(p.z, -10.4);
  }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = clamp(62 * (w / h < 1 ? 1.15 : 1), 50, 74); camera.updateProjectionMatrix(); }
  const q = new T.Quaternion(), e = new T.Euler(), M4 = new T.Matrix4(), S1 = new T.Vector3(1, 1, 1), V = new T.Vector3();
  function advance(dt) {
    time.value += calm ? dt * .35 : dt; const t = time.value, l = Math.hypot(input.x, input.y), k = l > 1 ? 1 / l : 1, sp = 4.3, sn = Math.sin(yaw), cs = Math.cos(yaw), tx = (input.x * cs + input.y * sn) * k * sp, tz = (-input.x * sn + input.y * cs) * k * sp, f = 1 - Math.exp(-dt * 10);
    vel.x += (tx - vel.x) * f; vel.z += (tz - vel.z) * f; const next = { x: pos.x + vel.x * dt, z: pos.z + vel.z * dt }; solve(next);
    let h = heightAt(next.x, next.z); if (h - pos.y > .55) { const a = { x: next.x, z: pos.z }, b = { x: pos.x, z: next.z }; const pick = [a, b].find((o) => heightAt(o.x, o.z) - pos.y <= .55) || pos; next.x = pick.x; next.z = pick.z; solve(next); h = heightAt(next.x, next.z); if (h - pos.y > .55) { next.x = pos.x; next.z = pos.z; h = heightAt(pos.x, pos.z); } }
    pos.x = next.x; pos.z = next.z; ground = h; if (jumping || pos.y > h + .3) { vy -= 15 * dt; pos.y += vy * dt; if (pos.y <= h && vy < 0) { pos.y = h; jumping = false; vy = 0; sway = -.09; } } else pos.y += (h - pos.y) * (1 - Math.exp(-dt * 14));
    const speed = Math.hypot(vel.x, vel.z), go = jumping ? 0 : clamp(speed / 4.3, 0, 1); step += dt * speed * 2.05; sway += (0 - sway) * (1 - Math.exp(-dt * 8)); const bob = calm ? 0 : go;
    camera.position.set(pos.x + Math.cos(yaw) * Math.sin(step) * .018 * bob, pos.y + eye + Math.abs(Math.cos(step)) * .034 * bob + sway, pos.z - Math.sin(yaw) * Math.sin(step) * .018 * bob); camera.rotation.set(pitch, yaw, Math.sin(step) * .0035 * bob);
    push.value.set(pos.x, pos.y, pos.z); if (rig) rig(t, step, bob, sway, vy);
    for (const [o, s] of spins) { o.rotation.x += dt * s; o.rotation.y += dt * s * .7; } heart.rotation.y = t * .8; jewel.rotation.y = -t * .6; jewel.position.y = 1.55 + Math.sin(t * 1.1) * .09; seal.position.y = jewel.position.y;
    for (const m of shafts) { V.subVectors(camera.position, m.position); const z = V.addScaledVector(sunDir, -V.dot(sunDir)).normalize(), x = new T.Vector3().crossVectors(sunDir, z); M4.makeBasis(x, sunDir, z); m.quaternion.setFromRotationMatrix(M4); m.scale.set(m.userData.w, m.userData.l, 1); const d = Math.hypot(camera.position.x - m.position.x, camera.position.z - m.position.z); m.material.opacity = m.userData.o * (.8 + .2 * Math.sin(t * .5 + m.position.x)) * clamp((d - .8) / 2.4, 0, 1); }
    seeds.forEach(([a, b, c, s], i) => { const life = (b + t * .055 * s) % 1, x = -9.5 + a * 9 + life * 6 + Math.sin(t * s + i) * .5, y = 6.4 * (1 - life) + .05, z = -5.5 + c * 9 + life * 3 + Math.cos(t * s * .8 + i) * .5; e.set(t * s * 2 + i, t * s + i, i); M4.compose(V.set(x, y, z), q.setFromEuler(e), S1); drift.setMatrixAt(i, M4); }); drift.instanceMatrix.needsUpdate = true;
    motes.position.set(Math.sin(t * .13) * .8, Math.sin(t * .3) * .2, Math.cos(t * .11) * .8); const w = t * .05; birds.position.set(Math.sin(w) * 75, 30, -90 + Math.cos(w) * 25); birds.rotation.y = w + Math.PI / 2; for (const b of birds.children) { const [x, z, y] = b.userData; b.position.set(x * 1.6, y, z * 2.2); const fl = Math.sin(t * 7 + x * 3) * .7, p = b.geometry.attributes.position; p.setY(2, fl); p.setY(4, fl); p.needsUpdate = true; }
  }
  function frame(now) { if (stopped) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; advance(dt); renderer.render(scene, camera);
    // Sharpness steps down once or twice if a phone can't keep up.
    spent += dt; slow++; if (spent > 2.5) { const fps = slow / spent; if (fps < 40 && pr > .8 && !quality) { pr = Math.max(.8, pr * .82); resize(); } spent = slow = 0; api.fps = fps; } }
  const api = { input, scene, camera, renderer, pos, fps: 0, turn(x, y) { yaw = wrap(yaw - x); pitch = clamp(pitch - y, -1.2, 1.25); }, jump() { if (!jumping && pos.y <= ground + .05) { jumping = true; vy = 5.6; } }, place(x, z, a, p = .03) { pos.set(x, heightAt(x, z), z); vel.set(0, 0, 0); yaw = a; pitch = p; advance(.001); advance(.05); }, still() { stopped = true; cancelAnimationFrame(raf); }, draw() { resize(); advance(.016); renderer.render(scene, camera); }, start() { if (!stopped) return; stopped = false; last = performance.now(); resize(); raf = requestAnimationFrame(frame); }, resize };
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => document.hidden ? api.still() : api.start()); canvas.addEventListener('webglcontextlost', (x) => { x.preventDefault(); api.still(); location.reload(); });
  resize(); advance(.001); await renderer.compileAsync(scene, camera); return api;
}
