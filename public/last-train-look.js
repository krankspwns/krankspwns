// The finishing pass: the baked room lights the travellers, the floor mirrors them, lamps bloom, and a film curve ties it together.
import * as T from '/vendor/three-0.170.0.module.min.js';

const screen = new T.BufferGeometry();
screen.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pass = (uniforms, fragmentShader, extra) =>
  new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const LEVELS = 5;
// 2: everything. 1: no floor mirror or contact shading. 0: the plain picture. A slow phone steps down and stays there.
let tier = Number(sessionStorage.getItem('lt-look') ?? 2);
const BUDGET = 27; // milliseconds a frame may take before a step is dropped

export function canLook(limited) {
  if (limited || tier < 1) return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  const able = !!gl && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return able;
}

export function look(renderer, scene, camera, { sun, floor = 0, wet = 1, haze = 0, hazeColor = 0x6f86c4, shadow = 0.42, reach = 9, lights = [], grade = [1.05, 1.04], exposure = 1, edge = 0.42, area = [44, 26], ownShadow = false }) {
  const half = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
  const main = new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: true, samples: 4 });
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const mirror = new T.WebGLRenderTarget(4, 4, { ...half, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const ao = new T.WebGLRenderTarget(4, 4, { ...half, type: T.UnsignedByteType });
  const down = Array.from({ length: LEVELS }, () => new T.WebGLRenderTarget(4, 4, half));
  const texel = new T.Vector2(), quad = new T.Mesh(screen), stage = new T.Scene();
  quad.frustumCulled = false;
  stage.add(quad);
  const paint = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage, flat); };

  const shrink = pass({ map: { value: null }, px: { value: texel }, first: { value: 0 } }, `uniform sampler2D map;uniform vec2 px;uniform float first;
    vec3 s(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(6.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.82,1.5,l);}return c;}
    void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625,1.);}`);
  const grow = pass({ map: { value: null }, px: { value: texel } }, `uniform sampler2D map;uniform vec2 px;
    void main(){vec3 c=texture2D(map,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?1.:-1.,i==0||i==2?1.:-1.);c+=texture2D(map,v+d*px).rgb;c+=2.*texture2D(map,v+(i<2?vec2(d.y,0.):vec2(0.,d.y))*px).rgb;}gl_FragColor=vec4(c/16.*.82,1.);}`, { blending: T.AdditiveBlending, transparent: true });
  // Contact shading: short-range occlusion from the depth picture, so feet and seats sit in the room.
  const inverse = new T.Matrix4();
  const nook = pass({ depth: { value: main.depthTexture }, inv: { value: inverse }, proj: { value: camera.projectionMatrix }, size: { value: new T.Vector2() } }, `uniform sampler2D depth;uniform mat4 inv,proj;uniform vec2 size;
    vec3 at(vec2 u){vec4 p=inv*vec4(vec3(u,texture2D(depth,u).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){vec3 p=at(v);if(p.z<-40.){gl_FragColor=vec4(1.);return;}
      vec2 e=1./size;vec3 r=at(v+vec2(e.x,0.))-p,l=p-at(v-vec2(e.x,0.)),t=at(v+vec2(0.,e.y))-p,b=p-at(v-vec2(0.,e.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,sum=0.,R=.34,w=R*proj[1][1]*.5/-p.z;
      for(int i=0;i<10;i++){float k=(float(i)+.5)/10.,a=float(i)*2.4+turn;vec3 d=at(v+vec2(cos(a)*size.y/size.x,sin(a))*w*k)-p;float q=dot(d,d);sum+=max(0.,dot(n,d)-.012*-p.z*.12)/(q+.008)*max(0.,1.-q/(R*R));}
      gl_FragColor=vec4(vec3(clamp(1.-sum*.062,0.,1.)),1.);}`);
  const finish = pass({ map: { value: main.texture }, bloom: { value: down[0].texture }, ao: { value: ao.texture }, depth: { value: main.depthTexture }, px: { value: new T.Vector2() }, near: { value: 0.1 }, far: { value: 90 }, haze: { value: haze }, tint: { value: new T.Color(hazeColor) }, grade: { value: new T.Vector2(...grade) }, time: { value: 0 }, aspect: { value: 1 }, expo: { value: exposure }, edge: { value: edge } }, `uniform sampler2D map,bloom,ao,depth;uniform vec2 px,grade;uniform float near,far,haze,time,aspect,expo,edge;uniform vec3 tint;
    void main(){vec3 c=texture2D(map,v).rgb;float z=texture2D(depth,v).r,m=near*far/(far-z*(far-near));
      float o=0.;for(int i=0;i<4;i++)o+=texture2D(ao,v+vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)*px).r;c*=mix(vec3(.30,.27,.42),vec3(1.),pow(o*.25,1.25));
      c=mix(c,tint,haze*smoothstep(7.,26.,m)*step(m,60.));
      c+=texture2D(bloom,v).rgb*.16;c*=expo;
      vec3 h=max(c-.62,0.);c=min(c,.62)+h/(1.+h/.38);                 // a film shoulder: highlights roll off instead of clipping
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,grade.x);
      c=mix(vec3(l*.0+.18),c,grade.y);c=max(c,0.);c*=mix(vec3(.94,.98,1.07),vec3(1.03,1.,.965),smoothstep(.02,.45,l)); // cool shade, warm light
      vec2 q=(v-.5)*vec2(min(aspect,1.8)/1.8,1.);c*=1.-edge*smoothstep(.32,.86,length(q)*1.18);
      c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
      float g=fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(c+(g-.5)*.014,1.);}`);

  // ---- the floor mirror ----
  const twin = new T.PerspectiveCamera(), flip = new T.Matrix4().makeScale(1, -1, 1), swap = new T.Matrix4().makeScale(-1, 1, 1), toMirror = { value: new T.Matrix4() };
  flip.elements[13] = 2 * floor;
  twin.matrixAutoUpdate = twin.matrixWorldAutoUpdate = false;
  const above = new T.Vector4(), corner = new T.Vector4(), hidden = [];
  let shine = false;
  const mirrorMap = { value: mirror.texture };
  function shiny(m) {
    const before = m.onBeforeCompile, kind = m.kind;
    m.onBeforeCompile = (shader, r) => {
      before?.call(m, shader, r);
      Object.assign(shader.uniforms, { mirrorMap, mirrorOn, toMirror, eye: { value: camera.position } });
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vFloor;void main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvFloor=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vFloor;uniform sampler2D mirrorMap;uniform float mirrorOn;uniform mat4 toMirror;uniform vec3 eye;void main() {').replace('#include <opaque_fragment>', `
        {vec3 up=normalize(cross(dFdx(vFloor),dFdy(vFloor)));if(vFloor.y<${(floor + 0.05).toFixed(3)}&&vFloor.y>${(floor - 0.06).toFixed(3)}&&up.y>.8){
          float tone=dot(diffuseColor.rgb,vec3(.3,.6,.1)),smoothness=(1.-smoothstep(.22,.62,tone))*${(+wet).toFixed(2)};       // pale snow and paint stay matte, dark varnish shines
          vec4 q=toMirror*vec4(vFloor,1.);vec2 u=q.xy/q.w;
          float grain=(tone-.12)*.03;u+=vec2(grain,grain*2.);
          vec3 r=vec3(0.);float lod=2.1-smoothness*.9;r+=textureLod(mirrorMap,u,lod).rgb*.5+textureLod(mirrorMap,u+vec2(0.,.011),lod+.6).rgb*.3+textureLod(mirrorMap,u-vec2(0.,.016),lod+1.2).rgb*.2;
          float f=.05+.95*pow(1.-clamp(normalize(eye-vFloor).y,0.,1.),4.);
          outgoingLight=mix(outgoingLight,outgoingLight*.72+r,clamp(f*1.15,0.,.62)*smoothness*mirrorOn);}}
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'mirror' + kind + wet;
    m.needsUpdate = true;
  }

  // ---- real shadows on the baked floor ----
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // drawn once a frame, not once a pass
  if (!ownShadow) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 7;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * 0.6, bottom: -reach * 0.6, near: 0.5, far: 26 });
  }
  // A scene whose shadow already follows its traveller keeps its own patch of ground.
  const ground = new T.Mesh(new T.PlaneGeometry(...area), new T.ShadowMaterial({ color: 0x0a0c22, opacity: shadow, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = floor + 0.028;
  ground.receiveShadow = true;
  ground.renderOrder = 2;
  ground.visible = !ownShadow;
  scene.add(ground);

  let w = 0, h = 0, seenAt = 0, spent = 0, frames = 0, warm = 0, settled = 0, stuck = 0;
  const undo = [];
  const mirrorOn = { value: 1 }, noShade = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  noShade.needsUpdate = true;
  // Measure real frames once the room has settled, and give up the costliest extras first.
  // A phone that is clearly struggling is judged after a second or two instead of ninety frames.
  function pace() {
    const now = performance.now(), took = now - seenAt;
    seenAt = now;
    stuck = took > 250 && took < 1500 ? stuck + 1 : 0;
    if (!shine || tier < 1 || (took > 250 && stuck < 4)) return;
    settled += took;
    if (++warm < 40 && (warm < 8 || settled < 2500)) return;
    spent += took;
    frames++;
    const struggling = frames >= 6 && spent > 1200 && spent / frames > BUDGET * 1.8;
    if (frames < 50 && !struggling) return;
    if (spent / frames > BUDGET) {
      sessionStorage.setItem('lt-look', --tier);
      warm = settled = 0;
      if (tier < 1) for (const f of undo) f();
    }
    spent = frames = 0;
  }
  // The room seen from one spot, as light. Travellers and glows listed in without are left out of the picture.
  const kept = [];
  function probe([x, y, z], without = []) {
    const cube = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType });
    const eye = new T.CubeCamera(0.1, 60, cube), away = [ground, ...without], seen = away.map((o) => o.visible), lit = scene.environment;
    eye.position.set(x, y, z);
    for (const o of away) o.visible = false;
    scene.environment = null;
    eye.update(renderer, scene);
    scene.environment = lit;
    away.forEach((o, i) => (o.visible = seen[i]));
    const maker = new T.PMREMGenerator(renderer), light = maker.fromCubemap(cube.texture);
    maker.dispose();
    cube.dispose();
    kept.push(light);
    return light.texture;
  }
  return {
    get on() { return shine && tier > 0; },
    set haze(v) { finish.uniforms.haze.value = v; },
    probe,
    // Call once the baked room is in: it becomes the light on the travellers.
    room(materials, floors, meshes, at, strength = 1, without = []) {
      scene.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.castShadow = false; });
      for (const m of materials) if (m.kind === 'glow') { m.color.setScalar(2.5); undo.push(() => m.color.setScalar(1)); }
      scene.environment = probe(at, without);
      scene.environmentIntensity = strength;
      for (const [light, power] of lights) { const was = light.intensity; light.intensity = power; undo.push(() => (light.intensity = was)); }
      undo.push(() => { scene.environment = null; renderer.shadowMap.autoUpdate = true; if (!ownShadow) sun.castShadow = ground.visible = false; });
      floors.forEach(shiny);
      hidden.push(...meshes);
      shine = true;
    },
    // reflect: false where there is no floor to see.
    render(airborne = [], reflect = true) {
      pace();
      if (tier < 1) return renderer.setRenderTarget(null), renderer.render(scene, camera);
      renderer.getDrawingBufferSize(texel);
      if (w !== texel.x || h !== texel.y) {
        w = texel.x;
        h = texel.y;
        main.setSize(w, h);
        mirror.setSize(Math.round(w / 2.5), Math.round(h / 2.5));
        ao.setSize(w >> 1, h >> 1);
        down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      }
      camera.updateMatrixWorld();
      const full = tier > 1, mirrored = full && reflect && wet > 0;
      mirrorOn.value = mirrored ? 1 : 0;
      if (shine && mirrored) {
        twin.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(swap);
        twin.matrixWorldInverse.copy(twin.matrixWorld).invert();
        twin.projectionMatrix.copy(camera.projectionMatrix);
        twin.projectionMatrix.elements[8] *= -1;
        twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert();
        toMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(twin.projectionMatrix).multiply(twin.matrixWorldInverse);
        // The mirror camera's near plane lies on the floor, so what is under it never shows. Clipping in the
        // materials instead would make every one of them switch programs twice a frame.
        const e = twin.projectionMatrix.elements, v = twin.matrixWorldInverse.elements, y = floor + 0.012;
        above.set(v[4], v[5], v[6], 0);
        above.w = -(above.x * (v[4] * y + v[12]) + above.y * (v[5] * y + v[13]) + above.z * (v[6] * y + v[14]));
        corner.set((Math.sign(above.x) + e[8]) / e[0], (Math.sign(above.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
        above.multiplyScalar(2 / above.dot(corner));
        e[2] = above.x; e[6] = above.y; e[10] = above.z + 1; e[14] = above.w;
        const away = [...hidden, ...airborne], seen = away.map((o) => o.visible);
        for (const o of away) o.visible = false;
        ground.visible = false;
        renderer.setRenderTarget(mirror);
        renderer.clear();
        renderer.render(scene, twin);
        away.forEach((o, i) => (o.visible = seen[i]));
        ground.visible = !ownShadow;
      }
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.render(scene, camera);
      inverse.copy(camera.projectionMatrixInverse);
      nook.uniforms.proj.value = camera.projectionMatrix;
      nook.uniforms.size.value.set(w, h);
      if (full) paint(nook, ao);
      finish.uniforms.ao.value = full ? ao.texture : noShade;
      let from = main;
      down.forEach((t, i) => { shrink.uniforms.map.value = from.texture; shrink.uniforms.px.value.set(1 / from.width, 1 / from.height); shrink.uniforms.first.value = i ? 0 : 1; paint(shrink, t); from = t; });
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) { grow.uniforms.map.value = down[i].texture; grow.uniforms.px.value.set(1 / down[i].width, 1 / down[i].height); paint(grow, down[i - 1]); }
      renderer.autoClear = true;
      const u = finish.uniforms;
      u.px.value.set(1 / w, 1 / h);
      u.near.value = camera.near;
      u.far.value = camera.far;
      u.aspect.value = w / h;
      u.time.value = (performance.now() / 40) % 97 | 0;
      paint(finish, null);
    },
    dispose() {
      for (const t of [main, mirror, ao, ...down]) t.dispose();
      main.depthTexture.dispose();
      for (const light of kept) light.dispose();
      noShade.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
      for (const m of [shrink, grow, nook, finish]) m.dispose();
    },
  };
}
