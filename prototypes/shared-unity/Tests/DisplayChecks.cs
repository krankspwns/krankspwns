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
        PartyTable.View Hand(string game,int count,int draw=0)=>new PartyTable.View{
            game=game,cards=count<0?null:new string[count],drawNumber=draw};
        var soundOn=new TablePreferences(true,false);
        var bridge=Hand("bridge",13);
        var joker=Hand("last-laugh",5);
        var crown=Hand("crown-clash",7);
        foreach(var hand in new[]{bridge,joker,crown}){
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
        Check(soundOn.Cards(joker,Hand("last-laugh",5,1),false)==Slide);
        Check(soundOn.Cards(joker,Hand("last-laugh",-1,1),false)==Slide);
        Check(soundOn.Cards(joker,Hand("last-laugh",5,1),true)==None);
        Check(soundOn.Cards(joker,crown,false)==None);
        Check(soundOn.Cards(Hand("gallery",-1),Hand("gallery",7),false)==None);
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
        Check(!TableInput.CanPoll("last-laugh",null,true,false));
        Check(!TableInput.CanPoll("last-laugh","",false,true));
        Check(TableInput.CanPoll("last-laugh",null,false,false));
        Check(!TableInput.CanPoll("crown-clash",null,true,false));
        Check(!TableInput.CanPoll("crown-clash",null,false,true));
        Check(TableInput.CanPoll("crown-clash",null,false,false));
        Check(TableInput.CanPoll("bridge",null,false,true));
        Check(TableInput.CanPoll("last-train","patrol",true,false));
        Check(!TableInput.CanPoll("last-train",null,false,true));
        Check(TableInput.CanPoll("last-train",null,false,false));
        Check(TableInput.CanPoll("last-train","patrol",false,true));
        for(int flags=0;flags<4;flags++){
            var options=TablePreferences.Decode(flags);
            Check(options.Encode()==flags&&options.calm==(flags%2==1));
            Check(options.Audible(false)==(flags<2)&&!options.Audible(true));
        }
        Check(TablePreferences.Decode(-1).Encode()==0&&TablePreferences.Decode(8).Encode()==0&&TablePreferences.Decode(4).still&&!TablePreferences.Decode(3).still);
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
        Check(Hint("grand-con","Meeting 3","Skip").Contains("vote"));
        Check(Hint("gallery","Lot 3","Confirm REAL").Contains("Confirm"));
        Check(Hint("crown-clash","Calls","Skip call").Contains("Predict"));
        Check(Hint("bridge","Auction   /   15 points","Pass").Contains("Bid"));
        Check(Hint("last-train","Morning roll call").Contains("visits"));
        Check(Hint("last-laugh","Turn 7 PRIVATE","Card 1").Contains("Pick"));
        Check(!Hint("last-laugh","Turn 7 PRIVATE","Card 1").Contains("PRIVATE"));
        Check(PracticeGuide.Hint("gallery",null,null,false,false,true).Contains("claim"));
        Check(PracticeGuide.Hint("bridge",null,new[]{"AS"},false,true,false).Contains("suit"));
        Check(PracticeGuide.Hint("grand-con",null,null,true,false,false).Contains("destination"));
        void Translated(string text){
            Check(new TableLanguage(0).Guide(text)==text);
            for(int i=1;i<=2;i++){
                string value=new TableLanguage(i).Guide(text);
                Check(!string.IsNullOrEmpty(value)&&value!=text);
            }
        }
        Translated(Hint("last-train","Morning roll call"));
        Translated(Hint("gallery","Lot 3","Confirm FAKE"));
        Check(new TableLanguage(2).Guide("Grand Con Gallery")=="驚天騙局 · 畫廊");
        Check(new TableLanguage(1).Guide("Grand Con Gallery")=="惊天骗局 · 画廊");
        var guide=new PracticeGuide();
        Check(!guide.Open);
        var titles=new System.Collections.Generic.HashSet<string>();
        foreach(var id in new[]{"grand-con","gallery","last-train","last-laugh","bridge","crown-clash"}){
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
            guide.Show("gallery");guide.Show(id);Check(!guide.Open);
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
