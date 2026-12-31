using System;
static class DisplayChecks {
    static void Check(bool ok){if(!ok)throw new Exception("Display invariant");}
    public static void Run(){
        var p=new TablePrivacy();
        Check(!p.Hidden);
        p.Focus(false);p.Reveal();Check(p.Hidden);
        p.Pause(true);p.Focus(true);p.Reveal();Check(p.Hidden);
        p.Pause(false);Check(p.Hidden);
        p.Reveal();Check(!p.Hidden);
        p.Pause(true);p.Focus(false);p.Pause(false);p.Reveal();Check(p.Hidden);
        p.Focus(true);Check(p.Hidden);p.Reveal();Check(!p.Hidden);
        p.Cover();Check(p.Hidden&&p.CanReveal);
        var rng=new Random(28);
        for(int i=0;i<1000;i++){
            int w=rng.Next(320,3500),h=rng.Next(320,3500);
            int l=rng.Next(100),b=rng.Next(100),r=rng.Next(100),t=rng.Next(100);
            var d=new TableDisplay(w,h,l,b,w-l-r,h-b-t);
            Check(d.x>=l-.001&&d.y>=t-.001&&d.x+1280*d.scale<=w-r+.001&&d.y+800*d.scale<=h-b+.001);
            float pixels=h/(2*d.halfHeight);
            for(int seat=-5;seat<=5;seat++){
                float x=seat*1.95f;
                Check(Math.Abs(w/2f+(x-d.cameraX)*pixels-(d.x+(640+x*800/7.1f)*d.scale))<.003);
            }
            Check(Math.Abs(h/2f+(.9f+d.cameraY)*pixels-(d.y+400*d.scale))<.003);
        }
        var fallback=new TableDisplay(1280,800,0,0,0,0);
        Check(fallback.scale==1&&fallback.x==0&&fallback.y==0);
        Console.WriteLine("Privacy transitions and 1000 inset viewport checks passed");
    }
}
