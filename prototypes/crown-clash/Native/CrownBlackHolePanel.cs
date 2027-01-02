#if UNITY_5_3_OR_NEWER
using UnityEngine;

public sealed partial class PartyTable {
    Texture2D holeSheet;
    (int disks,int pulls,int rings,int bursts) holeSample;
    void DrawBlackHoles(CrownShowdown show,float elapsed,int columns,float pitch){
        if(elapsed<0||elapsed>(show.targets.Length-1)*CrownBlackHole.Interval+CrownBlackHole.Impact+1.5f)return;
        if(!holeSheet)holeSheet=Resources.Load<Texture2D>("Crown/blackhole");
        if(!holeSheet)return;
        var board=GUI.matrix;GUI.matrix=board*Matrix4x4.Translate(new Vector3(0,64,0));
        var prior=GUI.color;
        int tier=show.tier;
        void Sprite(Vector2 center,float radius,int x,int y,int size,Color color,float alpha){
            color.a=alpha;
            GUI.color=color;
            GUI.DrawTextureWithTexCoords(new Rect(center.x-radius,center.y-radius,2*radius,2*radius),
                holeSheet,new Rect(x/2048f,1-(y+size)/2048f,size/2048f,size/2048f));
        }
        void Light(Vector2 center,float radius,Color color,float alpha)=>Sprite(center,radius,1024,1344,256,color,alpha);
        var violet=new Color(.45f,.15f,.8f);
        var hot=tier==3?new Color(.63f,.94f,1):tier==2?new Color(1,.65f,.86f):new Color(.88f,.69f,1);
        for(int n=0;n<show.targets.Length;n++){
            var hole=new CrownBlackHole(elapsed,tier,n);
            if(hole.age<0||hole.after>=1.15f)continue;
            int seat=show.targets[n];
            var target=new Vector2(StrikeSpots.X(seat,48+seat%columns*pitch+(pitch-9)/2),StrikeSpots.Y(seat,356+seat/columns*112));
            // Index particles by emission tick so re-paints never consume deal RNG.
            float t=hole.age-.65f;
            if(hole.Contact>=0)t=1.17f+hole.after;
            if(t>=0&&t<1.39f){
                for(int tick=Mathf.Max(0,Mathf.CeilToInt((t-.44f)*60));tick<=56&&tick<=t*60;tick++){
                    float life=t-tick/60f;
                    for(int j=0;j<2+tier*2;j++){
                        int seed=tick*8+j;
                        float angle=seed*2.39996f;
                        float r=(140+seed*97%(120+tier*30))*(1-life/.42f);
                        var pos=target+new Vector2(Mathf.Cos(angle),.8f*Mathf.Sin(angle))*r;
                        Light(pos,Mathf.Lerp(6+tier,1,life/.44f),Color.Lerp(hot,violet,life/.44f),1-life/.44f);
                    }
                }
            }
            if(hole.Charging)holeSample.pulls++;
            if(hole.radius>=2){
                int frame=hole.Frame;
                Sprite(target,hole.radius*168/43,336*(frame%6),336*(frame/6),336,Color.white,1);
                holeSample.disks++;
            }
            if(hole.Contact<0)continue;
            float age=hole.after;
            if(hole.Contact<.44f)Light(target,340,hot,(tier==3?.68f:.55f)*(1-hole.Contact/.44f));
            for(int i=0;i<2;i++){
                float k=age/(i==0?.58f:.4f);
                if(k>=1)continue;
                float radius=(i==0?280+tier*55:180+tier*20)*k*(2-k);
                Sprite(target,radius*256/244,i*512,1344,512,i==0?hot:Color.white,1-k);
                holeSample.rings++;
            }
            for(int j=0;j<hole.Burst;j++){
                float k=age/(.5f+(j*73%651)*.001f);
                if(k>=1)continue;
                float angle=j*2.39996f,r=(140+j*197%421)*age;
                var pos=target+new Vector2(r*Mathf.Cos(angle),r*Mathf.Sin(angle)+40*age*age);
                Light(pos,Mathf.Lerp(6+j%13,1,k),Color.Lerp(hot,violet,k),1-k);
                holeSample.bursts++;
            }
        }
        GUI.color=prior;
        GUI.matrix=board;
    }
}
#endif
