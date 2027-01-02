// The painted creatures of the attacks. Ported from the web's public/models/crown/beasts.js; joints and
// colours arrive from CrownBeast in the web's own space, so nothing is mirrored on the way.
Shader "Hidden/CrownBeast" {
 Properties { _Dabs("Brush dabs",3D)="white"{} }
 SubShader { Cull Off ZWrite On ZTest LEqual Blend Off Pass {
 CGPROGRAM
 #pragma target 3.5
 #pragma vertex Vert
 #pragma fragment Frag
 #include "UnityCG.cginc"
 sampler3D _Dabs;
 float4x4 _View;
 float4 _Bones[240],_Paint[40];
 float3 _Eyes,_Glowing,_Accent,_VSpot,_LidTone;float4 _Marks;
 float _Time2,_Charge,_Slit,_Blink,_Fierce,_Glad,_Front,_Sharkish,_Scaly;
 struct Hide {float4 pos:POSITION;float3 normal:NORMAL;float4 tint:COLOR;float4 uv:TEXCOORD0;float4 joint:TEXCOORD1;float4 weight:TEXCOORD2;};
 struct Skin {float4 pos:SV_POSITION;float3 n:TEXCOORD0;float3 p:TEXCOORD1;float3 rest:TEXCOORD2;float3 restN:TEXCOORD3;float3 a:TEXCOORD4;float3 b:TEXCOORD5;
  float3 x:TEXCOORD6;float3 y:TEXCOORD7;float3 z:TEXCOORD8;float4 uv:TEXCOORD9;float4 tint:COLOR;};
 Skin Vert(Hide v){
  Skin o;float4 r0=0,r1=0,r2=0;
  for(int j=0;j<4;j++){int q=(int)(v.joint[j]+.5)*3;r0+=_Bones[q]*v.weight[j];r1+=_Bones[q+1]*v.weight[j];r2+=_Bones[q+2]*v.weight[j];}
  float4 at=float4(v.pos.xyz,1.);float3 posed=float3(dot(r0,at),dot(r1,at),dot(r2,at));
  int k=(int)(v.uv.z+.5)*4;
  o.a=_Paint[k].rgb*v.tint.x+_Paint[k+1].rgb*v.tint.y+_Paint[k+2].rgb*v.tint.z+_Paint[k+3].rgb*v.tint.w;o.b=_Paint[k+1].rgb;
  o.uv=v.uv;o.tint=v.tint;o.rest=v.pos.xyz;o.restN=v.normal;o.p=posed;
  o.n=float3(dot(r0.xyz,v.normal),dot(r1.xyz,v.normal),dot(r2.xyz,v.normal));
  o.x=float3(r0.x,r1.x,r2.x);o.y=float3(r0.y,r1.y,r2.y);o.z=float3(r0.z,r1.z,r2.z);
  o.pos=mul(_View,float4(posed,1.));
  return o;
 }
float hash(float2 p){p=frac(p*float2(.1031,.1030));p+=dot(p,p.yx+33.33);return frac((p.x+p.y)*p.x);}
float hash3(float3 p){p=frac(p*.1031);p+=dot(p,p.zyx+31.32);return frac((p.x+p.y)*p.z);}
float noise(float3 p){float3 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);
  return lerp(lerp(lerp(hash3(i),hash3(i+float3(1,0,0)),f.x),lerp(hash3(i+float3(0,1,0)),hash3(i+float3(1,1,0)),f.x),f.y),
    lerp(lerp(hash3(i+float3(0,0,1)),hash3(i+float3(1,0,1)),f.x),lerp(hash3(i+float3(0,1,1)),hash3(i+float3(1,1,1)),f.x),f.y),f.z);}
float3 studio(float3 r){ // soft boxes for polished metal and wet skin
  float3 c=lerp(float3(.10,.09,.20),float3(.55,.66,.95),smoothstep(-.4,.9,r.y));
  c+=float3(2.6,2.3,1.9)*smoothstep(.55,.92,dot(r,normalize(float3(.45,.75,.55))));
  c+=float3(.5,.9,1.4)*smoothstep(.6,.95,dot(r,normalize(float3(-.85,.25,.2))));
  c+=float3(1.1,.5,.25)*smoothstep(.55,1.,-r.y)*.6; return c;}
float3 bump(float3 n,float h,float amount,float3 vP){ // height field to normal, no tangents needed
  float3 dx=ddx(vP),dy=ddy(vP); float3 a=cross(dy,n),b=cross(n,dx); float d=dot(dx,a);
  float3 g=sign(d)*(ddx(h)*a+ddy(h)*b); return normalize(abs(d)*n-amount*g);}
float3 relief(float3 n,float3 g,float3 vX,float3 vY,float3 vZ){float3 d=vX*g.x+vY*g.y+vZ*g.z;return normalize(n-(d-n*dot(d,n)));} // g is a slope in sculpt space
float4 scales(float2 q){ // rows of rounded scales: shade, slope along, slope across, tone
  float w=max(fwidth(q.x),fwidth(q.y)),seen=clamp(1.5-w*1.9,0.,1.),row=floor(q.x);q.y+=.5*(row-2.*floor(row*.5));
  float2 f=float2(frac(q.x),frac(q.y)-.5);float e=f.x-.65*(1.-2.56*f.y*f.y),edge=smoothstep(-.06-w,.06+w,e);
  return float4(lerp(1.,lerp(.84+.34*f.x,.60,edge),seen),(1.-edge)*.34*seen,-1.1*f.y*(1.-edge)*seen,hash(float2(row,floor(q.y))));}
float4 strokes(float3 p){return tex3D(_Dabs,p/8.);}   // flat dabs of paint: a random lean and tone for each
float4 Paint(Skin i){
  float3 vN=i.n,vP=i.p,vRest=i.rest,vRestN=i.restN,vA=i.a,vB=i.b;float2 vUv=i.uv.xy;float vKind=i.uv.z,vShade=i.uv.w;float4 vTint=i.tint;
  float3 n=normalize(vN); if(n.z<0.)n=-n; float3 v=float3(0,0,1),col=vA; int k=(int)(vKind+.5);
  float gloss=.25,power=24.,rim=1.,metal=0.,wrap=.35; float3 emit=((float3)0);
  if(k==5){
    if(vUv.x>1.8){col=float3(.05,.04,.07);}
    else{
      // Large bright irises, a generous pupil and two catchlights read as lively, not staring.
      float r=length(vUv),a=atan2(vUv.y,vUv.x);
      float fibre=.90+.16*noise(float3(cos(a)*7.,sin(a)*7.,r*3.));
      float p=lerp(r*1.62,length(vUv*float2(2.5,1.5)),_Slit);
      float3 iris=lerp(_Eyes*.42,_Eyes*1.25,smoothstep(.55,-.65,vUv.y))*fibre;
      iris=lerp(iris,_Eyes*.10,smoothstep(.76,.90,r)); col=lerp(float3(.97,.96,.95),iris,1.-smoothstep(.88,.93,r));
      col=lerp(float3(.02,.014,.04),col,smoothstep(.90,1.06,p)); emit=_Eyes*.22*smoothstep(1.,1.2,p)*(1.-smoothstep(.78,.90,r));
      col*=1.-.38*smoothstep(.35,.95,vUv.y);
      float shine=max(1.-smoothstep(.17,.23,length(vUv-float2(-.26,.36))),.75*(1.-smoothstep(.07,.12,length(vUv-float2(.26,-.26)))));
      col=lerp(col,((float3)1.),shine); emit+=((float3).55)*shine;
    }
    gloss=.5;power=130.;wrap=1.2;rim=.1;
    if(vUv.x<1.8){ // lids narrow for the strike, close for a _Blink and lift from below for a grin
      float inner=clamp(lerp(vUv.x*sign(vRest.z),-vUv.x*sign(vRest.x),_Front),-1.,1.);
      float upper=1.22-2.35*_Blink-_Fierce*(.52+.42*inner),lower=-1.25+_Glad*(.30+.34*(1.-vUv.x*vUv.x))+_Fierce*.12;
      float edge=min(upper-vUv.y,vUv.y-lower);
      if(edge<.09){col=lerp(_LidTone*(.82+.18*vUv.y),float3(.03,.02,.05),smoothstep(-.03,.02,edge));emit=((float3)0);gloss=.08;wrap=.6;}
    }
  }else if(k==1){
    float strand=noise(float3(vRest.x*.10,vRest.y*1.15,vRest.z*1.15))*.6+noise(float3(vRest.x*.22,vRest.yz*2.5))*.4;
    if(vUv.y>0.||vUv.x>0.){strand=.6*strand+.4*(.5+.5*sin(vUv.y*38.+vUv.x*2.));col*=.72+.40*vUv.x;};
    col*=.62+.72*strand; n=bump(n,strand,.34,vP); gloss=.07;power=12.;rim=.85;wrap=.55;
  }else if(k==2){
    float across=abs(frac(vUv.y*2.)-.5)*2.; float barb=.5+.5*sin((vUv.x*46.+across*7.));
    col*=.78+.30*barb*(1.-vUv.x*.4); float shaft=1.-smoothstep(.0,.10,abs(across-1.)); if(vUv.x>0.)col=lerp(col,vB,shaft*.30);
    n=bump(n,barb,.18,vP); gloss=.08;power=16.;rim=.30;wrap=.45;
  }else if(k==0){
    if(vUv.x+vUv.y>0.||_Scaly>.5){
      bool body=vUv.x+vUv.y>0.; float3 a=abs(vRestN);
      float2 q=body?vUv*float2(54.,20.):float2(-vRest.x,vRest.y+vRest.z*.7)*.21; float4 c=scales(q);
      if(body){float3 px=ddx(vP),py=ddy(vP);float2 ux=ddx(vUv),uy=ddy(vUv);float det=ux.x*uy.y-ux.y*uy.x,s=sign(det)+.0001;
        float3 along=normalize((px*uy.y-py*ux.y)*s+1e-6),round=normalize((py*ux.x-px*uy.x)*s+1e-6); n=normalize(n-along*c.y-round*c.z);
      }else{float soft=1.-smoothstep(.25,.7,vTint.y); c.x=lerp(1.,c.x,soft); n=relief(n,float3(-c.y,c.z,c.z*.7)*soft,i.x,i.y,i.z);}
      col*=c.x*(.92+.14*c.w); gloss=.34;power=30.;
    }else{col*=.90+.16*noise(vRest*.25);gloss=.3;power=30.;}
    rim=1.1;
  }else if(k==3){
    float ring=.5+.5*sin(vUv.x*42.+noise(vRest*.5)*3.); col*=(.86+.18*ring)*lerp(.74,1.12,smoothstep(0.,.45,vUv.x)); n=bump(n,ring,.35,vP); gloss=.9;power=60.;wrap=.5;
  }else if(k==4){
    float g=noise(vRest*.9); n=bump(n,g,.14,vP); metal=1.; gloss=1.2;power=70.;
  }else if(k==6){ emit=lerp(_Glowing,((float3)1),.45*pow(max(n.z,0.),2.))*(1.15+.35*sin(_Time2*.006)+_Charge*.6); col=_Glowing*.4; rim=.4;
  }else if(k==7){
    // Smooth, satin sea skin: broad soft colour drift and one clean sheen, no grain to break it up.
    float drift=noise(vRest*.045)*.65+noise(vRest*.13)*.35; col*=.86+.28*drift; gloss=.26;power=22.;rim=.8;wrap=.5;
    if(_Front>.5&&vTint.y<.5&&(vRest.y<-50.||vRest.y>62.)){ // round octopus spots, each with a soft halo
      float3 q=vRest*.052,b=floor(q);float near=9.,size=0.;
      for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){float3 o=b+float3(x,y,z)+floor(frac(q)-.5);float h=hash3(o+7.);float3 c=o+.5+.36*(float3(h,hash3(o+19.),hash3(o+41.))-.5);float d=length(q-c);if(h>.22&&d<near){near=d;size=.12+.16*hash3(o+3.);}}
      float spot=1.-smoothstep(size-.035,size+.035,near),halo=1.-smoothstep(size,size+.16,near);
      col=lerp(col,col*.72,halo*(1.-vTint.y*2.));col=lerp(col,_VSpot,spot*.72*(1.-vTint.y*2.));
    }
  }else if(k==8){
    float vein=noise(float3(vRest.x*.05,vRest.yz*.32)); col*=.7+.6*vein; emit=vA*.22; gloss=.4;rim=1.4;wrap=.8;
  }else{
    float weave=noise(vRest*float3(1.6,.5,1.6)); col*=.84+.28*weave; n=bump(n,weave,.12,vP); gloss=.10;power=14.;wrap=.40;rim=.42;
  }
  if(_Marks.w>0.&&(k==1||k==7)&&vRestN.y>-.35){ // tiger bars on the stronger forms, _Glowing on the strongest
    float s=_Sharkish,along=vRest.x*lerp(.20,.135,s)+sin(vRest.y*lerp(.10,.07,s)+1.)*1.1,bar=smoothstep(.62,.80,sin(along));
    bar*=smoothstep(lerp(-4.,4.,s),lerp(8.,16.,s),vRest.y)*(1.-smoothstep(lerp(34.,44.,s),lerp(46.,56.,s),vRest.x))*smoothstep(lerp(-70.,-96.,s),lerp(-52.,-80.,s),vRest.x);
    col=lerp(col,_Marks.rgb*(_Marks.w>1.?1.:.8),bar*.88);if(_Marks.w>1.)emit+=_Marks.rgb*bar*(.75+.25*sin(_Time2*.007));
  }
  float3 lit; bool eye=k==5;
  if(_Scaly>.5){ // the dragon keeps its polished scales and only shares the gold edge
  float3 key=normalize(float3(.42,.78,.55)),back=normalize(float3(-.55,.35,-.62)),low=normalize(float3(.3,-.8,.25));
  float shade=vShade*vShade*.35+vShade*.65,d=max(0.,(dot(n,key)+wrap)/(1.+wrap));
  float3 sky=lerp(float3(.10,.08,.20),float3(.27,.32,.50),n.y*.5+.5);
  lit=col*(float3(1.02,.92,.80)*d*lerp(.55,1.,shade)+sky*shade*.95+float3(.45,.20,.12)*max(0.,dot(n,low))*.5*shade);
  float sp=pow(max(0.,dot(n,normalize(key+v))),power)*gloss; lit+=float3(1.,.95,.86)*sp*shade;
  float fres=pow(1.-max(0.,n.z),3.);
  if(metal>0.){float3 r=reflect(-v,n);lit=col*studio(r)*lerp(.35,1.05,shade)+col*fres*.6;}
  else if(k==7||k==5||k==0)lit+=studio(reflect(-v,n))*(.02+.20*fres)*shade*min(gloss,1.);
  lit+=lerp(float3(.75,.88,1.15),_Accent*1.5,.62)*fres*rim*(.25+.9*max(0.,dot(n,back)+.55))*lerp(.4,1.,shade)*(1.+.7*_Charge);
  if(!eye){float g=1.-max(0.,abs(normalize(vN).z))+(noise(vRest*.4)-.5)*.05,leaf=smoothstep(.58,.64,g)*(1.-smoothstep(.76,.81,g));
    lit=lerp(lit,float3(1.02,.62,.17)*(.65+.6*smoothstep(-.3,.6,dot(n,key))),leaf*.85);lit=lerp(lit,col*.07+float3(.012,.010,.045),smoothstep(.77,.84,g)*.9);}
  }else{
  // ---- hand painted: light is laid down in brush dabs, warm over cool, with broken dark edges
  float3 smoothN=normalize(vN); if(smoothN.z<0.)smoothN=-smoothN; 
  float4 dab=strokes(vRest*float3(.062,.135,.135)),fine=strokes(vRest*float3(.15,.33,.33)+9.);
  float3 turn=((dab.xyz-.5)*.40+(fine.xyz-.5)*.34)*0.38; float3 pn=eye?smoothN:normalize(lerp(smoothN,n,k==1||k==2?.75:.55)+turn);
  float3 key=normalize(float3(.50,.78,.30)),back=normalize(float3(-.62,.30,-.55));
  float occl=lerp(.45,1.,vShade),lum=dot(pn,key)*.5+.5; lum=clamp(lum*lerp(.62,1.,occl)+(dab.w-.5)*.07,0.,1.);
  float bristle=strokes(vRest*float3(.30,1.5,1.5)).x-.5; lum+=eye?0.:bristle*.07;
  float face=_Front*(eye?0.:1.)*smoothstep(-60.,-20.,vRest.y)*smoothstep(-6.,20.,vRest.z)*(1.-smoothstep(62.,96.,vRest.y))*(1.-smoothstep(40.,62.,abs(vRest.x))),cup=_Front*step(.7,vTint.y);
  lum=lerp(lum,.44+.40*lum,face*.9);
  float t1=smoothstep(.27,.43,lum),t2=smoothstep(.50,.67,lum),t3=smoothstep(.76,.93,lum);
  float grey=dot(col,float3(.3,.55,.15)); float3 rich=max(lerp(grey.xxx,col,1.28),0.);
  float3 dark=rich*float3(.13,.12,.30)+float3(.012,.012,.050),mid=rich*float3(.42,.36,.56)+float3(.012,.008,.030),light=rich*float3(.98,.84,.74),top=rich*float3(1.42,1.22,.96)+float3(.075,.048,.018);
  lit=lerp(lerp(lerp(dark,mid,t1),light,t2),top,t3);
  lit*=1.+((dab.w-.5)*.26+(fine.w-.5)*.26)*0.38; lit=lerp(lit,lit*lerp(float3(1.12,.96,.88),float3(.88,1.0,1.14),dab.x),.55);
  if(eye)lit=col*(.62+.55*smoothstep(-.5,.7,dot(smoothN,key)));
  if(metal>0.)lit=lerp(rich*float3(.20,.13,.20),lerp(rich*float3(.85,.62,.42),float3(1.25,1.02,.62),smoothstep(.70,.80,lum)),smoothstep(.36,.48,lum));
  float edge=1.-max(0.,smoothN.z),rimBand=smoothstep(.52,.60,edge+(fine.w-.5)*.22)*smoothstep(.05,.35,dot(smoothN,back)+.25);
  if(!eye){lit=lerp(lit,lerp(_Accent,float3(.62,.86,1.),.35)*1.05,rimBand*.30*lerp(.5,1.,occl));
    float ink=smoothstep(.72,.88,edge+(fine.w-.5)*.18)*(1.-rimBand); lit=lerp(lit,rich*.10+float3(.012,.008,.03),ink*.85);}
  if(!eye){ // engraved lines, only where the paint falls into shadow; they fade out before they get too thin to draw
    float u=(vRest.y+vRest.x*.55+vRest.z*.3)*.30+(dab.x-.5)*.10,v=(vRest.y-vRest.x*.55+vRest.z*.3)*.30,fu=fwidth(u),fv=fwidth(v);
    float l1=abs(frac(u)-.5)*2.,l2=abs(frac(v)-.5)*2.,a1=smoothstep(.66,.30,lum)*.62,a2=smoothstep(.40,.16,lum)*.55;
    float h1=(1.-smoothstep(a1-fu*2.,a1+fu*2.,l1))*step(.02,a1)*(1.-smoothstep(.25,.5,fu)),h2=(1.-smoothstep(a2-fv*2.,a2+fv*2.,l2))*step(.02,a2)*(1.-smoothstep(.25,.5,fv));
    float3 inkc=rich*.07+float3(.012,.010,.045); lit=lerp(lit,inkc,max(h1,h2*.8)*0.92*(1.-face)*(1.-cup*.8));
    lit=lerp(lit,lit*float3(1.10,.98,.80)+float3(.030,.018,.0),0.8);
    float g=edge+(fine.w-.5)*.07,leaf=smoothstep(.56,.62,g)*(1.-smoothstep(.76,.81,g)),glint=.62+.75*smoothstep(.35,.85,lum)+(dab.y-.5)*.35;
    lit=lerp(lit,float3(1.02,.62,.17)*glint,leaf*0.95*(1.-face)*(1.-cup)); lit=lerp(lit,inkc,smoothstep(.77,.84,g)*0.9);
  }
  lit+=_Accent*_Charge*.10*edge;
  }
  lit+=emit; lit=lit*(2.51*lit+.03)/(lit*(2.43*lit+.59)+.14);
  return float4(pow(clamp(lit,0.,1.),float3(.4545,.4545,.4545)),1.);
}
 float4 Frag(Skin i):SV_Target {return Paint(i);}
 ENDCG
 } }
}
