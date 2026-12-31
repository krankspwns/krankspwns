using System;

public sealed partial class GalleryMatch {
    static void DossierChecks(){
        long now=10000;
        var m=new GalleryMatch("cat",new GalleryRolls(731),()=>now);
        var v=m.Step(-1);
        v=m.Step(Array.IndexOf(v.options,m.PaceLabel));
        v=m.Step(Array.IndexOf(v.options,"12 players"));
        now=m.deadline;
        v=m.Step(-2);
        var check=((GalleryExhibit)v.activity).card;
        if(!v.refreshPrivate||!check.Select(11))throw new Exception("Private selection");
        now+=3000;
        v=m.Step(-2);
        if(((GalleryExhibit)v.activity).card!=check||check.selected!=11||m.audit!=null||!check.Confirm())
            throw new Exception("Selection lost on poll");
        now=m.deadline;
        v=m.Step(-2);
        if(m.phase!="voting"||m.audit!=null||((GalleryExhibit)v.activity).card!=null)
            throw new Exception("Expired check spent");
    }
}
