// The last step of each frame at full quality: light spilling from bright things, soft shade where
// surfaces meet, and a gentle grade. The scene itself is drawn exactly as it is without this.
import * as T from '/vendor/three-0.170.0.module.min.js';

const KEY='vault-finish';
const quadVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function finisher(renderer,samples){
  let on=sessionStorage.getItem(KEY)!=='off'&&renderer.capabilities.isWebGL2,w=0,h=0,wait=0;
  if(!on)return null;
  const size=new T.Vector2(),inverse=new T.Matrix4();
  const target=(options={})=>new T.WebGLRenderTarget(4,4,{depthBuffer:false,...options});
  const main=target({depthBuffer:true,samples,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
  // Ask three.js for the same tone-mapped sRGB pixels the canvas gets, so blending and colours match.
  main.isXRRenderTarget=true;main.texture.colorSpace=T.SRGBColorSpace;main.texture.internalFormat='RGBA8';
  const shade=target({format:T.RedFormat}),glow=[0,1,2,3].map(()=>target());
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1),scene=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2));
  quad.frustumCulled=false;scene.add(quad);
  const pass=(uniforms,fragmentShader,more={})=>new T.ShaderMaterial({uniforms,vertexShader:quadVertex,fragmentShader:'varying vec2 vUv;'+fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,...more});
  const map=()=>({value:null}),vec=()=>({value:new T.Vector2()});
  // Only lit, coloured things and highlights glow. The open sky is bright too, so it is held back.
  const shrink=pass({map:map(),depth:map(),px:vec(),first:{value:1}},`uniform sampler2D map,depth;uniform vec2 px;uniform float first;
    vec3 pick(vec2 u){vec3 c=texture2D(map,u).rgb;if(first>.5){float top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
      float k=smoothstep(.88,1.,top)*smoothstep(.38,.75,top-low)+smoothstep(.95,1.,low)*.35;if(texture2D(depth,u).x>.99999)k*=.1;c*=k;}return c;}
    void main(){gl_FragColor=vec4((pick(vUv+px*vec2(-1.,-1.))+pick(vUv+px*vec2(1.,-1.))+pick(vUv+px*vec2(-1.,1.))+pick(vUv+px))*.25,1.);}`);
  const grow=pass({map:map(),px:vec()},`uniform sampler2D map;uniform vec2 px;
    void main(){vec3 c=texture2D(map,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=texture2D(map,vUv+px*vec2(cos(a),sin(a))*1.4).rgb*2.;c+=texture2D(map,vUv+px*vec2(cos(a+.785),sin(a+.785))*1.7).rgb;}gl_FragColor=vec4(c/16.*.8,1.);}`,
    {blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor});
  const nook=pass({depth:map(),back:{value:inverse},scale:{value:1},px:vec()},`uniform sampler2D depth;uniform mat4 back;uniform float scale;uniform vec2 px;
    vec3 at(vec2 u){vec4 p=back*vec4(u*2.-1.,texture2D(depth,u).x*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec3 p=at(vUv);if(-p.z>46.||-p.z<1.1){gl_FragColor=vec4(1.);return;}
      vec3 r=at(vUv+vec2(px.x,0.))-p,l=p-at(vUv-vec2(px.x,0.)),u=at(vUv+vec2(0.,px.y))-p,d=p-at(vUv-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
      float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,sum=0.;
      vec2 reach=min(.62*scale/-p.z,.16)*vec2(px.x/px.y,1.);
      for(int i=0;i<8;i++){float a=turn+float(i)*2.4,q=sqrt((float(i)+.5)/8.);vec3 v=at(vUv+vec2(cos(a),sin(a))*q*reach)-p;float k=dot(v,v);
        sum+=max(dot(v,n)-.025-.004*-p.z,0.)/(k+.03)*smoothstep(1.1,.2,sqrt(k));}
      gl_FragColor=vec4(vec3(mix(clamp(1.-sum*.36,.3,1.),1.,smoothstep(28.,46.,-p.z))),1.);
    }`);
  const join=pass({map:map(),shade:map(),glow:map(),px:vec(),half2:vec(),aspect:{value:2}},`uniform sampler2D map,shade,glow;uniform vec2 px,half2;uniform float aspect;
    void main(){
      vec3 c=texture2D(map,vUv).rgb;
      vec3 near=(texture2D(map,vUv+vec2(px.x,0.)).rgb+texture2D(map,vUv-vec2(px.x,0.)).rgb+texture2D(map,vUv+vec2(0.,px.y)).rgb+texture2D(map,vUv-vec2(0.,px.y)).rgb)*.25;
      c=max(c+clamp(c-near,-.05,.05)*.45,0.);
      float s=(texture2D(shade,vUv+half2*vec2(-.8,-.8)).r+texture2D(shade,vUv+half2*vec2(.8,-.8)).r+texture2D(shade,vUv+half2*vec2(-.8,.8)).r+texture2D(shade,vUv+half2*.8).r)*.25;
      c*=mix(vec3(s*.94,s*.96,s),vec3(1.),smoothstep(.75,1.,max(c.r,max(c.g,c.b)))*.6);
      vec3 g=texture2D(glow,vUv).rgb;c=1.-(1.-c)*(1.-clamp(g*.5,0.,.8));
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.13);
      c=mix(c,c*c*(3.-2.*c),.34);
      c+=mix(vec3(-.008,-.002,.010),vec3(.010,.002,-.010),smoothstep(.15,.8,l));
      vec2 q=(vUv-.5)*vec2(min(aspect,1.9)/1.9,1.);c*=1.-smoothstep(.12,.62,dot(q,q))*.34;
      gl_FragColor=vec4(c,1.);
    }`);
  function paint(material,to){quad.material=material;renderer.setRenderTarget(to);renderer.render(scene,camera)}
  return {
    get on(){return on},
    // Give up the finish before anyone loses frame rate or sharpness.
    judge(slow){
      if(!on)return;
      wait=slow?wait+1:0;
      if(wait>=2){on=false;sessionStorage.setItem(KEY,'off');this.dispose()}
    },
    render(world,view){
      renderer.getDrawingBufferSize(size);
      if(w!==size.x||h!==size.y){
        w=size.x;h=size.y;main.setSize(w,h);shade.setSize(w>>1,h>>1);
        glow.forEach((t,i)=>t.setSize(Math.max(2,w>>(i+2)),Math.max(2,h>>(i+2))));
      }
      renderer.setRenderTarget(main);renderer.render(world,view);
      const info=renderer.info,reset=info.autoReset,shadows=renderer.shadowMap.enabled;info.autoReset=false;
      const {calls,triangles}=info.render;
      inverse.copy(view.projectionMatrixInverse);
      nook.uniforms.depth.value=shrink.uniforms.depth.value=main.depthTexture;
      nook.uniforms.scale.value=view.projectionMatrix.elements[5]*.5;nook.uniforms.px.value.set(1/w,1/h);paint(nook,shade);
      let from=main;
      glow.forEach((t,i)=>{const u=shrink.uniforms;u.map.value=from.texture;u.px.value.set(1/from.width,1/from.height);u.first.value=i?0:1;paint(shrink,t);from=t});
      const clear=renderer.autoClear;renderer.autoClear=false;
      for(let i=glow.length-1;i>0;i--){const u=grow.uniforms;u.map.value=glow[i].texture;u.px.value.set(1/glow[i].width,1/glow[i].height);paint(grow,glow[i-1])}
      renderer.autoClear=clear;
      const u=join.uniforms;u.map.value=main.texture;u.shade.value=shade.texture;u.glow.value=glow[0].texture;
      u.px.value.set(1/w,1/h);u.half2.value.set(2/w,2/h);u.aspect.value=w/h;paint(join,null);
      info.render.calls=calls;info.render.triangles=triangles;info.autoReset=reset;renderer.shadowMap.enabled=shadows;
    },
    dispose(){for(const t of [main,shade,...glow])t.dispose();main.depthTexture.dispose();quad.geometry.dispose();for(const m of [shrink,grow,nook,join])m.dispose()}
  };
}
