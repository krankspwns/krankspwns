#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D sharkAtlas;
    (int fins,int bodies,int cuts) sharkSample;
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
            var sea=s.tier==3?new Color(.13f,.68f,.84f):s.tier==2?new Color(.47f,.25f,.37f):new Color(.27f,.58f,.86f);
            for(int x=0;x<1280;x+=8){
                float surface=line+6+Mathf.Sin(x*.035f+s.age*2.4f)*(5+s.tier*1.5f)+Mathf.Sin(x*.09f-s.age*3.1f)*2.5f;
                sea.a=.44f*s.water;foam.a=.83f*s.water;
                Box(new Rect(x,surface,8,Mathf.Max(170,StrikeSpots.Down(392,0)-surface)),sea);
                Box(new Rect(x,surface,8,2),foam);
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
