using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

internal static class CardArt {
    public const string Suits="SHDCJ";
    public static (string rank,char suit) Decode(string code,bool suitFirst){
        if(code=="JK")return ("JK",'J');
        string rank=suitFirst?code.Substring(1):code.Substring(0,code.Length-1);
        return (rank=="T"?"10":rank,suitFirst?code[0]:code[code.Length-1]);
    }
    // Coordinates run from -1 to 1 with positive y pointing up.
    static bool Disc(float x,float y,float radius)=>x*x+y*y<=radius*radius;
    static bool Heart(float x,float y)=>Disc(x-.4f,y-.38f,.46f)
        ||(y<=.38f&&x<.86f&&x<.72f*(y+.91f));
    public static bool Inside(char suit,float x,float y){
        x=Math.Abs(x);
        bool stem=y<0&&y>-.88f&&x<.1f+.35f*y*y;
        return suit switch{
            'D'=>x+.83f*Math.Abs(y)<.78f,
            'H'=>Heart(x,y),
            'S'=>Heart(x,-y*1.2f+.12f)||stem,
            'C'=>Disc(x,y-.48f,.41f)||Disc(x-.45f,y+.13f,.42f)||stem,
            'J'=>(y>-.6f&&y<.85f&&x<.63f+.32f*y&&y<.83f-3*Math.Min(x,Math.Abs(x-.88f)))
                 ||(y>-.85f&&y<-.68f&&x<.5f),
            _=>false
        };
    }
    // Leave a wider gap between the four scoring rows (1, 1, 2, 3).
    public static float CrownCenter(int i)=>Center(i,7,123)+48*((i<2?i:i<4?2:3)-1.5f);
    public static float Center(int i,int count,float pitch)=>640+(i-(count-1)*.5f)*pitch;
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    readonly Texture2D[] marks=new Texture2D[CardArt.Suits.Length];
    Texture2D Mark(char suit){
        int index=CardArt.Suits.IndexOf(suit);
        if(marks[index])return marks[index];
        const int size=64;
        var texture=new Texture2D(size,size,TextureFormat.RGBA32,true){wrapMode=TextureWrapMode.Clamp};
        var pixels=new Color32[size*size];
        for(int y=0;y<size;y++)for(int x=0;x<size;x++){
            int hits=0;
            for(int j=0;j<4;j++)for(int i=0;i<4;i++)
                if(CardArt.Inside(suit,(x+(i+.5f)/4)/32-1,(y+(j+.5f)/4)/32-1))hits++;
            pixels[y*size+x]=new Color32(255,255,255,(byte)(hits*255/16));
        }
        texture.SetPixels32(pixels);
        texture.Apply(true,true);
        return marks[index]=texture;
    }
    void DrawFace(Rect r,string code,Color border,Color paper,bool suitFirst=false,float opacity=1){
        Color Fade(Color color){color.a*=opacity;return color;}
        if(string.IsNullOrEmpty(code)||code.Length<2){Box(r,Fade(Ink));return;}
        var (rank,suit)=CardArt.Decode(code,suitFirst);
        if(CardArt.Suits.IndexOf(suit)<0){Box(r,Fade(Ink));return;}
        Color ink=suit=='H'||suit=='D'||suit=='J'?new Color(.68f,.04f,.14f):Ink;
        Box(new Rect(r.x+2,r.y+4,r.width,r.height),Fade(Color.black));
        Box(r,Fade(border));
        Box(new Rect(r.x+3,r.y+3,r.width-6,r.height-6),Fade(paper));
        ink=Fade(ink);
        float h=r.height*.44f;
        int font=Mathf.FloorToInt(Mathf.Min(h*(r.width>=110 && r.height>=115 ? .86f : .71f),(r.width-12)*.59f));
        Label(new Rect(r.x+3,r.y+4,r.width-6,h),rank,font,ink);
        float side=Mathf.Min(r.width-10,r.height-h-9);
        GUI.color=ink;
        GUI.DrawTexture(new Rect(r.center.x-side/2,r.y+h+3,side,side),Mark(suit));
        GUI.color=Color.white;
    }
}
#endif
