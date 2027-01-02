#if UNITY_5_3_OR_NEWER
using System;
using UnityEngine;

public sealed partial class PartyTable {
    string crownMark;
    GuestStrike playingGuest;
    Texture2D crownDamage,crownGlow;
    static readonly Color crownFelt=new Color(.08f,.18f,.25f),crownLoss=new Color(.46f,.11f,.16f);
    partial void SampleCrownTime(ref float age);
    readonly int[] strikeTarget=new int[1];
    partial void PrepareShowdown(ref int[] targets,ref float elapsed,ref bool customStrike){
        CheckCrownCapture();
        var show=state.activity as CrownShowdown;
        var before=playingGuest;
        StrikeSpots.layout??=SpotsOnFelt;
        playingGuest=null;
        BindPractice();
        bool onTable=state.activity is RevealPacket||Time.frameCount-tableFrame<=2;
        var guestStrike=GuestShow;
        if(onTable&&TableRow() is RevealPacket shown){
            bool followed=FollowRow(shown);
            if(guestStrike!=null&&privacy.Hidden)guestStrike.skipped=true;
            if(followed&&guestStrike.Playing(Time.unscaledTime,false)){
                // Motion off: no turning or strike, just the verdict.
                if(reduce&&ShowTime<rowShow.fought)guestStrike.shift+=rowShow.fought-ShowTime;
                playingGuest=guestStrike;
                show=guestStrike.show;
                // The strike starts when the fused winners are ready, not when the cards finish turning.
                elapsed=ShowTime-rowShow.fuse+show.cascade;
                HearShow();
            }else if(before!=null&&before==guestStrike&&!guestStrike.skipped){
                nextCard=Time.unscaledTime;nextRow=shown.row;
            }
            if(playingGuest==null)show=null;
            targets=state.hits=playingGuest?.hits;
            state.champions=playingGuest?.leaders;
        }
        if(playingGuest!=null||show?.style!="swords")stage.ClearVolley();
        if(playingGuest!=null||show?.style!="fist")stage.ClearHammer();
        if(playingGuest!=null||show?.style!="ice")stage.ClearIce();
        if(playingGuest!=null||show?.style!="cannon")stage.ClearCannons();
        if(playingGuest!=null||show?.style!="ufo")stage.ClearSaucer();
        if(playingGuest!=null||show?.style!="comet")stage.ClearComets();
        if(show==null)return;
        SampleCrownTime(ref elapsed);
        targets=show.targets;
        elapsed-=show.cascade;
        customStrike=true;
        bool hidden=reduce||privacy.Hidden;
        float sinceHit;
        if(show.thunder!=null||show.eagle!=null){
            int index;
            sinceHit=show.thunder!=null?show.thunder.Recoil(elapsed,out index):show.eagle.Recoil(elapsed,out index);
            if(hidden||index<0){targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[index];
        }else if(show.style=="katana"||show.kitsune!=null||show.wolf!=null||show.tarot!=null||show.kraken!=null||show.dragon!=null){
            sinceHit=-1;
            for(int i=0;i<targets.Length;i++){
                float delta=elapsed-(show.Contact(targets[i])-show.cascade);
                if(hidden||delta<0||delta>=.42f)continue;
                strikeTarget[0]=targets[i];sinceHit=delta;
            }
            if(sinceHit<0){targets=null;elapsed=-1;return;}
        }else if(show.style=="blackhole"){
            int i=(int)(elapsed/CrownBlackHole.Interval);
            sinceHit=elapsed-i*CrownBlackHole.Interval-CrownBlackHole.Impact;
            if(hidden||i<0||i>=targets.Length||sinceHit<0||sinceHit>=.42f){targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[i];
        }else if(show.style=="shark"||show.style=="ninja"){
            float first=show.style=="ninja"?CrownNinja.Impact(show.tier):CrownShark.First;
            float spacing=show.style=="ninja"?CrownNinja.Interval:CrownShark.Interval;
            sinceHit=-1;
            for(int i=0;i<targets.Length;i++){
                float delta=elapsed-i*spacing-first;
                if(hidden||delta<0||delta>=.42f)continue;
                strikeTarget[0]=targets[i];sinceHit=delta;
            }
            if(sinceHit<0){targets=null;elapsed=-1;return;}
        }else if(show.style=="meteors"){
            sinceHit=-1;
            for(int i=0;i<targets.Length;i++){
                var shower=new CrownMeteors(elapsed,show.tier,i,targets.Length,hidden);
                if(!shower.Visible||shower.sinceHit<0||shower.sinceHit>=.42f)continue;
                strikeTarget[0]=targets[i];
                sinceHit=shower.sinceHit;
            }
            if(sinceHit<0){targets=null;elapsed=-1;return;}
        }else if(show.style=="comet"){
            // The 420 ms recoil fits inside the 450 ms stagger.
            sinceHit=-1;
            for(int i=0;i<3;i++){
                var c=new CrownComet(elapsed,show.tier,i,targets.Length,hidden);
                if(!c.Visible){stage.HideComet(i);continue;}
                if(playingGuest==null)stage.DrawComet(i,c,StrikeSeat(targets[i]),StrikeSize);
                if(c.sinceHit>=0&&c.sinceHit<.42f){
                    strikeTarget[0]=targets[i];
                    sinceHit=c.sinceHit;
                }
            }
            if(sinceHit<0){targets=null;elapsed=-1;return;}
        }else if(show.style=="ufo"){
            var saucer=new CrownSaucer(elapsed,show.tier,targets.Length,hidden);
            if(!saucer.Visible){stage.ClearSaucer();targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[saucer.index];
            if(playingGuest==null)stage.DrawSaucer(saucer,StrikeSeat(strikeTarget[0]),StrikeSize);
            sinceHit=saucer.sinceHit;
        }else if(show.style=="cannon"){
            var shot=new CrownCannon(elapsed,show.tier,targets.Length,hidden);
            if(!shot.Visible){stage.ClearCannons();targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[shot.index];
            if(playingGuest==null)stage.DrawCannons(shot,StrikeSeat(strikeTarget[0]),StrikeSize);
            sinceHit=shot.sinceHit;
        }else if(show.style=="ice"){
            var ice=new CrownIce(elapsed,show.tier,targets.Length,hidden);
            if(!ice.Visible){stage.ClearIce();targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[ice.index];
            int source=ice.index==0?state.champions[0]:targets[ice.index-1];
            if(playingGuest==null)stage.DrawIce(ice,StrikeSeat(source),StrikeSeat(strikeTarget[0]),StrikeSize);
            sinceHit=ice.sinceHit;
        }else if(show.style=="fist"){
            var hammer=new CrownHammer(elapsed,show.tier,targets.Length,hidden);
            if(!hammer.Visible){stage.ClearHammer();targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[hammer.index];
            if(playingGuest==null)stage.DrawHammer(hammer,StrikeSeat(strikeTarget[0]),StrikeSize);
            sinceHit=hammer.SinceHit;
        }else if(show.style=="swords"){
            var volley=new CrownVolley(elapsed,show.tier,targets.Length,hidden);
            if(!volley.Visible){stage.ClearVolley();targets=null;elapsed=-1;return;}
            strikeTarget[0]=targets[volley.index];
            if(playingGuest==null)stage.DrawVolley(volley,StrikeSeat(strikeTarget[0]),StrikeSize,show.tier);
            sinceHit=volley.age-CrownVolley.Impact;
        }else{customStrike=false;return;}
        targets=strikeTarget;
        // The standard seat pose starts recoiling at 45% of an 840 ms strike.
        elapsed=sinceHit+.45f*.84f;
    }
    // Every flat effect, at `age` seconds after the cards finished turning.
    void DrawEffects(CrownShowdown show,float age,int columnsPerRow,float pitch,int champion,float duelTime){
        meteorSample=default;
        ninjaSample=default;
        holeSample=default;
        bladeSample=default;
        eagleSample=default;
        dragonSample=default;
        clashSample=default;
        if(show.clash!=null&&duelTime>=0)DrawClash(show.clash,duelTime);
        if(show.dragon!=null&&!reduce&&!privacy.Hidden)DrawDragons(show.dragon,age);
        if(show.eagle!=null&&!reduce&&!privacy.Hidden)DrawEagles(show.eagle,age);
        thunderSample=default;
        if(show.thunder!=null&&!reduce&&!privacy.Hidden)DrawThunder(show.thunder,age);
        krakenSample=default;
        if(show.kraken!=null&&!reduce&&!privacy.Hidden)DrawKraken(show.kraken,age);
        tarotSample=default;
        if(show.tarot!=null&&!reduce&&!privacy.Hidden)DrawTarot(show.tarot,age);
        wolfSample=default;
        if(show.wolf!=null&&!reduce&&!privacy.Hidden)DrawWolves(show.wolf,age);
        foxSample=default;
        if(show.kitsune!=null&&!reduce&&!privacy.Hidden)DrawKitsune(show.kitsune,age);
        if(show.style=="katana"&&!reduce&&!privacy.Hidden&&show.targets.Length>0)
            DrawKatana(show,age,columnsPerRow,pitch,champion);
        if(show.style=="blackhole"&&!reduce&&!privacy.Hidden)
            DrawBlackHoles(show,age,columnsPerRow,pitch);
        if(show.style=="ninja"&&!reduce&&!privacy.Hidden&&show.targets.Length>0)
            DrawNinjas(show,age,columnsPerRow,pitch,champion);
        if(show.style=="shark"&&!reduce&&!privacy.Hidden)
            DrawSharks(show,age,columnsPerRow,pitch);
        if(show.style=="meteors"&&!reduce&&!privacy.Hidden)
            DrawMeteors(show,age,columnsPerRow,pitch);
    }
    partial void DrawCrownPanel(ref bool handled){
        if(DrawCallSheet()){handled=true;return;}
        if(privateOpen)return;
        if(state.activity is RevealPacket board&&playingGuest==null){DrawRoomReveal(board);handled=true;return;}
        roomDetails=false;
        if(state.activity is CrownArrange arranging){handled=true;DrawArrangement(arranging);return;}
        if(state.activity is CrownCalls calls){
            handled=true;
            DrawCallGrid(calls);
            return;
        }
        var show=playingGuest?.show??state.activity as CrownShowdown;
        if(show==null)return;
        handled=true;
        if(show.sheet!=null&&!waiting&&Button(new Rect(1000,76,235,49),CallsButton)){OpenCalls(show.sheet);return;}
        if(playingGuest==null&&Button(new Rect(1000,16,235,49),CallText("Row details","本行详情","本行詳情"))&&!waiting){privateScroll=Vector2.zero;privateOpen=true;return;}
        if(crownMark!=show.mark){
            crownMark=show.mark;
            bool layers=crownMark!=null&&crownMark!="bitten";
            crownDamage=layers?Resources.Load<Texture2D>("Crown/"+crownMark+"-ov"):null;
            crownGlow=layers?Resources.Load<Texture2D>("Crown/"+crownMark+"-gl"):null;
        }
        float age=playingGuest==null?Time.time-changed:Time.unscaledTime-playingGuest.start;
        SampleCrownTime(ref age);
        age=CrownShowdown.BoardAge(age,reduce);
        float duelTime=age-show.cascade-CrownClash.Lead;
        bool duel=show.clash!=null&&!reduce&&!privacy.Hidden&&(playingGuest!=null||skippedClash!=changed)&&duelTime<CrownClash.End;
        if(Event.current.type==EventType.Repaint){sharkSample=default;splitHands=0;}
        int columnsPerRow=Math.Min(4,show.cards.Length);
        float pitch=1188f/columnsPerRow;
        for(int i=0;i<show.cards.Length;i++){
            float x=48+i%columnsPerRow*pitch,y=368+i/columnsPerRow*112;
            if(show.cards[i].Length==0){
                Label(new Rect(x,y,pitch-9,104),state.names[i]+CallText("   /   Spectator","   /   旁观","   /   旁觀"),17,Color.white);
                continue;
            }
            float flip=Mathf.Clamp01((age-show.Delay(i))/.16f);
            bool lost=Array.IndexOf(state.hits,i)>=0;
            float contact=show.Contact(i);
            bool hit=lost&&age>=contact;
            float frost=lost&&!hit&&show.style=="ice"&&Array.IndexOf(show.targets,i)>=0?
                Mathf.Clamp01((age-contact+CrownIce.Growth+CrownIce.Hold)/CrownIce.Growth):0;
            var lift=show.style=="ufo"&&!reduce&&Array.IndexOf(show.targets,i)>=0?
                CrownSaucer.Lift(contact-age):(height:0f,tilt:0f);
            bool lead=Array.IndexOf(state.champions,i)>=0;
            Color bg=hit?crownLoss:crownFelt;
            var tile=new Rect(x,y,pitch-9,104);
            var matrix=GUI.matrix;
            int well=show.style=="blackhole"&&!reduce&&!privacy.Hidden?Array.IndexOf(show.targets,i):-1;
            float shade=0;
            if(well>=0){
                var pull=new CrownBlackHole(age-show.cascade,show.tier,well);
                if(pull.Charging){
                    var pose=pull.Tile();
                    GUIUtility.RotateAroundPivot(pose.angle,tile.center);
                    GUIUtility.ScaleAroundPivot(Vector2.one*pose.scale,tile.center);
                    shade=1-pose.opacity;
                }
            }
            if(duel)HighlightClash(tile,show.clash.Highlight(i,duelTime));
            Box(tile,bg);
            string[] hand=show.cards[i];
            int shark=show.style=="shark"?Array.IndexOf(show.targets,i):-1;
            int side=CrownShark.Direction(i,columnsPerRow);
            int blade=show.style=="katana"&&!reduce&&!privacy.Hidden?Array.IndexOf(show.targets,i):-1;
            int axis=tile.center.x>=640?1:-1;
            float split=blade<0?0:new CrownKatana(age-show.cascade,show.tier,blade,axis).Split;
            if(split>0&&Event.current.type==EventType.Repaint)
                DrawSplitHand(hand,x+8,y+8,axis,split);
            for(int j=0;j<hand.Length&&split==0;j++){
                float width=42*Mathf.Abs(Mathf.Cos(flip*Mathf.PI));
                var rect=new Rect(x+29+44*j-width/2,y+8,width,61);
                if(flip<.5f){Box(rect,Gold);continue;}
                if(width<18)continue;
                if(lift.height>0){
                    rect.y-=lift.height*11;
                    var prior=GUI.matrix;
                    GUIUtility.RotateAroundPivot(lift.tilt,rect.center);
                    Box(new Rect(rect.x-3,rect.y-3,rect.width+6,rect.height+6),new Color(.49f,.95f,1,.7f*lift.height));
                    DrawFace(rect,hand[j],Gold,Color.white);
                    GUI.matrix=prior;
                }else DrawFace(rect,hand[j],Gold,Color.white);
                if(frost>0){
                    Box(rect,new Color(.32f,.8f,1,.55f*frost));
                    if(crownGlow){
                        GUI.color=new Color(1,1,1,frost);
                        GUI.DrawTexture(rect,crownGlow);GUI.color=Color.white;
                    }
                }
                bool bitten=shark>=0&&age>=show.cascade+shark*CrownShark.Interval+CrownShark.Bite(j,hand.Length,side);
                if(!hit&&!bitten)continue;
                if(crownMark=="bitten"){
                    sharkSample.cuts++;
                    for(int k=0;k<5;k++){
                        float bite=4+Mathf.Sin(k*Mathf.PI/4)*9;
                        Box(new Rect(side>0?rect.x:rect.xMax-bite,rect.y+21+k*7,bite+1,6),bg);
                    }
                }else{
                    if(crownDamage)GUI.DrawTexture(rect,crownDamage);
                    if(crownGlow){
                        GUI.color=new Color(1,1,1,reduce?.55f:.55f+.45f*Mathf.Cos(8*(age-contact)));
                        GUI.DrawTexture(rect,crownGlow);GUI.color=Color.white;
                    }
                }
            }
            if(flip<.5f){GUI.matrix=matrix;continue;}
            float left=x+145,w=pitch-162;
            Label(new Rect(left,y+4,w,29),state.names[i],18,Color.white);
            Label(new Rect(left,y+33,w,31),hit?CallText("LOST   +","落败   +","落敗   +")+show.penalty:
                lead?CallText("LEAD","领先","領先"):show.tier==0&&!duel?CallText("DRAW","平局","平局"):"",17,Gold);
            Label(new Rect(left,y+65,w,32),CallText("Call   ","预测   ","預測   ")+
                (show.skippedCalls[i]?CallText("Skip","跳过","跳過"):show.predictions[i]),15,Color.white);
            Label(new Rect(x+4,y+72,138,29),show.labels[i],14,Color.white);
            if(shade>0)Box(tile,new Color(.02f,0,.06f,shade));
            GUI.matrix=matrix;
        }
        if(Event.current.type==EventType.Repaint){
            DrawEffects(show,age-show.cascade,columnsPerRow,pitch,state.champions?.Length>0?state.champions[0]:0,duel?duelTime:-1);
        }
        string attack=CrownShowdown.AttackName(show.style,show.tier,language.index);
        if(playingGuest!=null){
            Label(new Rect(53,714,682,59),show.tier==0?CallText("Draw","平局","平局"):
                attack+"    /    +"+show.penalty,23,Gold);
            if(Button(new Rect(756,714,462,59),CallText("Back to table","返回牌桌","返回牌桌"),true))
                playingGuest.skipped=true;
            return;
        }
        if(duel){
            Label(new Rect(53,714,682,59),CallText("CLASH","对决","對決"),23,Gold);
            if(Button(new Rect(756,714,462,59),CallText("Skip clash","跳过对决","跳過對決"),true))skippedClash=changed;
            return;
        }
        Label(new Rect(53,714,682,59),show.tier==0?CallText("Draw   /   No penalty","平局   /   不罚分","平局   /   不罰分"):
            attack+CallText("    /    Tier ","    /    等级 ","    /    等級 ")+show.tier,23,Gold);
        string next=state.options[0]=="Standings"?CallText("Standings","排行榜","排行榜"):
            CallText("Reveal next row","揭晓下一行","揭曉下一行");
        if(Button(new Rect(756,714,462,59),next,true)&&!waiting)Send(0);
    }
}
#endif
