import * as T from '/vendor/three-0.170.0.module.min.js';

// One shared batch per layer, including simultaneous impacts. Anchoring the
// plume to the simulation clock keeps the fireball and scorch ring in sync.
export function explosions(scene){
  const bounds=new T.Sphere();
  const slots=6,clouds=14,cinders=28;
  const puff=new T.InstancedMesh(new T.IcosahedronGeometry(1,3),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 pigment;
      varying vec3 facing;
      varying vec3 plume;
      void main(){
        pigment=instanceColor;
        facing=normalMatrix*mat3(instanceMatrix)*normal;
        plume=position;
        float curl=sin(position.x*7.+pigment.g*4.)*sin(position.y*6.+position.z*5.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*(1.+.14*curl),1.);
      }`,
    fragmentShader:`
      varying vec3 pigment;
      varying vec3 facing;
      varying vec3 plume;
      void main(){
        vec3 n=normalize(facing);
        float edge=pow(1.-abs(n.z),2.);
        // Hard-edged ribbons of heat fold into the smoke as each puff rolls.
        float curl=sin(6.*plume.x+4.*plume.y+pigment.g*3.)*sin(8.*plume.z-4.*plume.y);
        float hot=clamp(.54*pigment.r+.46*pigment.g,0.,1.);
        float heat=smoothstep(.04,.52,pigment.r);
        float band=hot+.24*curl-.26*n.y-.22*edge;
        vec3 flame=mix(vec3(.46,.012,.003),vec3(1.,.14,.004),smoothstep(.23,.27,band));
        flame=mix(flame,vec3(1.,.64,.025),smoothstep(.50,.56,band));
        flame=mix(flame,vec3(1.,1.,.71),smoothstep(.74,.79,band));
        vec3 color=pigment*(.76+.24*n.y)+edge*mix(vec3(.08,.05,.1),vec3(1.,.36,.04),heat);
        color=mix(color*(.83+.17*curl),flame,heat);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }),slots*clouds);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),slots*cinders);
  const batches=[puff,sparks];
  for(const m of batches){
    m.setColorAt(0,new T.Color());
    m.visible=false;m.frustumCulled=false;m.name=m===puff?'Blast plume':'Hot fragments';
    scene.add(m);
  }
  const events=[],pose=new T.Object3D(),color=new T.Color(),hot=new T.Color(0xfff5ad),fire=new T.Color(0xff5009),ash=new T.Color(0x382343);
  const up=new T.Vector3(0,1,0),velocity=new T.Vector3();
  function place(batch){
    pose.updateMatrix();
    batch.setMatrixAt(batch.count,pose.matrix);
    batch.setColorAt(batch.count++,color);
  }
  const ramp=x=>Math.max(0,Math.min(1,x));
  return {
    ignite(b,y,now){
      if(events.length===slots)events.shift();
      events.push({x:b.x,z:b.z,y,r:b.r,start:now});
    },
    draw(now,low,gentle,frustum){
      puff.count=sparks.count=0;
      for(let j=events.length-1;j>=0;j--){
        const b=events[j],age=now-b.start;
        if(age>=1.12){events.splice(j,1);continue}
        if(frustum){
          bounds.center.set(b.x,b.y,b.z);bounds.radius=b.r*3+5;
          if(!frustum.intersectsSphere(bounds))continue;
        }
        const radius=b.r*(gentle?.48:1);
        for(let i=0;i<(low||gentle?7:clouds);i++){
          const t=age-i*.006;
          if(t<0||t>=.84)continue;
          const a=i*2.4,spread=1-(1-ramp(t*3.8))**3;
          const d=radius*spread*(i%3===0?.16:.47+.14*Math.sin(i*19));
          const size=radius*(.22+.12*Math.cos(i*5.7))*ramp(t*12)*(1-ramp((t-.24)/.60));
          pose.position.set(b.x+Math.sin(a)*d,b.y+.34+spread*(i%3===0?1.24:.45)+t*1.46,b.z+Math.cos(a)*d);
          pose.rotation.set(a,t*1.7,a+t);
          pose.scale.setScalar(Math.max(.001,size));
          color.copy(hot).lerp(fire,ramp(5*t+i*.036)).lerp(ash,ramp(4*(t-.17)+i*.027));
          place(puff);
        }
        if(gentle)continue;
        for(let i=0;i<(low?16:cinders);i++){
          const a=i*2.4,v=5.4+((i*37)%11)*.75,h=2.1+(i*7%13)*.75;
          const y=.42+age*(h-9.6*age);
          if(y<0)continue;
          velocity.set(Math.sin(a)*v,h-19.2*age,Math.cos(a)*v);
          pose.position.set(b.x+velocity.x*age,b.y+y,b.z+velocity.z*age);
          pose.quaternion.setFromUnitVectors(up,velocity.normalize());
          const k=1-ramp(age*1.55);
          if(!k)continue;
          pose.scale.set(.054*k,.04*k+.52*k**5,.054*k);
          color.copy(hot).lerp(fire,age);
          place(sparks);
        }
      }
      for(const m of batches){
        m.visible=m.count>0;
        if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      }
    }
  };
}
