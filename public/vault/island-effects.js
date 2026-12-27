import * as T from '/vendor/three-0.170.0.module.min.js';

// One local clock per garden. The model and its particles turn with the island.
export function islandEffects(limited){
  const clocks=Array.from({length:4},()=>({time:{value:0},arrival:{value:0}}));
  const dust=[];
  function surface(kind,body){
    return new T.ShaderMaterial({
      uniforms:clocks[kind],side:T.DoubleSide,vertexColors:true,
      vertexShader:`
        varying vec3 tint,p,n;
        void main(){
          tint=color.rgb;
          p=(modelMatrix*vec4(position,1.)).xyz;
          n=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 tint,p,n;
        uniform float time,arrival;
        void main(){
          ${body}
          gl_FragColor=vec4(rgb,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  const Amethyst=surface(1,`
    float rim=pow(1.-abs(dot(normalize(n),normalize(cameraPosition-p))),3.);
    float wave=fract(.104*p.y+.013*(abs(p.x)+abs(p.z))-time*.25);
    float shine=pow(1.-abs(wave*2.-1.),9.);
    vec3 rgb=tint*(1.14+.45*arrival)+vec3(.12,.009,.28)*rim
      +vec3(.82,.51,1.)*(.14+.32*arrival+rim*.42)*shine;
  `);
  // A moving galaxy beneath the metal orbits. The stars stay on the rotating globe.
  const globe=surface(1,`
    vec3 dir=normalize(n);
    float swirl=dot(dir,vec3(2.,4.,-1.))+.75*sin(5.*dir.x+time*.48);
    float band=pow(.5+.5*cos(swirl+sin(4.*dir.z+time*.3)),4.);
    float rim=pow(1.-abs(dot(dir,normalize(cameraPosition-p))),2.);
    vec3 rgb=mix(vec3(.066,.006,.28),vec3(.46,.035,.95),band)
      +vec3(.43,.7,1.)*(rim+.28*band*band)+tint*.23;
  `);
  const basalt=surface(3,`
    // Voronoi seams break up the columns without extra rock meshes.
    vec2 uv=vec2((abs(p.x)-abs(p.z))*.77,p.y*1.1);
    vec2 cell=floor(uv),f=fract(uv);
    float first=9.,second=9.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 g=vec2(float(i),float(j));
      vec2 seed=fract(sin(vec2(dot(cell+g,vec2(67.,113.)),dot(cell+g,vec2(71.,17.))))*4173.);
      vec2 r=g+.13+.74*seed-f;
      float d=dot(r,r);
      second=min(second,max(first,d));first=min(first,d);
    }
    float crack=1.-smoothstep(.004,.072,second-first);
    float heat=.5+.5*sin(p.y*2.+uv.x*.86-time*1.42);
    vec3 rgb=tint*(.65+.5*first)+vec3(.036,.009,.031)
      +vec3(1.,.137,.008)*crack*(.07+.85*heat*heat+arrival*.27);
  `);
  const Magma=surface(3,`
    float u=abs(p.x)-abs(p.z);
    float v=p.y+.71*(abs(p.x)+abs(p.z))+time*1.95;
    float crust=sin(4.*u+sin(3.*v))+sin(4.7*v+sin(5.*u))+sin(8.*u+2.3*v)*.45;
    vec3 rgb=mix(vec3(.47,.01,.004),vec3(1.,.156,.003),smoothstep(-2.,.1,crust));
    rgb=mix(rgb,vec3(1.,.87,.19),smoothstep(.04,1.55,crust+arrival*.54));
  `);
  function install(models){
    // Rising sparks, diamond motes, drifting spores and snow, one batch per island.
    const count=limited?24:64;
    for(const [kind,clock] of clocks.entries()){
      const geo=new T.BufferGeometry(),coords=[];
      for(let i=0;i<count;i++){
        const a=i*2.4,r=3.65+3.3*((i*17)%37)/37;
        coords.push(Math.sin(a)*r,i/count,Math.cos(a)*r+1.6);
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      geo.boundingSphere=new T.Sphere(new T.Vector3(0,4,2),12);
      const mat=new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        uniforms:{...clock,kind:{value:kind},tone:{value:new T.Color([0xc4ff69,0xffadff,0xcbfaff,0xff7a16][kind])}},
        vertexShader:`
          uniform float time,kind,arrival;
          varying float fade;
          void main(){
            float seed=position.y*73.;
            float age=fract(position.y+time*(kind==3.? .29 : .115));
            vec3 q=position;
            q.y=(kind==2.?1.-age:age)*8.;
            q.xz+=vec2(sin(time+seed),cos(.72*time+seed))*(.41+.62*arrival);
            if(kind==1.)q.xz=mat2(cos(age*3.),sin(age*3.),-sin(age*3.),cos(age*3.))*q.xz;
            vec4 view=modelViewMatrix*vec4(q,1.);
            fade=sin(age*3.14159)*(.76+.24*sin(seed+time*3.))*(1.-smoothstep(46.,79.,length(view.xyz)));
            gl_Position=projectionMatrix*view;
            gl_PointSize=clamp((135.+112.*arrival)/max(-view.z,1.),1.,18.);
          }`,
        fragmentShader:`
          uniform vec3 tone;
          uniform float kind;
          varying float fade;
          void main(){
            vec2 q=abs(gl_PointCoord*2.-1.);
            float d=kind==1.?q.x+q.y+4.*q.x*q.y:length(q);
            float a=1.-smoothstep(.06,1.,d);
            gl_FragColor=vec4(mix(tone,vec3(1.),.63*a*a),fade*a);
            #include <colorspace_fragment>
          }`
      });
      const points=new T.Points(geo,mat);
      models[kind+1].add(points);dust.push(points);
    }
  }
  function update(t,dt,quiet,people,dealt,tier){
    clocks.forEach(({time,arrival},kind)=>{
      const center=vaultMap.gardens[dealt[kind]];
      const near=center&&people.some(p=>p.hp>0&&!p.out&&!p.departed&&Math.hypot(p.x-center.x,p.z-center.z)<11.4);
      arrival.value+=((near?1:0)-arrival.value)*(1-Math.exp(-dt*3));
      time.value=quiet?0:t;
      dust[kind].visible=!quiet&&tier>0;
    });
  }
  return {Amethyst,Magma,globe,basalt,install,update};
}
