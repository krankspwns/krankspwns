#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D sharkAtlas;
    (int fins,int bodies,int cuts) sharkSample;
    Texture2D seaSheet,seaFoam;
    void SeaShapes(){
        if(seaSheet)return;
        Texture2D Sheet(System.Func<float,float,float> alpha,System.Func<float,float> light){
            var t=new Texture2D(256,256,TextureFormat.RGBA32,false,true){wrapModeU=TextureWrapMode.Repeat,wrapModeV=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var dots=new Color32[256*256];
            for(int i=0;i<dots.Length;i++){
                float x=(i%256)/256f*Mathf.PI*2,down=255-i/256,top=9+5*Mathf.Sin(x)+2*Mathf.Sin(3*x+1);
                byte l=(byte)(255*light(Mathf.Clamp01((down-top)/200f)));
                dots[i]=new Color32(l,l,l,(byte)(255*Mathf.Clamp01(alpha(down-top,down))));
            }
            t.SetPixels32(dots);t.Apply();return t;
        }
        seaSheet=Sheet((d,down)=>d+.5f,k=>1-.72f*k);
        seaFoam=Sheet((d,down)=>1.6f-Mathf.Abs(d-1.2f),k=>1);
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
            var s=new CrownShark(elapsed,i,show.tier,count,dir,cx,cy);
            if(!s.visible)continue;
            float line=CrownShark.Sea(cy),mid=cx+(count-1)*22;
            var foam=s.tier==3?new Color(.48f,.96f,1):s.tier==2?new Color(1,.65f,.71f):new Color(.78f,.92f,1);
            if(Event.current.type==EventType.Repaint){
                // One continuous sheet of water: a far swell, the near one, and a line of foam.
                SeaShapes();
                float deep=Mathf.Max(170,StrikeSpots.Down(392,0)-line)+24;
                var saveColour=GUI.color;
                for(int layer=0;layer<2;layer++){
                    var place=new Rect(0,line-10-8*(1-layer),1280,deep);
                    var wave=new Rect(layer==0?.3f-s.age*.11f:s.age*.16f,0,layer==0?4.2f:5.6f,1);
                    int deepInk=s.tier==3?layer==0?0x2aa7c4:0x0f6f93:s.tier==2?layer==0?0x8a5a72:0x5c3a50:layer==0?0x3d86bd:0x1c5f9c;
                    GUI.color=Paint(deepInk,(layer==0?.5f:.84f)*s.water);
                    GUI.DrawTextureWithTexCoords(place,seaSheet,wave);
                    GUI.color=new Color(foam.r,foam.g,foam.b,(layer==0?.35f:.95f)*s.water);
                    GUI.DrawTextureWithTexCoords(place,seaFoam,wave);
                }
                GUI.color=saveColour;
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
                sharkSample.bodies++;
            }
            for(int j=0;j<count;j++){
                float t=s.age-CrownShark.Bite(j,count,dir);
                if(t<0||t>=.48f)continue;
                for(int n=0;n<14;n++){
                    float a=n*2.4f,r=(100+n*12)*t;
                    foam.a=1-t/.48f;
                    Box(new Rect(cx+j*44-dir*8+Mathf.Cos(a)*r,cy+Mathf.Sin(a)*r+300*t*t,4,5),foam);
                }
            }
        }
        GUI.matrix=board;
        GUI.color=original;
    }
}
#endif
