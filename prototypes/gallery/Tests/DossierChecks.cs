using System;

public sealed partial class GalleryMatch {
    static void DossierChecks(){
        var scratch=new GalleryQuestion();
        scratch.Write(new string('a',179)+"🚂x");
        if(scratch.Length!=180||!scratch.Text.EndsWith("🚂"))throw new Exception("Question boundary");
        scratch.Write("Hello\ud800");
        if(scratch.Text!="Hello")throw new Exception("Split question");
        if(GalleryMotion.Unseal(0,false)!=0||GalleryMotion.Unseal(.32f,false)!=1||
            GalleryMotion.Unseal(.16f,false)<=.5f||GalleryMotion.Unseal(0,true)!=1)throw new Exception("Private card motion");
        long now=10000;
        var m=new GalleryMatch("cat",new GalleryRolls(731),()=>now);
        var v=m.Step(-1);
        v=m.Step(Array.IndexOf(v.options,m.PaceLabel));
        v=m.Step(Array.IndexOf(v.options,"12 players"));
        void Clock(string time,bool urgent){
            var art=(GalleryExhibit)v.activity;
            if(art.Countdown!=time||art.Urgent!=urgent)throw new Exception("Dossier clock "+time);
        }
        Clock("0:30",false);
        now=m.deadline-10001;v=m.Step(-2);Clock("0:11",false);
        now++;v=m.Step(-2);Clock("0:10",true);
        now=m.deadline-1;v=m.Step(-2);Clock("0:01",true);
        now=m.deadline;
        v=m.Step(-2);Clock("2:00",false);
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
        Clock("0:30",false);
        now=m.deadline;v=m.Step(-2);Clock("",false);
        if(m.phase!="reveal"||!m.missed||m.audit!=null)throw new Exception("Late dossier action");
    }
}
