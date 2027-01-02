using System;
using System.Linq;

public sealed partial class GalleryMatch {
    static void MotionChecks(){
        void Check(bool ok){if(!ok)throw new Exception("Gallery motion");}
        Check(Catalog.Length==8&&Catalog.All(c=>Array.IndexOf(artIds,c.id)>=0));
        for(int ms=0;ms<=3300;ms++){
            float t=ms*.001f;
            var a=new GalleryMotion(t,false,true);
            var b=new GalleryMotion(t,true,false);
            Check(a.angle==-5&&b.angle==4&&Math.Abs(b.stamp-1)<.0001f&&b.opacity==1&&b.clue==1&&b.point==0);
            Check(a.stamp>=.9399f&&a.stamp<=1.5f);
            if(ms<120)Check(a.opacity==0);
            if(ms==470)Check(Math.Abs(a.stamp-.94f)<.001f);
            if(ms>620)Check(a.opacity==1&&Math.Abs(a.stamp-1)<.0001f);
            if(ms<350)Check(a.clue==0);
            if(ms>850)Check(a.clue==1);
            for(int i=0;i<16;i++){
                var p=a.Paper(i);
                Check(b.Paper(i).alpha==0&&p.alpha>=0&&p.alpha<=.8f);
                if(ms<i*45||ms>2500+i*45)Check(p.alpha==0);
                if(ms==1250+i*45)Check(p.alpha==.8f&&p.fall>.5f&&p.fall<1);
            }
        }
        Console.Error.WriteLine("Gallery verdict, clue, point, confetti and motion-off timing passed at 3301 offsets");
    }
}
