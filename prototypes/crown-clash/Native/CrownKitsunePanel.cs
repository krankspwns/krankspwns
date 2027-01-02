#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    readonly Texture2D[] foxSheets=new Texture2D[3];
    (int foxes,int gates,int flames,int blasts) foxSample;
    void DrawKitsune(CrownKitsune cast,float elapsed){
        if(elapsed<0||elapsed>cast.Impact(cast.flights.Length-1)+.84f)return;
        int tier=cast.tier;
        if(!foxSheets[tier-1])foxSheets[tier-1]=Resources.Load<Texture2D>("Crown/kitsune-"+tier);
        var sheet=foxSheets[tier-1];
        if(!sheet)return;
        float clock=cast.Clock(elapsed);
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        void Stamp(float x,float y,int u,int v,int w,int h,float cx,float cy,float scale,Color tint,float alpha){
            tint.a=alpha;
            GUI.color=tint;
            GUI.DrawTextureWithTexCoords(new Rect(x-cx*scale,y-cy*scale,w*scale,h*scale),sheet,
                new Rect(u/2048f,1-(v+h)/2048f,w/2048f,h/2048f));
        }
        void Glow(float x,float y,float r,Color color,float alpha)=>Stamp(x,y,1280,1792,256,256,128,128,r/125,color,alpha);
        Color light=tier==3?new Color(.59f,.97f,1):tier==2?new Color(1,.84f,.39f):new Color(.53f,.91f,1);
        Color dark=tier==3?new Color(.69f,.37f,1):tier==2?new Color(1,.2f,.1f):new Color(.25f,.57f,1);
        foreach(var f in cast.flights){
            float age=clock-f.start,blast=clock-f.hit;
            if(age<0||blast>=.54f)continue;
            float leap=f.Jump(clock),open=f.Open(clock),fade=f.Fade(clock);
            if(open>.02f){
                float size=(.65f+.35f*open)*(tier==3?1.14f:tier==2?1.04f:.94f);
                int gate=Mathf.RoundToInt(age/.3f)&3;
                Stamp(f.x,Mathf.Max(StrikeSpots.Down(152,0),f.y-44),gate*512,1280,512,512,256,270,size,Color.white,Mathf.Clamp01(open*1.35f));
                foxSample.gates++;
            }
            if(fade<.99f){
                var p=cast.Fox(f,clock);
                float size=(.28f+.74f*Mathf.Clamp01(leap*2.5f))*(tier==3?1.12f:tier==2?1.06f:1.02f);
                int frame=leap<1?Mathf.RoundToInt(leap*11):11+Mathf.Clamp(Mathf.RoundToInt((age-f.leap)/.14f),0,4);
                var soon=cast.Fox(f,clock-.03f);
                var live=new BeastState{t=clock*1000,stride=2*Mathf.PI*(-.12f+1.5f*Mathf.Min(1,leap/.72f)),
                    leap=Mathf.Clamp01((leap-.56f)/.2f),stand=Mathf.Clamp01((leap-.8f)/.2f)*(1-Mathf.Min(1,fade*2.5f))};
                if(!Creature("kitsune",tier,live,p.x,p.y,.0532f,size,size,1-fade,(p.x-soon.x)/.03f,(p.y-soon.y)/.03f))
                    Stamp(p.x,p.y,frame%4*512,frame/4*320,512,320,272,164,size/.875f,Color.white,1-fade);
                foxSample.foxes++;
            }
            for(int i=0;i<cast.Count;i++){
                float since=age-f.leap-cast.Land(i);
                if(since<0){
                    for(int j=1;j<=3&&age>j*.03f;j++){
                        var tail=cast.Wisp(f,clock-j*.03f,i);
                        Glow(tail.x,tail.y,13-j*2,dark,.55f-j*.12f);
                    }
                    var p=cast.Wisp(f,clock,i);
                    int frame=(Mathf.RoundToInt(age/.09f)+i)&7;
                    Stamp(p.x,p.y,frame*128,1792,128,128,64,80,1,Color.white,1);
                    foxSample.flames++;
                    continue;
                }
                if(since<.34f){
                    float k=since/.34f;
                    Stamp(f.x,f.y,1024,1792,256,256,128,128,(95+tier*18)*k*(2-k)/122,light,1-k);
                }
                for(int j=0;j<10+tier*2;j++){
                    float k=since/(.26f+(j*53%301)*.001f);
                    if(k>=1)continue;
                    float a=j*2.4f+i,r=since*(80+j*139%241);
                    Glow(f.x+r*Mathf.Cos(a),f.y+r*Mathf.Sin(a)+20*since*since,(10-j%7)*(1-k),Color.Lerp(Color.white,dark,k),1-k);
                }
            }
            if(blast>=0){
                float k=blast/.54f,r=(280+tier*55)*k*(2-k);
                Stamp(f.x,f.y,1024,1792,256,256,128,128,r/122,light,1-k);
                Glow(f.x,f.y,180+r*.4f,dark,1-k);
                Glow(f.x,f.y,96+r*.26f,light,1-k);
                Glow(f.x,f.y,56+r*.11f,Color.white,1-k);
                foxSample.blasts++;
            }
        }
        GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
