#if UNITY_5_3_OR_NEWER
using System;
using UnityEngine;

// The small things the web paints around an attack: the contracting aim sight,
// petals, snow or bubbles in the air, gathering sparks, sweat and tears.
public sealed partial class PartyTable {
    Texture2D dropShape,petalShape,sightShape;
    // White shapes with a soft edge, tinted when drawn. inside() is >0 within the shape, in pixels.
    static Color32[] Pixels(int size,Func<float,float,float> inside){
        var dots=new Color32[size*size];
        for(int i=0;i<dots.Length;i++){
            float x=(i%size+.5f)/size*2-1,y=1-(i/size+.5f)/size*2;
            dots[i]=new Color32(255,255,255,(byte)(255*Mathf.Clamp01(inside(x,y)*size/2+.5f)));
        }
        return dots;
    }
    static Color32[][] AirPixels(){
        var drop=Pixels(64,(x,y)=>{
            // A round belly that narrows to a point at the top.
            if(y>.3f)return .62f-Mathf.Sqrt(x*x+(y-.3f)*(y-.3f));
            float k=Mathf.Clamp01((y+.95f)/1.25f);return y<-.95f?-1:.62f*Mathf.Pow(k,.8f)-Mathf.Abs(x);
        });
        var petal=Pixels(64,(x,y)=>{
            float top=-.62f*Mathf.Sqrt(Mathf.Max(0,1-x*x))*(1-.25f*x),low=.46f*Mathf.Sqrt(Mathf.Max(0,1-x*x));
            return Mathf.Min(y-top,low-y)*.8f;
        });
        var sight=Pixels(256,(x,y)=>{
            float r=Mathf.Sqrt(x*x+y*y),a=Mathf.Atan2(y,x),quarter=Mathf.Repeat(a+Mathf.PI/4,Mathf.PI/2)-Mathf.PI/4;
            float arc=Mathf.Abs(quarter)<.51f?.02f-Mathf.Abs(r-.84f):-1;
            float along=r*Mathf.Cos(quarter)-.755f,across=Mathf.Abs(r*Mathf.Sin(quarter));
            float tip=along>0&&along<.16f?along*.45f-across:-1;
            return Mathf.Max(arc,tip);
        });
        return new[]{drop,petal,sight};
    }
    // Bake the masks off the GUI thread while the player is arranging cards.
    // Only the pixel buffers cross threads, never a Unity texture or component.
    static System.Threading.Tasks.Task<Color32[][]> maskPixels;
    static Texture2D AirTexture(int size,Color32[] dots){
        var t=new Texture2D(size,size,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
        t.SetPixels32(dots);t.Apply(false,true);return t;
    }
    void AirShapes(){
        if(dropShape)return;
        var data=maskPixels!=null&&maskPixels.IsCompletedSuccessfully?maskPixels.Result:AirPixels();
        dropShape=AirTexture(64,data[0]);
        petalShape=AirTexture(64,data[1]);
        sightShape=AirTexture(256,data[2]);
    }
    void Stamped(Texture2D t,Rect r,int ink,float alpha){
        if(Event.current.type!=EventType.Repaint||alpha<=0||!t)return;
        var old=GUI.color;GUI.color=Paint(ink,alpha);GUI.DrawTexture(r,t);GUI.color=old;
    }
    static float Scatter(int i,int salt){float v=Mathf.Sin(i*127.1f+salt*311.7f)*43758.5453f;return v-Mathf.Floor(v);}
    void StrikeAir(CrownShowdown fight,float strength){
        if(reduce||strength<=0||fight.style==null)return;
        AirShapes();
        bool petals=fight.style is "katana" or "kitsune" or "ninja",snow=fight.style=="ice",sea=fight.style is "kraken" or "shark" or "cannon";
        int ink=petals?fight.tier==3?0x8dfaff:fight.tier==2?0xffe084:0xffccdf:snow?0xefffff:0xffe9ae;
        float t=Time.unscaledTime;
        for(int i=0;i<(snow?68:35);i++){
            float a=Scatter(i,1),b=Scatter(i,2),c=Scatter(i,3);
            float x=Mathf.Repeat(a+t*(.025f+.07f*c),1)*844+12*Mathf.Sin(3*t+b*78),y=Mathf.Repeat(b+t*(.09f+c*.18f),1)*390,s=4+6*c;
            if(petals)Turned((a*91+t*3)*Mathf.Rad2Deg,new Vector2(x,y),()=>{float turn=Mathf.Max(.12f,Mathf.Abs(Mathf.Cos(t*4+a*36)));Stamped(petalShape,new Rect(x-s,y-s*turn,s*2,s*2*turn),ink,.85f*strength);});
            else if(sea)Ring(new Vector2(x,390-y),6*c+.9f,1,0xc5ffff,.6f*strength);
            else{float r=2.5f*c+.4f,at=snow?y:390-y;Fill(new Rect(x-r,at-r,r*2,r*2),ink,r,.85f*strength);}
        }
    }
    void Sight(Vector2 from,Vector2 to,float radius,int accent,float age){
        if(age<0)return;
        AirShapes();
        float k=Mathf.Min(1,age/.41f),u=1-k;
        if(k<1){
            var d=from-to;float bend=Mathf.Min(90,d.magnitude*.22f),glow=.85f*Mathf.Sin(k*Mathf.PI);
            Vector2 At(float v)=>to+d*(1-v)*(1-v)+2*v*(1-v)*new Vector2(d.x/2,d.y/2-bend);
            int dashes=Mathf.Clamp(Mathf.RoundToInt(d.magnitude/13),4,60);float run=Mathf.Repeat(age*7.7f,1);
            for(int i=0;i<dashes;i++){
                float v=(i+run)/dashes;if(v>1)continue;
                Vector2 p=At(v),q=At(Mathf.Min(1,v+.54f/dashes));float long_=(q-p).magnitude;
                Turned(Mathf.Atan2(q.y-p.y,q.x-p.x)*Mathf.Rad2Deg,p,()=>Fill(new Rect(p.x,p.y-1,long_,2),accent,1,glow));
            }
            var head=At(k);Fill(new Rect(head.x-4,head.y-4,8,8),0xfffbd1,4,glow);
        }
        float r=radius*(1+.65f*u*u*u+.035f*Mathf.Sin(age*8)),size=r/.84f;
        Turned((u*u*1.3f+.08f*Mathf.Sin(age*4))*Mathf.Rad2Deg,to,()=>Stamped(sightShape,new Rect(to.x-size,to.y-size,size*2,size*2),0xff504e,.9f*k));
        Ring(to,r+4,1,0xfff1bf,.9f*k);
    }
    // The sight goes to one hand at a time, as each blow is prepared.
    void Sights(RevealPacket b,float t,Func<int,Vector2> head,Func<int,(Vector2 at,float radius)> hand,int accent){
        var fight=rowShow.strike.show;
        if(reduce||fight.tier==0||fight.style is "katana" or "ice"||rowShow.strike.leaders.Length==0)return;
        float from=rowShow.fuse;
        foreach(int seat in fight.targets){
            float hit=rowShow.fuse+fight.Contact(seat)-fight.cascade;
            if(t>=from&&t<hit){
                var aim=hand(seat);Sight(head(rowShow.strike.leaders[0]),aim.at,aim.radius,accent,t-from);
                foreach(int also in rowShow.strike.hits)if(Array.IndexOf(fight.targets,also)<0&&Mathf.Approximately(fight.Contact(also),fight.Contact(seat))){var two=hand(also);Sight(head(rowShow.strike.leaders[0]),two.at,two.radius,accent,t-from);}
                return;
            }
            from=Mathf.Max(from,hit);
        }
    }
    // The ink of each attack's score, as popT is given it.
    static int PenaltyInk(CrownShowdown f){
        int Pick(int a,int b,int c)=>f.tier==3?c:f.tier==2?b:a;
        return f.style switch{
            "eagle"=>Pick(0xcfe6ff,0xffb84d,0xffe078),"kitsune"=>Pick(0x9eeeff,0xffb84d,0xc8f8ff),"wolf"=>Pick(0xbfe8ff,0xff8b78,0x8cfaff),
            "cards"=>Pick(0xffd86b,0xffd86b,0xffe88a),"kraken"=>Pick(0x7ef2dc,0xff9d82,0x8cfaff),"meteors"=>Pick(0xffb347,0xffb347,0xe4b8ff),
            "shark"=>Pick(0x9fd8ff,0xff9d78,0x7cf7ff),"blackhole"=>Pick(0xe0b8ff,0xe0b8ff,0xb8f0ff),"fist"=>Pick(0xffd27a,0xffd27a,0xd8c4ff),
            "cannon"=>Pick(0xffb02e,0xffb02e,0xd8b4ff),"ufo"=>Pick(0x9dffd0,0xffd27a,0xd4b8ff),"comet"=>Pick(0xffc247,0x9ae8ff,0xf0b8ff),
            "ice"=>Pick(0x79faff,0x79faff,0xbf9bff),_=>Accent(f)};
    }
    // .atk-score: the penalty on its torn plate, slammed in beside the struck hand.
    void PenaltyTag(Vector2 at,float age,CrownShowdown fight){
        int ink=PenaltyInk(fight);
        float wait=fight.style switch{"shark"=>.30f,"meteors"=>.35f,"comet" or "cannon"=>.3f,"blackhole"=>.25f,"ufo"=>.22f,"fist"=>.2f,"ice"=>.18f,_=>.095f};
        float t=(age-wait)/1.46f;
        if(t<=0||t>=1)return;
        bool critical=fight.penalty>=4||fight.tier>=2;
        float scale=Mathf.Min(1.42f,1+.115f*Mathf.Min(4,Mathf.Log(Mathf.Max(1,fight.penalty),2))+(fight.tier>=2?.06f:0));
        float peak=critical?1.24f:1.15f,pop,turn,rise=0,alpha=1;
        if(t<.11f){float k=t/.11f;pop=Mathf.Lerp(.22f,peak,k);turn=Mathf.Lerp(12,-9,k);alpha=k;}
        else if(t<.22f){float k=(t-.11f)/.11f;pop=Mathf.Lerp(peak,.97f,k);turn=Mathf.Lerp(-9,-4,k);}
        else if(t<.34f){float k=(t-.22f)/.12f;pop=Mathf.Lerp(.97f,1.03f,k);turn=Mathf.Lerp(-4,-5,k);rise=6*k;}
        else if(t<.78f){float k=(t-.34f)/.44f;pop=Mathf.Lerp(1.03f,1,k);turn=-5;rise=6+4*k;}
        else{float k=(t-.78f)/.22f;pop=Mathf.Lerp(1,.88f,k);turn=-5*(1-k);rise=10+16*k;alpha=1-k;}
        float em=34*scale;string label="×"+fight.penalty;
        float wide=LeanWide(label,Mathf.RoundToInt(em))+.84f*em,high=1.08f*em;
        var center=new Vector2(Mathf.Clamp(at.x,wide*.68f+8,836-wide*.68f),Mathf.Clamp(at.y+(at.y<179?96:-74),72,344)-rise);
        var matrix=GUI.matrix;var old=GUI.color;
        try{
            GUI.matrix=matrix*Matrix4x4.TRS(center,Quaternion.Euler(0,0,turn),new Vector3(pop,pop,1));
            if(critical)Halo(Vector2.zero,wide*.72f,ink,.3f*alpha);
            var plate=new Rect(-wide*.56f,-high*.35f,wide*1.12f,high*.81f);string art=critical?"Strike/tag-crit":"Strike/tag";
            GUI.color=new Color(1,1,1,alpha);GUI.DrawTexture(plate,CrownArt(art));
            GUI.color=Paint(ink,alpha);GUI.DrawTexture(plate,CrownArt(art+"-ink"));
            GUI.color=new Color(1,1,1,alpha);
            int font=Mathf.RoundToInt(em);var box=new Rect(-wide/2+.42f*em,-high/2,wide,high*.96f);
            for(int i=0;i<8;i++){var edge=box;edge.position+=new Vector2(Mathf.Cos(i*.785f),Mathf.Sin(i*.785f))*em*.055f;Leaning(edge,label,font,0x19101e);}
            var drop=box;drop.y+=em*.1f;Leaning(drop,label,font,0x130d19);
            Leaning(box,label,font,critical?0xfff6c9:ink);
        }finally{GUI.matrix=matrix;GUI.color=old;}
    }
    // A fighter on the darkened table: charging, striking, afraid or hurt.
    void Fighter(RevealPacket b,int seat,float t,float x,float foot,float size,int accent){
        bool leads=Array.IndexOf(rowShow.strike.leaders,seat)>=0;
        float now=Time.unscaledTime,pulse=Mathf.Sin(now*8);
        if(leads)Halo(new Vector2(x,foot-size*.5f),size*.68f,accent,.66f+.16f*pulse,.08f/.68f);
        float yaw=Mathf.Clamp((421-x)/300,-1,1)*.38f;
        if(reduce){FeltFigure(seat,x,foot,size,yaw);return;}
        AirShapes();
        float hit=rowShow.fuse;
        if(leads){foreach(int other in rowShow.strike.hits)hit=Mathf.Min(hit==rowShow.fuse?float.MaxValue:hit,rowShow.fuse+rowShow.strike.show.Contact(other)-rowShow.strike.show.cascade);}
        else hit=rowShow.fuse+rowShow.strike.show.Contact(seat)-rowShow.strike.show.cascade;
        bool landed=t>=hit&&rowShow.strike.show.tier>0;
        float age=landed?t-hit:t-rowShow.turned,lift=0,lean=0,grow=1;
        if(leads&&!landed){float gather=Mathf.Min(1,age/.42f);lift=-.042f*gather*(1+pulse*.45f)*size;grow=1+.026f*pulse;}
        else if(leads){lift=-.042f*Mathf.Exp(-age/.1f)*size;grow=1+.09f*Mathf.Sin(Mathf.Min(1,age/.32f)*Mathf.PI);}
        else if(!landed){lean=.033f*Mathf.Sin(age*29);grow=1+.028f*Mathf.Sin(age*16);}
        else{float kick=Mathf.Exp(-age/.17f),bounce=kick*Mathf.Cos(age*23);lift=-.13f*kick*Mathf.Abs(Mathf.Sin(age*17))*size;lean=.13f*bounce;grow=1+.1f*bounce;}
        // The web lets go a quarter of a second before the blow lands.
        string pose=leads?t>=hit-.25f?"cast":"charge":landed?"hurt":"fear";
        Turned(lean*Mathf.Rad2Deg,new Vector2(x,foot),()=>FeltFigure(seat,x,foot+lift,size*grow,yaw,pose));
        if(leads&&!landed){
            for(int i=0;i<8;i++){
                float k=Mathf.Repeat(now/.73f+i*.125f,1),a=i*2.4f+now*2,r=(.69f-.43f*k)*size,dot=Mathf.Max(.5f,.029f*size*Mathf.Sin(k*Mathf.PI));
                Fill(new Rect(x+Mathf.Cos(a)*r-dot,foot-size*.52f+Mathf.Sin(a)*r-dot,dot*2,dot*2),i%2==1?accent:0xfff8cf,dot);
            }
            foreach(int side in new[]{-1,1}){var paw=new Vector2(x+side*.32f*size,foot-(.52f-.025f*pulse)*size);Halo(paw,size*.15f,accent,1,.32f);Halo(paw,size*.048f,0xffffff,1);}
        }else if(!leads&&rowShow.strike.show.tier>0){
            void Drop(float dx,float dy,float s,float tilt,float alpha){
                var at=new Vector2(x+dx*size,foot+dy*size);float w=s*size;
                Turned(tilt,at,()=>{Stamped(dropShape,new Rect(at.x-w*.62f,at.y-w*.62f,w*1.24f,w*1.24f),0xe6ffff,alpha);Stamped(dropShape,new Rect(at.x-w*.5f,at.y-w*.5f,w,w),0x46cdff,alpha);});
            }
            if(!landed)Drop(.33f,-.77f+pulse*.04f,.2f,18,1);
            else for(int i=0;i<2;i++){
                float phase=Mathf.Repeat(age/(i==1?.56f:.49f),1),fall=Mathf.Max(0,(phase-.32f)/.68f),swell=Mathf.Min(1,.28f+phase*2.5f);
                Drop(i==0?-.12f:.12f,-.56f+.25f*fall*fall,.15f*swell,0,Mathf.Min(1,(1-phase)*5));
            }
        }
    }
}
#endif
