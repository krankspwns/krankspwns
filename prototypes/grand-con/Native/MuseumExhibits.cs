using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif
using static MuseumWorld;

sealed partial class MuseumFloor {
    public int vision=260;
    public static int Exhibit(string room)=>room switch {
        "Lobby"=>4,"Gallery"=>0,"Vault"=>2,"Security"=>3,"Workshop"=>5,"Service Hall"=>7,
        _=>throw new ArgumentException("Unknown exhibit room",nameof(room))
    };
    public static int Badge(string symbol)=>symbol switch {
        "!"=>8,"↗"=>9,"II"=>10,"Deliver"=>11,
        _=>throw new ArgumentException("Unknown job",nameof(symbol))
    };
    public static float Radius(bool delivery,float time,bool reduced){
        if(reduced)return delivery?16:9;
        return delivery?16+2*(float)Math.Sin(time/.3):9*(1+.08f*(float)Math.Sin(time/.6));
    }
    // The map overview has different horizontal and vertical scales.
    // Return the texture coordinate at a point in GUI space (origin top left).
    public (float u,float v) LightUV(Projection plan,float x,float y){
        float u=.5f+(x-plan.X(center))/(2*vision*plan.sx);
        float v=.5f-(y-plan.Y(center))/(2*vision*plan.sy);
        return (u,v);
    }
}

#if UNITY_5_3_OR_NEWER
partial class PartyTable {
    Texture2D museumExhibits,normalSight,limitedSight;
    void DrawMuseumExhibits(MuseumFloor f,MuseumFloor.Projection plan){
        if(!museumExhibits)museumExhibits=Resources.Load<Texture2D>("Museum/exhibits");
        if(museumExhibits){
            GUI.color=new Color(1,1,1,.8f);
            foreach(var room in Rooms){
                int index=MuseumFloor.Exhibit(room.name);
                // On the overview the room title covers the original wall position.
                var area=plan.sx==1
                    ?new Rect(plan.X(room.at)+148,plan.Y(room.at)+32,48,43)
                    :new Rect(plan.X(room.at)+54,plan.Y(room.at)+21,18,16);
                var uv=new Rect((index%4*64+8)/256f,1-(index/4*64+53)/256f,48/256f,43/256f);
                GUI.DrawTextureWithTexCoords(area,museumExhibits,uv);
            }
            GUI.color=Color.white;
        }
        if(!normalSight)normalSight=Resources.Load<Texture2D>("Museum/vision260");
        if(!limitedSight)limitedSight=Resources.Load<Texture2D>("Museum/vision110");
        var shade=f.vision==110?limitedSight:normalSight;
        if(!shade)return;
        if(shade.wrapMode!=TextureWrapMode.Clamp)shade.wrapMode=TextureWrapMode.Clamp;
        var lower=f.LightUV(plan,0,MuseumFloor.PlanHeight);
        var upper=f.LightUV(plan,MuseumFloor.PlanWidth,0);
        GUI.DrawTextureWithTexCoords(new Rect(0,0,MuseumFloor.PlanWidth,MuseumFloor.PlanHeight),
            shade,new Rect(lower.u,lower.v,upper.u-lower.u,upper.v-lower.v));
    }
    void DrawMuseumJob(string symbol,float x,float y){
        if(x<0||y<0||x>MuseumFloor.PlanWidth||y>MuseumFloor.PlanHeight)return;
        int badge=MuseumFloor.Badge(symbol);
        bool delivery=badge==11;
        float radius=MuseumFloor.Radius(delivery,Time.time,reduce);
        float size=radius*64/(delivery?26:18);
        if(museumExhibits){
            var dest=new Rect(x-size/2,y-size/2,size,size);
            var uv=new Rect(badge%4*.25f,.25f,.25f,.25f);
            GUI.DrawTextureWithTexCoords(dest,museumExhibits,uv);
        }else if(!delivery){
            Box(new Rect(x-9,y-9,18,18),Gold);
            Label(new Rect(x-9,y-9,18,18),symbol,12,Ink);
        }
        if(delivery){
            float left=Mathf.Clamp(x-34,0,MuseumFloor.PlanWidth-68);
            float top=y<39?y+20:y-39;
            var plate=new Rect(left,top,68,18);
            Box(plate,Ink);
            Label(plate,MuseumLabel("Deliver").ToUpperInvariant(),12,new Color(.63f,.94f,.81f));
        }
    }
}
#endif
