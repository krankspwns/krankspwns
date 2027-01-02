using System;
using System.Collections.Generic;
using System.Linq;

public sealed partial class PartyTable {
    // Museum Hide and Seek opens from the Grand Con briefing and returns to it.
    static void CheckMuseumHide(){
        var table=new PartyTable();
        table.OpenOffline(portrait:"panda");
        var home=table.pending;
        View Act(int i){Expect(table.Dispatch(table.pending,i),"Unexpected fallback");return table.pending;}
        View Press(string label){
            int i=Array.IndexOf(table.pending.options,label);
            Expect(i>=0,"Missing "+label+" in "+string.Join(" | ",table.pending.options));
            return Act(i);
        }
        var briefing=Act(Array.IndexOf(home.routes,"grand-con"));
        string secret=briefing.secret;
        var hunt=Press("Museum Hide and Seek (new)");
        Expect(hunt.game=="museum-hide"&&hunt.actors[0]=="panda"&&hunt.names.Length==6&&hunt.secret==null,"Museum Hide and Seek setup");
        Expect(PracticeGuide.Find("museum-hide")!=null,"Museum Hide and Seek guide");
        var hints=new HashSet<string>();
        void Hint(){
            var v=table.pending;string tip=PracticeGuide.Hint("museum-hide",v.phase,v.options,false,false,false);
            Expect(tip!=null&&tip.Length<=52,"Missing hint for "+v.phase);hints.Add(tip);
            foreach(int code in new[]{1,2})Expect(new TableLanguage(code).Guide(tip)!=tip,"Untranslated hint "+tip);
        }
        Hint();
        Press("Museum: Test rooms");
        Expect(table.pending.phase.EndsWith("Museum at night",StringComparison.Ordinal),"Full museum");
        for(int i=0;i<3;i++)Press("Two more players");
        Expect(table.pending.names.Length==12&&!table.pending.options.Contains("Two more players"),"Twelve at most");
        var live=Press("Start");
        var scene=live.activity as HuntScene;
        Expect(scene!=null&&scene.match.museum.id=="museum"&&scene.match.players.Length==12&&scene.Me.thief&&live.leavePlusOne>0&&live.poll,"Museum opened");
        Hint();
        foreach(string sample in new[]{"hunt-museum","hunt-torch","hunt-alarm"}){Expect(HuntStage.Apply(scene,sample),"Stage "+sample);Act(-2);Hint();}
        int end=-1;
        Expect(table.leave.Begin(table.pending,table.pending.leavePlusOne-1)&&table.leave.Confirm(table.pending,out end),"End match asks first");
        Act(end);
        Expect(table.pending.game=="museum-hide"&&table.pending.activity==null,"Back to setup");
        Press("Start as: Thief");Press("Start");Hint();
        Expect(((HuntScene)table.pending.activity).Blind,"Guards start with their eyes shut");
        Act(table.pending.leavePlusOne-1);
        var back=Press("The Grand Con");
        Expect(back.game=="grand-con"&&back.activity is MuseumBriefing&&back.secret==secret&&back.options.SequenceEqual(briefing.options),"Briefing unchanged after the new game");
        Expect(table.Dispatch(back,-3)&&table.pending==home,"Games menu");
        CheckTags();
        Console.WriteLine("Museum Hide and Seek opens from The Grand Con with its guide, "+hints.Count+" translated hints, both museums and up to twelve players, and returns to an unchanged briefing");
    }
    // Name tags never cover each other or a panel, however players bunch up.
    static void CheckTags(){
        var rng=new Random(12);int shown=0,total=0;
        var panels=new List<(float x,float y,float w,float h)>{(12,78,250,92),(1020,78,248,178)};
        for(int run=0;run<3000;run++){
            var tags=new List<HuntTags.Tag>();int n=rng.Next(1,12);float cx=rng.Next(100,1180),cy=rng.Next(100,700);
            for(int i=0;i<n;i++)tags.Add(new HuntTags.Tag{seat=i,x=cx+rng.Next(-120,120),y=cy+rng.Next(-40,40),depth=rng.Next(1,20),width=rng.Next(54,150)});
            HuntTags.Place(tags,panels);
            var on=tags.Where(t=>t.shown).ToList();total+=n;shown+=on.Count;
            bool Over(float ax,float ay,float aw,float ah,float bx,float by,float bw,float bh)=>ax<bx+bw-.01f&&ax+aw>bx+.01f&&ay<by+bh-.01f&&ay+ah>by+.01f;
            for(int i=0;i<on.Count;i++){
                var a=on[i];
                for(int j=i+1;j<on.Count;j++){var b=on[j];Expect(!Over(a.x-a.width/2,a.y-13,a.width,26,b.x-b.width/2,b.y-13,b.width,26),"Overlapping name tags");}
                foreach(var p in panels)Expect(!Over(a.x-a.width/2,a.y-13,a.width,26,p.x,p.y,p.w,p.h),"Name tag over a panel");
            }
        }
        Expect(shown>total/2,"Too many names dropped");
    }
}
