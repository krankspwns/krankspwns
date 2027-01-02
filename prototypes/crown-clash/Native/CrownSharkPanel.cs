#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D sharkAtlas;
    (int fins,int bodies,int cuts) sharkSample;
    Texture2D seaSheet;
    int seaTier;
    // The web surface fades to a deeper, more opaque colour over 170 pixels.
    // Bake the repeating wave and its rim once per change of tier.
    int preparingTier;
    System.Threading.Tasks.Task<Color32[]> preparingSea;
    void SeaShapes(int tier,bool warming=false){
        if(seaSheet&&seaTier==tier)return;
        // Paint reads Unity colour space. Resolve the palette on the main thread.
        Color32[] dots;
        if(preparingSea!=null&&preparingTier==tier&&preparingSea.IsCompletedSuccessfully){
            dots=preparingSea.Result;
        }else{
            if(warming&&preparingTier==tier&&preparingSea!=null)return;
            var top=Paint(tier==3?0x23afd7:tier==2?0x78415f:0x4696dc,tier==3?.62f:tier==2?.56f:.50f);
            var bottom=Paint(tier==3?0x0a1040:tier==2?0x1e0e2a:0x082864,tier==3?.88f:tier==2?.86f:.80f);
            var crest=Paint(tier==3?0x82faff:0xd7f2ff,tier==3?.85f:.70f);
            if(warming){
                preparingTier=tier;
                preparingSea=System.Threading.Tasks.Task.Run(()=>SeaPixels(tier,top,bottom,crest));
                return;
            }
            // Direct entry or a late join must not wait on a worker.
            dots=SeaPixels(tier,top,bottom,crest);
        }
        preparingSea=null;
        if(seaSheet)Destroy(seaSheet);
        seaTier=tier;
        // Match CrownSurface: the Metal IMGUI pass applies an extra transfer.
        // Sample the baked linear paint through sRGB, keeping alpha linear.
        seaSheet=new Texture2D(256,256,TextureFormat.RGBA32,false,GuiTone.Plain){
            wrapModeU=TextureWrapMode.Repeat,wrapModeV=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
        seaSheet.SetPixels32(dots);seaSheet.Apply(false,true);
    }
    static Color32[] SeaPixels(int tier,Color top,Color bottom,Color crest){
        var dots=new Color32[256*256];
        for(int x=0;x<256;x++){
            float angle=x*Mathf.PI/128;
            float wave=16+(5+1.5f*tier)*Mathf.Sin(angle)+2.5f*Mathf.Sin(3*angle+1);
            for(int y=0;y<256;y++){
                float d=y-wave;
                if(d<0)continue;
                // Compensate for successive translucent waves over the illuminated felt.
                float depth=Mathf.Clamp01(d/170);
                var water=Color.Lerp(top,bottom,depth*(2-depth));
                float light=tier==3?.65f:tier==2?.74f:.70f;
                water.r*=light;water.g*=light;water.b*=light;
                dots[(255-y)*256+x]=Color.Lerp(water,crest,Mathf.Clamp01(2.9f-d));
            }
        }
        return dots;
    }
    void SharkSpray(float x,float line,float age,int tier){
        if(age<0||age>1.25f)return;
        int ink=tier==3?0x82faff:0xd7f2ff;
        var at=new Vector2(x,line);
        Ring(at,15+age*190,2,ink,.78f*(1-age/1.25f));
        for(int n=0;n<32;n++){
            float life=.65f+.6f*Scatter(n,11);
            if(age>=life)continue;
            float vx=300*(Scatter(n,12)-.5f),vy=230+260*Scatter(n,13);
            var dot=at+new Vector2(80*(Scatter(n,14)-.5f)+vx*age,age*(440*age-vy));
            float radius=2+4*Scatter(n,15);
            Ring(dot,radius,1.5f,ink,.85f*(1-age/life));
        }
    }
    void DrawSharks(CrownShowdown show,float elapsed,int columns,float pitch){
        if(elapsed<0)return;
        if(!sharkAtlas)sharkAtlas=Resources.Load<Texture2D>("Crown/shark");
        if(!sharkAtlas)return;
        var original=GUI.color;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var saved=GUI.matrix;
        for(int i=0;i<show.targets.Length;i++){
            int seat=show.targets[i],count=show.cards[seat].Length;
            float cx=StrikeSpots.spots!=null?StrikeSpots.X(seat,0)-22*(count-1):77+seat%columns*pitch,cy=StrikeSpots.Y(seat,342.5f+seat/columns*112);
            int dir=StrikeSpots.spots!=null?(StrikeSpots.X(seat,0)>640?1:-1):CrownShark.Direction(seat,columns);
            float clock=show.sharedSharkClock?CrownShark.TableTime(elapsed,i,show.targets.Length,count):elapsed;
            var s=new CrownShark(clock,i,show.tier,count,dir,cx,cy);
            float dive=s.age-CrownShark.Release(count);
            if(dive>=.56f&&dive<1.81f){
                // Freeze the emitter at the final point on the dive, even after the water fades.
                var end=new CrownShark(CrownShark.Release(count)+.56f+i*CrownShark.Interval-.0001f,i,show.tier,count,dir,cx,cy);
                float x=Mathf.Clamp(end.x+dir*60*end.size,StrikeSpots.Across(20,20),StrikeSpots.Across(824,1260));
                SharkSpray(x,CrownShark.Sea(cy),dive-.56f,show.tier);
            }
            if(!s.visible)continue;
            float line=CrownShark.Sea(cy),mid=cx+(count-1)*22;
            var foam=s.tier==3?new Color(.48f,.96f,1):s.tier==2?new Color(1,.65f,.71f):new Color(.78f,.92f,1);
            if(Event.current.type==EventType.Repaint){
                SeaShapes(s.tier);
                var saveColour=GUI.color;
                float depth=Mathf.Max(256,StrikeSpots.Down(392,0)-line+24);
                GUI.color=new Color(1,1,1,s.water);
                GUI.DrawTextureWithTexCoords(new Rect(0,line-10,1280,depth),seaSheet,
                    new Rect(s.age*.38f,0,7.1f,1));
                GUI.color=saveColour;
                SharkSpray(640-dir*124,line,s.age-CrownShark.Breach,s.tier);
            }
            for(int j=0;j<s.Fins;j++){
                float scale=j==2?.85f:j==1?.9f:s.tier==1?1:1.15f;
                float x=mid-dir*s.fin*(j==1?-1:j==2?.45f:1);
                float y=line+4+46*s.sink+(j==1?6:j==2?-6:0);
                GUI.matrix=saved*Matrix4x4.TRS(new Vector3(x,y),Quaternion.identity,new Vector3((j==1?-dir:dir)*scale,scale,1));
                GUI.color=new Color(1,1,1,s.finAlpha);
                GUI.DrawTextureWithTexCoords(new Rect(-64,-96,128,128),sharkAtlas,new Rect((s.tier-1)/16f,0,1/16f,1/16f));
                sharkSample.fins++;
            }
            GUI.matrix=saved;
            if(s.body){
                CrownShark At(float when)=>new CrownShark(when+i*CrownShark.Interval,i,show.tier,count,dir,cx,cy);
                // The tail beats faster the harder it swims, so add up the strokes since it broke the surface.
                float swim=0;
                for(float w=CrownShark.Breach;w<s.age;w+=.02f)swim+=Mathf.Min(20,(s.age-w)*1000)*(.0105f+.0135f*At(w).power);
                float Heading(float when)=>At(Mathf.Max(when,CrownShark.Breach)).angle*Mathf.Deg2Rad;
                var live=new BeastState{bite=s.jaw,pleased=s.scrap,t=s.age*1000,swim=swim,power=s.power,lean=s.lean,shake=s.shake,trail=Trail(Heading,s.age,dir)};
                var soon=At(Mathf.Max(s.age-.03f,CrownShark.Breach));
                GUI.matrix=saved;
                bool whole=Creature("shark",s.tier,live,s.x,s.y,s.angle*Mathf.Deg2Rad,dir*s.size,s.size,1,(s.x-soon.x)/.03f,(s.y-soon.y)/.03f);
                GUI.matrix=saved*Matrix4x4.TRS(new Vector3(s.x,s.y),Quaternion.Euler(0,0,s.angle),new Vector3(dir*s.size,s.size,1));
                GUI.color=Color.white;
                int row=(s.tier-1)*4+s.JawPose;
                if(!whole)GUI.DrawTextureWithTexCoords(new Rect(-192,-120,384,240),sharkAtlas,
                    new Rect(s.Frame/8f,1-(row+1)*160/2048f,1/8f,160/2048f));
                if(s.scrap>0){
                    GUI.color=new Color(1,1,1,s.scrap);
                    GUI.DrawTextureWithTexCoords(new Rect(80,-19,64,64),sharkAtlas,new Rect(428/2048f,32/2048f,64/2048f,64/2048f));
                }
                GUI.matrix=saved;
                if(dive>0){
                    float k=Mathf.Clamp01(dive/.56f);
                    var wake=new Vector2(s.x,s.y);
                    for(int j=0;j<12;j++){
                        float a=Scatter(j,3),b=Scatter(j,6);
                        Ring(wake+new Vector2(72*(a-.5f),-k*(20+85*b)),2+5*a,1.4f,0xc4efff,.86f*k);
                    }
                }
                sharkSample.bodies++;
            }
            for(int j=0;j<count;j++){
                float t=s.age-CrownShark.Bite(j,count,dir);
                if(t<0||t>=.9f)continue;
                var mouth=new Vector2(cx+j*44-dir*8.4f,cy-3.66f);
                int tint=s.tier==3?0x6ef8ff:s.tier==2?0xffa06e:0xd2f0ff;
                float flash=Mathf.Clamp01(1-t/.38f);
                if(flash>0){
                    Ring(mouth,(120+35*s.tier)*s.size*(1-flash*flash),4+s.tier,tint,flash);
                    Glow(mouth,58,tint,.72f*flash);
                }
                for(int n=0;n<22+6*s.tier;n++){
                    float a=n*2.4f,r=(120+320*Scatter(n,7))*t;
                    foam.a=Mathf.Clamp01(1-t/(.5f+.4f*Scatter(n,1)));
                    var p=mouth+new Vector2(Mathf.Cos(a)*r,Mathf.Sin(a)*r+300*t*t-120*t);
                    if(n%3==0)Ring(p,3+4*Scatter(n,4),1.6f,0xdbf8ff,foam.a);
                    else Box(new Rect(p.x,p.y,4,6),foam);
                }
            }
        }
        GUI.matrix=board;
        GUI.color=original;
    }
}
#endif
