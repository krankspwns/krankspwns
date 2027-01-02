using static TablePreferences.CardSound;
using System;
static class DisplayChecks {
    static void Check(bool ok){if(!ok)throw new Exception("Display invariant");}
    static void CheckPaper(){
        var deal=TablePreferences.Paper(true);
        var slide=TablePreferences.Paper(false);
        Check(deal.Length==2880&&slide.Length==2000);
        foreach(var sound in new[]{deal,slide}){
            double energy=0,tail=0;
            for(int i=0;i<sound.Length;i++){
                Check(Math.Abs(sound[i])<=.22);
                energy+=sound[i]*sound[i];
                if(i>=1680)tail+=sound[i]*sound[i];
                if(sound==deal&&i>=1200&&i<1680)Check(sound[i]==0);
            }
            Check(energy>1&&sound[0]==0&&sound[^1]==0);
            if(sound==deal)Check(tail>1);
        }
        PartyTable.View Hand(string game,int count)=>new PartyTable.View{
            game=game,cards=count<0?null:new string[count]};
        var soundOn=new TablePreferences(true,false);
        var bridge=Hand("bridge",13);
        var crown=Hand("crown-clash",7);
        foreach(var hand in new[]{bridge,crown}){
            var setup=Hand(hand.game,-1);
            Check(soundOn.Cards(setup,hand,false)==Deal);
            Check(soundOn.Cards(hand,hand,false)==None);
            Check(soundOn.Cards(setup,hand,true)==None);
            Check(new TablePreferences(false,true).Cards(setup,hand,false)==None);
            Check(soundOn.Cards(hand,setup,false)==None);
        }
        Check(soundOn.Cards(bridge,Hand("bridge",12),false)==Slide);
        bridge.handActions=new[]{-1,-1};
        Check(soundOn.Cards(bridge,Hand("bridge",-1),false)==None);
        bridge.handActions[1]=0;
        Check(soundOn.Cards(bridge,Hand("bridge",-1),false)==Slide);
        Check(soundOn.Cards(bridge,crown,false)==None);
        Check(soundOn.Cards(Hand("last-train",-1),Hand("last-train",7),false)==None);
    }
    static void CheckRotation(){
        var drag=new FittingDrag();
        Check(!drag.Begin(19,200,0,null)&&!drag.Begin(300,129,0,0));
        Check(!drag.Begin(886,200,0,null)&&!drag.Begin(300,545,0,0));
        Check(drag.Begin(20,130,.7f,0)&&!drag.Begin(100,180,0,1));
        Check(drag.Move(886,0,out float angle)&&Math.Abs(angle-(.7-1.6*Math.PI))<.00001);
        Check(drag.Move(886,0,out float repeated)&&angle==repeated);
        Check(drag.Move(-60,0,out angle)&&angle>.7f);
        Check(drag.Move(20,0,out angle)&&angle==.7f);
        Check(!drag.Move(200,1,out _)&&!drag.Active&&!drag.Move(200,0,out _));
        Check(drag.Begin(200,310,0,13)&&!drag.Retain(null,false));
        Check(drag.Begin(200,310,0,13)&&!drag.Retain(13,true));
        Check(drag.Begin(200,310,0,null)&&!drag.Retain(0,false));
        Check(drag.Begin(200,310,0,null)&&drag.Move(633,null,out angle)&&Math.Abs(angle+.8*Math.PI)<.00001);
        drag.Cancel();
        Check(!drag.Active&&!drag.Move(900,null,out _));
        angle=0;
        for(int i=0;i<16;i++)angle=FittingDrag.Turn(angle,1);
        Check(Math.Abs(angle+2*Math.PI)<.00001);
        for(int i=0;i<16;i++)angle=FittingDrag.Turn(angle,-1);
        Check(Math.Abs(angle)<.00001);
    }
    public static void Run(){
        CheckRotation();
        CheckPaper();
        Check(!TableInput.CanPoll("crown-clash",null,true,false));
        Check(!TableInput.CanPoll("crown-clash","",false,true));
        Check(!TableInput.CanPoll("crown-clash",null,false,true));
        Check(TableInput.CanPoll("crown-clash",null,false,false));
        Check(TableInput.CanPoll("bridge",null,false,true));
        Check(TableInput.CanPoll("last-train","patrol",true,false));
        Check(!TableInput.CanPoll("last-train",null,false,true));
        Check(TableInput.CanPoll("last-train",null,false,false));
        Check(TableInput.CanPoll("last-train","patrol",false,true));
        for(int flags=0;flags<16;flags++){
            var options=TablePreferences.Decode(flags);
            Check(options.Encode()==flags&&options.calm==(flags%2==1));
            Check(options.Audible(false)==((flags&2)==0)&&options.effectsOnly==((flags&4)!=0)&&!options.Audible(true));
        }
        Check(TablePreferences.Decode(-1).Encode()==0&&TablePreferences.Decode(16).Encode()==0&&TablePreferences.Decode(8).still&&!TablePreferences.Decode(7).still);
        var samples=TablePreferences.Tap();
        Check(samples.Length==1200&&samples[0]==0&&samples[samples.Length-1]==0);
        double early=0,late=0;
        for(int i=0;i<samples.Length;i++){
            Check(Math.Abs(samples[i])<.36);
            if(i<300)early+=Math.Abs(samples[i]);
            if(i>=900)late+=Math.Abs(samples[i]);
        }
        Check(early>1&&late<early*.02);
        foreach(char suit in "SHDC")foreach(char rank in "23456789TJQKA"){
            string face=rank=='T'?"10":rank.ToString();
            Check(CardArt.Decode(face+suit,false)==(face,suit));
            Check(CardArt.Decode(suit.ToString()+rank,true)==(face,suit));
        }
        Check(CardArt.Decode("JK",false)==("JK",'J'));
        var shapes=new System.Collections.Generic.HashSet<string>();
        foreach(char suit in CardArt.Suits){
            var shape=new System.Text.StringBuilder();
            for(int y=-32;y<=32;y++)for(int x=-32;x<=32;x++){
                bool hit=CardArt.Inside(suit,x/32f,y/32f);
                Check(hit==CardArt.Inside(suit,-x/32f,y/32f));
                if(hit)Check(Math.Abs(x)<32&&Math.Abs(y)<32);
                if(hit)shape.Append(x+65*y).Append(',');
            }
            Check(shape.Length>1000&&shapes.Add(shape.ToString()));
        }
        for(int n=1;n<=14;n++){
            float pitch=Math.Min(105,1150f/n),end=0;
            for(int i=0;i<n;i++){
                float center=CardArt.Center(i,n,pitch);
                Check(center-pitch/2+4>end);
                end=center+pitch/2-4;
                Check(end<1280);
            }
        }
        for(int i=0;i<7;i++){
            float x=CardArt.CrownCenter(i);
            Check(x>=57&&x<=1223);
            if(i>0)Check(x-CardArt.CrownCenter(i-1)==(i==1||i==2||i==4?171:123));
        }
        string Hint(string game,string phase,params string[] buttons)=>
            PracticeGuide.Hint(game,phase,buttons,false,false,false);
        Check(Hint("arcade","Morning roll call","Lock hand")==null);
        Check(Hint("joker-bomb","Joker Bomb practice   /   6 players","Start").Contains("arena"));
        Check(Hint("museum-hide","False alarm! That one was real","End match").Contains("exhibits"));
        Check(Hint("crown-clash","Calls","Skip call").Contains("Predict"));
        Check(Hint("bridge","Auction   /   15 points","Pass").Contains("Bid"));
        Check(Hint("last-train","Morning roll call").Contains("visits"));
        Check(!Hint("joker-bomb","You have the Joker PRIVATE","End match").Contains("PRIVATE"));
        Check(PracticeGuide.Hint("bridge",null,new[]{"AS"},false,true,false).Contains("suit"));
        void Translated(string text){
            Check(new TableLanguage(0).Guide(text)==text);
            for(int i=1;i<=2;i++){
                string value=new TableLanguage(i).Guide(text);
                if(string.IsNullOrEmpty(value)||value==text)throw new Exception("Untranslated "+i+": "+text);
            }
        }
        Translated(Hint("last-train","Morning roll call"));
        const string joker="You have the Joker!   /   Pass it on, but not back to Nova";
        Check(ClubWords.Banner(joker,new TableLanguage(0))==joker);
        Check(ClubWords.Banner(joker,new TableLanguage(1))=="你拿到了小丑！   /   传给别人，不能传回 Nova");
        Check(ClubWords.Banner("You're a thief   /   Find a good spot, guards come in 8",new TableLanguage(2))
            =="你是盜賊   /   找地方隱藏，守衛 8 秒後出發");
        Check(ClubWords.Banner("2:05   /   3 thieves left   /   You help the guards now",new TableLanguage(1))
            =="2:05   /   剩 3 名盗贼   /   现在帮助守卫");
        Check(new TableLanguage(2).Guide("Museum Hide and Seek")=="博物館捉迷藏");
        Check(new TableLanguage(1).Guide("Museum Hide and Seek")=="博物馆捉迷藏");
        var guide=new PracticeGuide();
        Check(!guide.Open);
        var titles=new System.Collections.Generic.HashSet<string>();
        foreach(var id in new[]{"joker-bomb","museum-hide","last-train","bridge","crown-clash"}){
            guide.Show(id);
            var page=guide.Current;
            Check(guide.Open&&titles.Add(page.title)&&page.goal.Length<=100&&page.steps.Length==3);
            Translated(page.title);Translated(page.goal);
            foreach(var step in page.steps){Translated(step.heading);Translated(step.text);}
            foreach(var step in page.steps)
                Check(step.heading.Length<=28&&step.text.Length>0&&step.text.Length<=180);
            Check(guide.Active==null&&guide.Index==-1&&guide.Solved==0);
            guide.Go(3);Check(guide.Index==-1);
            var keys=new System.Collections.Generic.HashSet<int>();
            for(int index=0;index<3;index++){
                guide.Go(index);
                var ex=guide.Active;
                Check(ex.prompt.Length<=140&&ex.reason.Length<=150&&keys.Add(ex.correct));
                Check(ex.choices.Length==3&&ex.correct>=0&&ex.correct<3);
                foreach(var choice in ex.choices)Check(choice.Length<=35);
                guide.Choose(-1);guide.Choose(3);Check(guide.Answer==-1);
                int wrong=(ex.correct+1)%3;
                guide.Choose(wrong);
                Check(guide.Solved==index&&guide.Answer==wrong);
                Translated(ex.prompt);Translated(ex.reason);
                foreach(var choice in ex.choices)Translated(choice);
                for(int code=1;code<=2;code++){
                    var lang=new TableLanguage(code);
                    var choices=new System.Collections.Generic.HashSet<string>();
                    foreach(var choice in ex.choices)Check(choices.Add(lang.Guide(choice)));
                    Check(guide.Answer==wrong&&guide.Index==index&&guide.Active==ex);
                }
                guide.Go(-1);guide.Go(index);
                Check(guide.Answer==wrong);
                guide.Choose(ex.correct);guide.Choose(wrong);
                Check(guide.Solved==index+1&&guide.Answer==ex.correct);
            }
            guide.Show(id);guide.Go(0);
            Check(guide.Answer==-1&&guide.Solved==0);
            guide.Close();
            guide.Go(0);guide.Choose(0);
            Check(guide.Active==null&&guide.Solved==0);
            Check(!guide.Open);
        }
        foreach(string id in new string[]{null,"arcade","unknown"}){
            guide.Show("bridge");guide.Show(id);Check(!guide.Open);
        }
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
            float feet=(h/2f+(d.cameraY-TableDisplay.FittingY)*pixels-d.y)/d.scale;
            float top=feet-1.6f*TableDisplay.FittingScale*pixels/d.scale;
            float center=(w/2f+(TableDisplay.FittingX-d.cameraX)*pixels-d.x)/d.scale;
            Check(top>130&&feet<550&&Math.Abs(center-455)<1);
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
