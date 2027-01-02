using System;
using System.Collections.Generic;

// Name tags that never cover each other or the panels. The nearest player
// keeps the spot over their head; tags behind step up out of the way, and are
// dropped rather than drift far from the person they name.
public static class HuntTags {
    public struct Tag {public int seat;public float x,y,depth,width;public bool shown;}
    public const float Height=26,Gap=2,Drift=84;
    public static void Place(List<Tag> tags,List<(float x,float y,float w,float h)> panels){
        tags.Sort((a,b)=>a.depth.CompareTo(b.depth));
        var used=new List<(float x,float y,float w,float h)>();
        for(int i=0;i<tags.Count;i++){
            var t=tags[i];
            float top=t.y-Height/2,left=t.x-t.width/2;
            bool moved=true;int guard=0;
            while(moved&&guard++<24){
                moved=false;
                foreach(var o in used)if(Hits(left,top,t.width,o)){top=o.y-Height-Gap;moved=true;}
            }
            bool ok=t.y-Height/2-top<=Drift&&left>=0&&left+t.width<=1280&&top>=76;
            foreach(var o in panels)if(Hits(left,top,t.width,o))ok=false;
            t.shown=ok;t.y=top+Height/2;
            if(ok)used.Add((left,top,t.width,Height));
            tags[i]=t;
        }
    }
    static bool Hits(float x,float y,float w,(float x,float y,float w,float h) o)=>x<o.x+o.w&&x+w>o.x&&y<o.y+o.h&&y+Height>o.y;
}
