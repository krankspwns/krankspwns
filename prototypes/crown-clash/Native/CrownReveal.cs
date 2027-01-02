using System;
using System.Collections.Generic;
#if UNITY_5_3_OR_NEWER
using System.Linq;
using UnityEngine;
#endif

// Where a strike lands. Null on the older practice board, where every effect
// works out its own tile; set while a row is fought over on the card table.
static class StrikeSpots {
    public static (float x,float y)[] spots;
    // Display seats and row in, effect coordinates per display seat out.
    public static Func<int[],int,(float x,float y)[]> layout;
    public static float X(int seat,float x)=>spots!=null&&seat<spots.Length?spots[seat].x:x;
    public static float Y(int seat,float y)=>spots!=null&&seat<spots.Length?spots[seat].y:y;
    // The felt shows 844 by 390. These turn a place on it into attack units, so the web's own limits
    // keep every creature in view. Without the felt the older, taller board's limits stay.
    public const float Loose=.95f;
    public static float Across(float web,float board)=>spots==null?board:640+(web-422)/Loose;
    public static float Down(float web,float board)=>spots==null?board:323+(web-195)/Loose;
}

#if UNITY_5_3_OR_NEWER
// The web table's reveal: cards turn over one at a time with the best first, the
// strongest hand strikes, the verdict shows, then the next row is announced.
public sealed partial class PartyTable {
    sealed class RowShow {
        public GuestStrike strike;
        public CrownArena.Plan plan;
        public System.Collections.Generic.List<(int v,double a,double b)> pot;
        public System.Collections.Generic.List<CrownArena.Spot> spots;
        public System.Collections.Generic.Dictionary<int,System.Collections.Generic.List<(double a,double b)>> danger=new();
        public System.Collections.Generic.List<(double t,string name)> sounds;
        public System.Collections.Generic.Dictionary<string,object> result;
        public int row,heard;
        public int prepareFrame=-1;
        public float turned,fuse,fought,done;   // seconds: cards all up, strike over, verdict gone
        public bool Lost(int j)=>plan.res.Lost(j);
    }
    RowShow rowShow;
    float nextCard=-10;
    int nextRow;
    const float Verdict=3.2f,NextCard=1.9f,Loose=StrikeSpots.Loose,Charging=.76f,Merging=Charging+1.34f;
    // The web's clock: the winning hands charge, joined hands merge and are named, then the attack sets off.
    static float Fusing(int tier)=>Merging+(tier==3?.56f:.48f)+.1f;
    Texture scenePicture;
    RenderTexture sceneBuffer;
    Texture2D tornMark,tornGlow;
    // The painting in the tones it was made in (see CrownSurface).
    Texture ScenePaint(Texture2D art){
        if(!art||GuiTone.Plain||QualitySettings.activeColorSpace!=ColorSpace.Linear)return art;
        if(!surfaceInk)surfaceInk=new Material(Resources.Load<Shader>("CrownSurface"));
        if(sceneBuffer&&(sceneBuffer.width!=art.width||sceneBuffer.height!=art.height)){sceneBuffer.Release();Destroy(sceneBuffer);sceneBuffer=null;}
        if(!sceneBuffer)sceneBuffer=new RenderTexture(art.width,art.height,0,SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
        var old=RenderTexture.active;
        try{Graphics.Blit(art,sceneBuffer,surfaceInk);}finally{RenderTexture.active=old;}
        return sceneBuffer;
    }
    string sceneKey,tornKey;

    // ---- seats ----
    float ownStand=316;
    // You stand at the end of your name bar; it is shorter once your single card is open.
    static float OwnFigure(int row,bool open=true){
        int n=CrownArena.Rows[row];float w=CrownArena.HandWidth(row,838,384,true,true);
        return 421.5f-((n-1)*.5f*(w+(n==2?3:4))+w*.5f)-(open&&n==1?46:n==3?55:80);
    }
    struct FeltSeat {public float x,y,panel,tall,card,cy,turn;public Vector2 center;public bool tight;}
    static FeltSeat SeatOnFelt(int k,int others,int row){
        int n=CrownArena.Rows[row];
        bool tight=others>6;
        float panel=Mathf.Min(182,((tight?810f:730f)-(others-1)*4)/Mathf.Max(1,others));
        bool lap=tight&&n>1;
        float card=Mathf.Floor(Mathf.Min(new float[]{46,46,38,32}[row],lap?(panel-10)/(1+.54f*(n-1)):(panel-(tight?16:26))/(1+.86f*(n-1))));
        float u=others>1?(k-(others-1)*.5f)/((others-1)*.5f):0;
        var s=new FeltSeat{panel=panel,card=card,tight=lap,turn=u*3,tall=115+card*1.41f+(row>1?15:0),
            x=421+(k-(others-1)*.5f)*(panel+4),y=55-(1-u*u)*6};
        s.cy=s.y+88+card*.705f;
        var pivot=new Vector2(s.x,s.y+s.tall/2);
        float d=s.cy-pivot.y,a=s.turn*Mathf.Deg2Rad;
        s.center=pivot+new Vector2(-Mathf.Sin(a)*d,Mathf.Cos(a)*d);
        return s;
    }
    static (float x,float y)[] SpotsOnFelt(int[] order,int row){
        int others=0,most=0,k=0;
        foreach(int seat in order){if(seat!=0)others++;most=Mathf.Max(most,seat);}
        var spots=new (float x,float y)[most+1];
        foreach(int seat in order){
            var c=seat==0?new Vector2(421.5f,285):SeatOnFelt(k++,others,row).center;
            spots[seat]=((c.x-422)/Loose+640,(c.y-195)/Loose+323);
        }
        return spots;
    }

    // ---- practice ----
    // Practice sends the same public board as a room, so both open rows on one table.
    // The older detailed view keeps its own effects.
    int tableFrame=-10;
    CrownShowdown practiceShow;
    GuestStrike practiceStrike;
    RevealPacket TableRow()=>state.activity as RevealPacket??(state.activity as CrownShowdown)?.board;
    void BindPractice(){
        if(!(state.activity is CrownShowdown s)||s.board==null||practiceShow==s)return;
        practiceShow=s;s.board.received=Time.unscaledTime;
        practiceStrike=GuestStrike.Bind(new View{names=state.names,reveal=s.board},practiceStrike);
    }
    GuestStrike GuestShow=>state.activity is RevealPacket?guestStrike:practiceStrike;

    // ---- timeline ----
    bool FollowRow(RevealPacket board){
        bool room=state.localRoom;
        var s=room?RoomWeb.Current?.state:null;
        var guestStrike=GuestShow;
        if(guestStrike==null||room&&s==null){rowShow=null;return false;}
        if(rowShow?.strike==guestStrike)return true;
        int row=board.row-1,count=board.seats.Length,first=CrownArena.Start(row),n=CrownArena.Rows[row];
        var order=guestStrike.order;
        var hands=new string[count][];
        var up=new System.Collections.Generic.List<int>();
        for(int i=0;i<count;i++){
            int j=order[i];
            hands[i]=new string[n];Array.Copy(board.faces,7*j+first,hands[i],0,n);
            if(board.ages[7*j+first+n-1]>120)up.Add(j);
        }
        double mult=!room?board.strike.mult:s.Map("settings")?.TryGetValue("mult",out var m)==true&&m is double d&&d>0?d:1;
        var res=CrownArena.Score(row,order,hands,mult);
        res.penalty=guestStrike.show.penalty;
        var plan=CrownArena.PlanReveal(res,room?s.Text("code"):board.strike.code,room?s.Int("round"):board.strike.deal,mult,up);
        var show=new RowShow{strike=guestStrike,plan=plan,row=row,pot=CrownArena.PotSpans(plan),
            spots=CrownArena.Spotlight(plan),sounds=CrownArena.Sounds(plan),turned=(float)(plan.end/1000),
            result=!room?board.result:s.List("rowResults")?.Find(r=>r.Int("row")==row) as System.Collections.Generic.Dictionary<string,object>};
        for(int j=0;j<count;j++)show.danger[j]=CrownArena.DangerSpans(plan,j);
        var fight=guestStrike.show;
        float length=CrownClash.End;
        if(guestStrike.hits.Length>0){length=0;foreach(int seat in guestStrike.hits)length=Mathf.Max(length,fight.Contact(seat)-fight.cascade);length+=2.3f;}
        show.fuse=show.turned+(fight.tier==0?0:guestStrike.leaders.Length>1&&guestStrike.hits.Length>0?Fusing(fight.tier):Charging);show.fought=show.fuse+length;show.done=show.fought+Verdict;
        guestStrike.end=show.done;
        string key=":"+fight.style+":"+fight.tier;
        if(fight.tier>0){
            float last=0;foreach(int seat in guestStrike.hits)last=Mathf.Max(last,fight.Contact(seat)-fight.cascade);
            show.sounds.Add((show.fuse*1000,"cast"+key));show.sounds.Add((show.fuse*1000+last*1000,"aftermath"+key));
            show.sounds.Add((show.fought*1000+250,Array.IndexOf(guestStrike.hits,0)>=0?"youlose":"names"));
        }else{show.sounds.Add((plan.end,"clash"));show.sounds.Add((show.fought*1000,"tie"));}
        show.sounds=show.sounds.OrderBy(cue=>cue.t).ToList();
        rowShow=show;
        // Let the initial board layout finish before preparing the attack.
        if(!reduce&&Array.IndexOf(creatureStyles,fight.style)>=0)
            show.prepareFrame=Time.frameCount+2;
        return true;
    }
    float ShowTime=>Time.unscaledTime-GuestShow.start+GuestShow.shift;
    void SkipShow(){
        if(rowShow==null)return;
        float t=ShowTime;
        GuestShow.shift+=(t<rowShow.turned?rowShow.turned:t<rowShow.fuse?rowShow.fuse:t<rowShow.fought?rowShow.fought:rowShow.done)-t;
        while(rowShow.heard<rowShow.sounds.Count&&rowShow.sounds[rowShow.heard].t/1000<ShowTime)rowShow.heard++;
    }
    bool Landed(int seat,float t)=>rowShow!=null&&t>=rowShow.fuse+rowShow.strike.show.Contact(seat)-rowShow.strike.show.cascade;
    bool AllLanded(float t){foreach(int seat in rowShow.strike.hits)if(!Landed(seat,t))return false;return t>=rowShow.turned;}
    void HearShow(){
        if(rowShow==null||playingGuest==null)return;
        float t=ShowTime;
        while(rowShow.heard<rowShow.sounds.Count&&rowShow.sounds[rowShow.heard].t/1000<=t){
            var cue=rowShow.sounds[rowShow.heard++];
            if(t-cue.t/1000<.3)CrownPlay(cue.name);
        }
    }

    // ---- the strike's own view: 3D weapons are drawn over the felt, aimed at the cards ----
    const float FeltUnit=800/7.1f*Loose;
    float StrikeSize=>playingGuest!=null?.85f:SeatScale;
    Vector3 StrikeSeat(int seat){
        if(playingGuest==null||playingGuest.spots==null)return seats[seat].root.position;
        var p=playingGuest.spots[seat];
        float x=(p.x-640)*Loose+422,y=(p.y-323)*Loose+195;
        return new Vector3((x-422)/FeltUnit,1.9f-(y-40)/FeltUnit-.77f*StrikeSize,0);
    }
    static readonly string[] creatureStyles={"dragon","eagle","shark","ninja","kitsune","wolf","kraken"};

    static int Accent(CrownShowdown s)=>s.tier==3?0xcfadff:s.tier==2?0xff995b:s.style switch{
        "katana"=>0xffacc8,"ice"=>0x82edff,"shark"=>0x69caff,"kraken"=>0x5af6d6,"ufo"=>0x68ffb6,"wolf"=>0x95e6ff,
        "thunder"=>0xb3adff,"blackhole"=>0xcda1ff,"kitsune"=>0xff99ba,_=>0xffd16b};

    void DrawStrikeScene(RevealPacket b,float t){
        var fight=rowShow.strike.show;
        float age=t-rowShow.fuse;
        if(t<rowShow.turned||t>=rowShow.fought+.3f)return;
        float shown=Mathf.Clamp01((t-rowShow.turned)/.3f)*(fight.tier==0?Mathf.Clamp01((rowShow.fought+.3f-t)/.3f):1-Mathf.SmoothStep(0,1,(t-rowShow.fought+1.2f)/1.1f));
        bool live=Array.IndexOf(creatureStyles,fight.style)>=0;
        // Shark damage pops at the first bite. The rules still release the hand after the tug.
        float Impact(int seat)=>fight.style=="shark"?CrownShark.TableBite(Array.IndexOf(fight.targets,seat)):
            fight.Contact(seat)-fight.cascade;
        float landed=0,firstHit=float.PositiveInfinity;
        foreach(int seat in rowShow.strike.hits){
            float hit=fight.Contact(seat)-fight.cascade;
            landed=Mathf.Max(landed,hit);
        }
        if(live)foreach(int seat in fight.targets)firstHit=Mathf.Min(firstHit,Impact(seat));
        // Web BattleArt opens the table on the first impact, even in a staggered attack.
        // BattleArt.stage: .62 while the attack builds (brighter for the two drawn weapons), .14 once it lands.
        foreach(int seat in fight.targets)firstHit=Mathf.Min(firstHit,Impact(seat));
        static float Turn(float k){k=Mathf.Clamp01(k);return k*k*(3-2*k);}
        float strength=fight.style=="ice"?Mathf.Lerp(.96f,.24f,Turn((age-CrownIce.Formation(0)-CrownIce.Draw)/.28f)):
            fight.style=="katana"?Mathf.Lerp(.97f,.35f,Turn((age-1.15f)/.28f)):.62f;
        strength=Mathf.Lerp(strength,.14f,Turn((age-firstHit)/.28f))*Turn(age/.28f)*(1-Turn((t-rowShow.fought+1.2f)/.28f));
        float dim=fight.style switch{"thunder" or "shark" or "ufo"=>.9f,"meteors" or "ninja"=>.84f,"blackhole"=>.92f,"fist"=>.8f,"cannon"=>.74f,_=>fight.tier==3?.72f:.55f};
        var old=GUI.color;
        if(fight.tier>0)Dim(Mathf.Lerp(.6f,dim,Mathf.Clamp01(age/.3f))*shown);else Fill(new Rect(0,0,844,390),0x04061a,0,.8f*shown);
        if(fight.style!=null){
            string key=fight.style+"-"+fight.tier;
            if(sceneKey!=key||scenePicture is RenderTexture kept&&!kept.IsCreated()){sceneKey=key;scenePicture=ScenePaint(CrownScenes.Open(key));}
            if(scenePicture){
                var screen=new Rect(0,0,844,390);
                GUI.color=new Color(1,1,1,strength);
                GUI.DrawTexture(screen,scenePicture,ScaleMode.StretchToFill);GUI.color=old;
            }
        }
        // The two sides stand clear of the scene.
        int k=0,others=b.seats.Count(s=>s!=0);
        foreach(int seat in b.seats){
            bool fights=Array.IndexOf(rowShow.strike.hits,seat)>=0||Array.IndexOf(rowShow.strike.leaders,seat)>=0;
            if(seat==0){if(fights&&shown>.5f&&t>=rowShow.fuse)Fighter(b,0,t,ownStand,370,102,Accent(fight));continue;}
            var s=SeatOnFelt(k++,others,rowShow.row);
            if(fights&&shown>.5f&&t>=rowShow.fuse)Fighter(b,seat,t,s.x,s.y+64,s.panel<70?64:74,Accent(fight));
        }
        Vector2 Head(int seat){if(seat==0)return new Vector2(ownStand,326);int place=0;foreach(int q in b.seats){if(q==0)continue;if(q==seat)break;place++;}var s=SeatOnFelt(place,others,rowShow.row);return new Vector2(s.x,s.y+30);}
        (Vector2,float) Hand(int seat){if(seat==0)return (new Vector2(421.5f,285),62);int place=0;foreach(int q in b.seats){if(q==0)continue;if(q==seat)break;place++;}var s=SeatOnFelt(place,others,rowShow.row);return (s.center,Mathf.Clamp(Mathf.Min(s.panel,s.tall)*.46f,32,74));}
        StrikeAir(fight,strength);
        Sights(b,t,Head,Hand,Accent(fight));
        if(Event.current.type==EventType.Repaint&&!privacy.Hidden){
            PaintedStrike(fight,age,Hand);
            var matrix=GUI.matrix;
            StrikeSpots.spots=rowShow.strike.spots;
            try{
                GUI.matrix=matrix*Matrix4x4.TRS(new Vector3(422-640*Loose,195-387*Loose,0),Quaternion.identity,new Vector3(Loose,Loose,1));
                rushing=true;rushFrom=matrix;
                if(age>=0)DrawEffects(fight,age,4,297,rowShow.strike.leaders.Length>0?rowShow.strike.leaders[0]:0,age);
            }finally{rushing=false;StrikeSpots.spots=null;GUI.matrix=matrix;GUI.color=old;}
        }
        if(!reduce&&!privacy.Hidden&&Event.current.type==EventType.Repaint){
            Sparks.Fight=rowShow.strike;
            foreach(int seat in fight.targets){
                float since=age-Impact(seat);
                if(fight.tier>0&&sparks.Once("blow"+seat,since))sparks.Blow(fight.style,fight.tier,Hand(seat).Item1,CrownSparks.C(PenaltyInk(fight)));
            }
            if(fight.tier>0){
                // The winning hands draw the element in; joined hands burst open together.
                foreach(int seat in rowShow.strike.leaders){
                    var aura=Hand(seat);float before=t-rowShow.turned;
                    if(before<.44f&&UnityEngine.Random.value<.5f)sparks.Gather(aura.Item1.x,aura.Item1.y,fight.style,fight.tier,1,aura.Item2*.88f,aura.Item2*2);
                    if(sparks.Once("drawn"+seat,before-.44f))sparks.Gather(aura.Item1.x,aura.Item1.y,fight.style,fight.tier,18,68,138);
                }
                if(rowShow.fuse-rowShow.turned>Charging+.01f&&sparks.Once("fused",t-rowShow.turned-Merging)){
                    bool three=fight.tier==3;var tint=three?CrownSparks.C(115,225,255):CrownSparks.C(255,65,35);
                    sparks.Freeze(three?115:85);sparks.Flash(CrownSparks.C(three?0xead4ff:0xffe3a8),three?.56f:.42f,340);sparks.Shake(three?18:12,460);sparks.Punch(422,168,three?1.09f:1.06f,360);
                    sparks.Burst(422,168,three?64:44,140,560,420,920,7,18,CrownSparks.C(255,252,230),tint,40);var glow=three?CrownSparks.C(210,145,255):CrownSparks.C(255,195,70);sparks.Ring(422,168,three?340:250,glow,560,three?11:8);sparks.Ring(422,168,three?210:155,Color.white,400,5);
                    if(three){sparks.Ring(422,168,420,CrownSparks.C(130,225,255),680,7);for(int i=0;i<5;i++){float ray=i*1.2566f+sparks.Any(-.2f,.2f);sparks.Lightning(422,168,422+Mathf.Cos(ray)*230,168+Mathf.Sin(ray)*190,5,300,2,CrownSparks.C(215,175,255));}}
                }
            }
            // A ring is sized by the cards themselves.
            float cardTall=b.seats.Any(q=>q!=0)?SeatOnFelt(0,others,rowShow.row).card*1.43f:62;
            Seals(fight,t-rowShow.turned,age,seat=>(Hand(seat).Item1,seat==0?50:Mathf.Clamp(cardTall*.56f,30,72)));
            float joining=(t-rowShow.turned-Charging)/(Merging-Charging);
            if(rowShow.fuse-rowShow.turned>Charging+.01f&&joining>=0&&joining<1)Fusion(b,joining);
            SparksCanvas(shown);
            if(fight.tier>0)foreach(int seat in fight.targets){
                float since=age-Impact(seat);
                if(since>=0&&since<1.78f)PenaltyTag(Hand(seat).Item1,since,fight);
            }
        }
        if(rowShow.fuse-rowShow.turned>Charging+.01f){
            float since=t-rowShow.turned;
            if(since>=Charging&&since<Merging)FusionPlates(b,(since-Charging)/(Merging-Charging));
            FusedName(fight,(since-Merging-.085f)/1.38f);
        }
        // Title: rank, attack, and who strikes whom.
        string Names(int[] who)=>string.Join(" & ",who.Select(i=>state.names[i]));
        string title=fight.tier==0?"DEAD HEAT!":CrownShowdown.AttackName(fight.style,fight.tier,language.index).ToUpperInvariant();
        string rank=fight.tier==0?"":new[]{"I","II","III"}[fight.tier-1];
        string from=Names(rowShow.strike.leaders),to=string.Join(" + ",rowShow.strike.hits.Select(i=>state.names[i]));
        float a=LeanWide(title,15)+10,f=fight.tier==0?0:Wide(from,14)+8,g=fight.tier==0?0:Mathf.Min(430,Wide(to,14)+8);
        float w=a+(fight.tier==0?34:f+g+98),x=422-w/2;
        int gold=Accent(fight);
        if(Event.current.type==EventType.Repaint){
            // .battle-title: a dark ribbon with notched ends.
            var ends=CrownArt("Strike/ribbon-end");GUI.color=new Color(1,1,1,shown);
            GUI.DrawTexture(new Rect(x+10,16,w-20,31),CrownArt("Strike/ribbon"));
            GUI.DrawTexture(new Rect(x,16,10,31),ends);GUI.DrawTextureWithTexCoords(new Rect(x+w-10,16,10,31),ends,new Rect(1,0,-1,1));
            GUI.color=old;
        }
        Fill(new Rect(x+.6f,16,w-1.2f,2),gold,0,shown);Fill(new Rect(x+.6f,45,w-1.2f,2),gold,0,shown);
        if(shown<.4f)return;
        float at=x+12;
        if(fight.tier>0){Tinted("Strike/crown",new Rect(at-1,23.5f,16,16),gold);Words(new Rect(at+15,17,22,29),rank,12,gold);at+=37;}
        Leaning(new Rect(at,17,a,29),title,15,gold);at+=a;
        if(fight.tier>0){
            Fill(new Rect(at,23,1,17),0xffffff,0,.3f);at+=6;
            Words(new Rect(at,17,f+4,29),from,14,0xffffff);at+=f+4;
            Tinted("Strike/arrow",new Rect(at-1,21.5f,20,20),0xff9a94);at+=20;
            Words(new Rect(at,17,g+4,29),to,14,0xff9b94);
        }
    }
    // The name the joined winners strike under.
    void FusedName(CrownShowdown fight,float k){
        if(k<=0||k>=1)return;
        // The web's cubic-bezier(.2,.85,.3,1) over the whole stay: quick in, then a long soft leaving.
        float lo=0,hi=1;for(int i=0;i<14;i++){float u=(lo+hi)/2,x=3*(1-u)*(1-u)*u*.2f+3*(1-u)*u*u*.3f+u*u*u;if(x<k)lo=u;else hi=u;}
        k=3*(1-lo)*(1-lo)*lo*.85f+3*(1-lo)*lo*lo+lo*lo*lo;
        var leaders=rowShow.strike.leaders;bool three=leaders.Length>2;
        static float Out(float v)=>Mathf.Clamp01(v);
        float size=k<.15f?Mathf.Lerp(.35f,1.12f,Out(k/.15f)):k<.76f?Mathf.Lerp(1.12f,1,Out((k-.15f)/.61f)):Mathf.Lerp(1,.96f,Out((k-.76f)/.24f));
        float pop=k<.15f?Out(k/.15f):k<.76f?1:1-Out((k-.76f)/.24f),lift=k<.76f?0:14.6f*Out((k-.76f)/.24f);
        string name=CrownShowdown.AttackName(fight.style,fight.tier,language.index),kind=three?"APEX · ×3+ FUSION":"EVOLVED · ×2 FUSION",who=string.Join(" & ",leaders.Take(3).Select(i=>state.names[i]));
        float w=Mathf.Max(190,Mathf.Max(Wide(name,23),Wide(who,12))+44);
        var saved=GUI.matrix;var tone=GUI.color;
        GUI.matrix=saved*Matrix4x4.TRS(new Vector3(422,168-lift,0),Quaternion.identity,new Vector3(size,size,1))*Matrix4x4.Translate(new Vector3(-422,-168,0));
        var box=new Rect(422-w/2,107,w,122);
        Framed("fuse-"+(three?3:2),box,240,122,30,pop);
        GUI.color=new Color(1,1,1,pop);
        if(pop>.02f){
            int n=Mathf.Min(3,leaders.Length);
            if(pop>.35f)for(int i=0;i<n;i++){float x=422+(i-(n-1)*.5f)*50;Fill(new Rect(x-16,119,32,32),0xffffff,16,.75f);Portrait(x,135,28,leaders[i]);if(i<n-1)Words(new Rect(x+15,125,20,20),"+",13,0xfff5c0);}
            Words(new Rect(box.x,156,w,16),who,12,0xffffff);
            Words(new Rect(box.x,173,w,14),kind,10,0xffffff);
            Words(new Rect(box.x,188,w,30),name,23,0xffffff);
        }
        GUI.matrix=saved;GUI.color=tone;
    }
    float LeanWide(string text,int size){
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        leaning??=new GUIStyle{fontStyle=FontStyle.BoldAndItalic,alignment=TextAnchor.MiddleLeft,clipping=TextClipping.Overflow};
        leaning.font=inter;leaning.fontSize=size;return leaning.CalcSize(new GUIContent(text)).x;
    }
    GUIStyle leaning;
    void Leaning(Rect r,string text,int size,int ink){
        if(Event.current.type!=EventType.Repaint)return;
        if(!inter)inter=Resources.Load<Font>("Legacy/Inter");
        leaning??=new GUIStyle{fontStyle=FontStyle.BoldAndItalic,alignment=TextAnchor.MiddleLeft,clipping=TextClipping.Overflow};
        leaning.font=inter;leaning.fontSize=size;leaning.normal.textColor=TextInk(ink);
        GUI.Label(r,text,leaning);
    }

    // ---- penalty box with the card being turned ----
    void PenaltyBox(RevealPacket b,float t){
        double lag=t*1000;
        int row=rowShow.row;
        float x=row==3?544:row==2?522:500;
        var box=new Rect(x,251,232,124);
        int hot=0xffe3a0;string worth="×?";
        foreach(var span in rowShow.pot)if(lag>=span.a&&lag<span.b){worth=span.v==CrownArena.TiePot?"TIE":"×"+span.v;hot=span.v==CrownArena.TiePot?0xa7d4ff:span.v>1?0xffa35b:0xffe3a0;}
        Fill(box,0xc9a96a,16,.5f);Fill(new Rect(box.x+1.5f,box.y+1.5f,box.width-3,box.height-3),0x0b271e,15,.95f);
        Words(new Rect(x+56,254,70,26),"P E N A L T Y",10,0xc9a96a);
        Words(new Rect(x+128,254,60,26),worth,21,hot,TextAnchor.MiddleLeft);
        foreach(var spot in rowShow.spots){
            var pose=CrownArena.SpotToss(lag,spot,0,-56,0);
            if(pose.alpha<=.02)continue;
            var inner=new Rect(x+5,283,222,88);
            Fill(new Rect(inner.x-1,inner.y-1,inner.width+2,inner.height+2),spot.best?0xc9a96a:spot.danger?0xff5f55:0x50605a,12,(float)pose.alpha);
            Fill(inner,0x06140f,11,(float)pose.alpha);
            if(pose.alpha<.5)continue;
            int seat=b.seats[spot.pid];
            var label=CrownArena.Value(rowShow.plan.res,spot.pid);
            string tag=spot.best?"★ Strongest!":spot.danger?"In danger!":label?.text;
            float name=Mathf.Min(84,Wide(state.names[seat],12)+6),chip=string.IsNullOrEmpty(tag)?0:Wide(tag,10)+14;
            float left=inner.center.x-(28+name+chip)/2;
            Portrait(left+12,297,23,seat);
            Words(new Rect(left+26,288,name+4,18),state.names[seat],12,0xffffff,TextAnchor.MiddleLeft);
            if(chip>0){
                var pill=new Rect(left+28+name,290,chip,15);
                bool gold=spot.best||label?.cls=="top";
                Fill(pill,gold?0xdcc080:spot.danger?0xd63c48:0x38443f,7.5f);Words(new Rect(pill.x-3,pill.y,pill.width+6,15),tag,10,gold?0x1a1407:0xffffff);
            }
            int n=CrownArena.Rows[row],first=CrownArena.Start(row);
            float w=36*(float)pose.scale,step=w+4;
            deckStyle=DeckOf(seat);
            for(int c=0;c<n;c++)FeltCard(new Rect(inner.center.x-(n-1)*step/2+c*step-w/2,inner.y+27+(float)pose.dy*.3f,w,w*1.45f),Played(spot.pid,c,b.faces[7*spot.pid+first+c],lag));
            deckStyle=null;
        }
    }

    // A Joker shows itself first, then the card it stands for.
    string Played(int j,int k,string code,double lag){
        if(code!="JK")return code;
        double at=rowShow.plan.At(j);
        var real=rowShow.plan.res.Find(j)?.effective;
        return !double.IsNaN(at)&&lag<at+CrownArena.Flip+80||real==null||k>=real.Length||real[k]=="JK"?code:"*"+real[k];
    }
    Texture2D softLight;
    // The page's dimming layer: clear behind the cards, dark at the corners.
    Texture2D dimmer;
    void Dim(float a){
        if(Event.current.type!=EventType.Repaint||a<=0)return;
        if(!dimmer){
            dimmer=new Texture2D(211,98,TextureFormat.RGBA32,false,!GuiTone.Plain){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var dots=new Color[211*98];
            for(int y=0;y<98;y++)for(int x=0;x<211;x++){
                float u=(x+.5f)/211-.5f,v=1-(y+.5f)/98-.48f,r=Mathf.Sqrt(u*u/.5f+v*v/(.52f*.52f*2)),k=Mathf.Clamp01((r-.15f)/.73f),al=Mathf.Lerp(.32f,.93f,k);
                Vector3 c=Vector3.Lerp(new Vector3(12,14,35)*.32f,new Vector3(4,6,22)*.93f,k)/al/255;
                if(!GuiTone.Plain)c=new Vector3(Mathf.GammaToLinearSpace(c.x),Mathf.GammaToLinearSpace(c.y),Mathf.GammaToLinearSpace(c.z));
                dots[y*211+x]=new Color(c.x,c.y,c.z,al);
            }
            dimmer.SetPixels(dots);dimmer.Apply(false,true);
        }
        var old=GUI.color;GUI.color=new Color(1,1,1,a);GUI.DrawTexture(new Rect(0,0,844,390),dimmer);GUI.color=old;
    }
    void Tinted(string key,Rect r,int ink){
        var t=CrownArt(key);if(!t||Event.current.type!=EventType.Repaint)return;
        var old=GUI.color;GUI.color=Paint(ink);GUI.DrawTexture(r,t,ScaleMode.ScaleToFit);GUI.color=old;
    }
    // BattleArt.halo: an even fall from the middle to the rim. `hollow` is a canvas gradient to 'transparent',
    // which also darkens on its way out; it starts at `hollow` of the radius.
    Texture2D evenLight;readonly Dictionary<int,Texture2D> dimLight=new();
    void Halo(Vector2 c,float radius,int color,float alpha,float hollow=-1){
        if(Event.current.type!=EventType.Repaint||alpha<=0||radius<=0)return;
        int key=Mathf.RoundToInt(hollow*100);Texture2D t=hollow<0?evenLight:dimLight.TryGetValue(key,out var kept)?kept:null;
        if(!t){
            t=new Texture2D(128,128,TextureFormat.RGBA32,false,!GuiTone.Plain){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var dots=new Color32[16384];
            for(int i=0;i<16384;i++){
                float x=(i%128-63.5f)/63.5f,y=(i/128-63.5f)/63.5f,r=Mathf.Sqrt(x*x+y*y),v=Mathf.Clamp01(hollow<0?1-r:(1-r)/(1-hollow));
                byte tone=(byte)(hollow<0?255:255*(GuiTone.Plain?v:Mathf.GammaToLinearSpace(v)));dots[i]=new Color32(tone,tone,tone,(byte)(255*v));
            }
            t.SetPixels32(dots);t.Apply(false,true);
            if(hollow<0)evenLight=t;else dimLight[key]=t;
        }
        var old=GUI.color;GUI.color=Paint(color,alpha);
        GUI.DrawTexture(new Rect(c.x-radius,c.y-radius,radius*2,radius*2),t);GUI.color=old;
    }
    void Glow(Vector2 c,float radius,int color,float alpha){
        if(Event.current.type!=EventType.Repaint)return;
        if(!softLight){
            softLight=new Texture2D(64,64,TextureFormat.RGBA32,false,true){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            var dots=new Color32[4096];
            for(int i=0;i<4096;i++){
                float x=(i%64-31.5f)/32,y=(i/64-31.5f)/32,v=Mathf.Clamp01(1-Mathf.Sqrt(x*x+y*y));
                dots[i]=new Color32(255,255,255,(byte)(255*v*v*(3-2*v)));
            }
            softLight.SetPixels32(dots);softLight.Apply();
        }
        var old=GUI.color;GUI.color=Paint(color,alpha);
        GUI.DrawTexture(new Rect(c.x-radius,c.y-radius,radius*2,radius*2),softLight);GUI.color=old;
    }
    static void Ring(Vector2 c,float radius,float width,int color,float alpha){
        if(Event.current.type!=EventType.Repaint||alpha<=0)return;
        GUI.DrawTexture(new Rect(c.x-radius,c.y-radius,radius*2,radius*2),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,Paint(color,alpha),width,radius);
    }
    // ---- champions tied for best: their cards rise, circle and become one strike ----
    // The web's seal colours: the soft outer light of each joined attack.
    static int FuseInk(string style,bool three)=>style switch{
        "ice"=>three?0xaf87ff:0x419bff,"eagle" or "swords"=>three?0xa573ff:0xff501e,"katana"=>three?0x78f5ff:0xeb2d41,
        "kitsune"=>three?0x78f5ff:0xff371e,"wolf"=>three?0x9b55ff:0xd71c2d,"cards"=>three?0xb95fff:0xe6283c,
        "kraken"=>three?0x9b4bff:0xe1375f,"shark"=>three?0x5f78ff:0xd7374b,"blackhole" or "ninja"=>three?0x73ebff:0xb441ff,
        "ufo"=>three?0xaf73ff:0xf5642d,"thunder"=>three?0xaf78ff:0x875aff,_=>three?0x73ebff:0xf5411e};
    // The heart of a merge: a white core in the attack's own colour, inside two broken rings that turn against each other.
    // Where each joined winner's plate stands and how it is turned, k through the merge: it leaves the hand, holds, then spirals in.
    (int seat,Vector2 home,float angle,float radius)[] FusionSlots(RevealPacket b){
        int others=b.seats.Count(s=>s!=0),j=0;var middle=new Vector2(422,168);
        var homes=new System.Collections.Generic.Dictionary<int,Vector2>{[0]=new Vector2(421,285)};
        foreach(int seat in b.seats)if(seat!=0)homes[seat]=SeatOnFelt(j++,others,rowShow.row).center;
        var who=rowShow.strike.leaders.Take(3).ToArray();
        const float rx=156,ry=66;
        var spots=who.Length==2?new[]{new Vector2(-rx,0),new Vector2(rx,0)}:who.Count(q=>homes[q].y>middle.y+12)==1?
            new[]{new Vector2(-rx,-ry*.72f),new Vector2(rx,-ry*.72f),new Vector2(0,ry*.96f)}:new[]{new Vector2(0,-ry*.96f),new Vector2(-rx,ry*.72f),new Vector2(rx,ry*.72f)};
        // The arrangement with the shortest paths, so no two cross.
        var orders=who.Length==2?new[]{new[]{0,1},new[]{1,0}}:new[]{new[]{0,1,2},new[]{0,2,1},new[]{1,0,2},new[]{1,2,0},new[]{2,0,1},new[]{2,1,0}};
        var best=orders.OrderBy(o=>who.Select((q,i)=>(homes[q]-middle-spots[o[i]]).sqrMagnitude).Sum()).First();
        return who.Select((q,i)=>{var at=spots[best[i]];return (q,homes[q],Mathf.Atan2(at.y,at.x),at.magnitude);}).ToArray();
    }
    static (Vector2 at,float size,float turn,float alpha) FusionStep((int seat,Vector2 home,float angle,float radius) s,float k,bool three){
        var middle=new Vector2(422,168);var hold=middle+new Vector2(Mathf.Cos(s.angle),Mathf.Sin(s.angle))*s.radius;
        if(k<.24f){float e=Mathf.SmoothStep(0,1,k/.24f);return (Vector2.Lerp(s.home,hold,e),.36f+.64f*e,0,Mathf.Min(1,k/.24f*2.4f));}
        if(k<.48f){float p=Mathf.Sin((k-.24f)/.24f*Mathf.PI);return (Vector2.Lerp(hold,middle,.04f*p),1+.055f*p,0,1);}
        float m=(k-.48f)/.52f,a=s.angle+Mathf.Pow(m,1.72f)*(three?6.6f:5.4f),far=s.radius*Mathf.Pow(1-m,1.38f);
        return (middle+new Vector2(Mathf.Cos(a)*far,Mathf.Sin(a)*far*.86f),(1-.14f*m)*(m>.78f?Mathf.Max(.12f,1-(m-.78f)/.22f):1),m*(three?28:20)*(s.angle<0?-1:1),m>.84f?Mathf.Max(0,1-(m-.84f)/.16f):1);
    }
    void Fusion(RevealPacket b,float k){
        var leaders=rowShow.strike.leaders;bool three=leaders.Length>2;var middle=new Vector2(422,168);
        var slots=FusionSlots(b);var homes=slots.ToDictionary(s=>s.seat,s=>s.home);
        FusionLight(k,slots.Select(s=>s.home).ToArray(),slots.Select(s=>FusionStep(s,k,three).at).ToArray(),rowShow.strike.show.style,rowShow.strike.show.tier);
        // Each joined player's own small creature spirals in with them, behind the plates.
        string kind=rowShow.strike.show.style;
        float spirit=(.64f+.34f*Mathf.Sin(k*Mathf.PI*.85f))*(1-Mathf.Max(0,k-.84f)/.16f);
        if(spirit>.05f&&!reduce&&Event.current.type==EventType.Repaint&&kind is "dragon" or "kitsune" or "wolf" or "eagle" or "kraken" or "shark" or "ninja"){
            float clock=Time.realtimeSinceStartup*1000%600000,size=spirit*(kind is "dragon" or "kraken"?.31f:.39f);int place=0;
            foreach(int seat in slots.Select(s=>s.seat)){
                float start=slots[place++].angle;
                Vector2 Orbit(float q){
                    float a=start+.55f+Mathf.Pow(q,1.65f)*(three?9.8f:7.8f),far=(three?121:101)*Mathf.Pow(1-q,1.12f),e=Mathf.Min(1,q*2.3f);
                    return Vector2.Lerp(homes[seat],middle+new Vector2(Mathf.Cos(a)*far,Mathf.Sin(a)*far*.78f),e*e*(3-2*e));
                }
                var here=Orbit(k);var step=here-Orbit(Mathf.Max(0,k-.012f));float heading=Mathf.Atan2(step.y,step.x);
                Creature(kind,rowShow.strike.show.tier,new BeastState{t=clock,stride=clock*.015,flap=clock*.013,bite=.35,rise=1,reach=.5,x=70,y=4},
                    here.x,here.y,heading,size,Mathf.Cos(heading)<0?-size:size,1);
            }
        }
    }
    void FusionPlates(RevealPacket b,float k){
        var leaders=rowShow.strike.leaders;bool three=leaders.Length>2;var middle=new Vector2(422,168);
        int row=rowShow.row,n=CrownArena.Rows[row],first=CrownArena.Start(row);string tier=three?"3":"2";
        foreach(var slot in FusionSlots(b)){
            int seat=slot.seat;var (p,size,turn,alpha)=FusionStep(slot,k,three);if(alpha<=.01f)continue;
            var saved=GUI.matrix;
            GUI.matrix=saved*Matrix4x4.TRS(p,Quaternion.Euler(0,0,turn),new Vector3(size,size,1))*Matrix4x4.Translate(-p);
            int mine=Array.IndexOf(b.seats,seat);
            float wide=Mathf.Min(172,65+Mathf.Max(Wide(state.names[seat],12),n*29-3));
            var plate=new Rect(p.x-wide/2,p.y-26,wide,52);
            Framed("plate-"+tier,plate,132,52,22,alpha);
            if(alpha>.5f){
                Fill(new Rect(plate.x+7,p.y-20,40,40),three?0x9bf0ff:0xffcd5f,20,.9f);Portrait(plate.x+27,p.y,36,seat);
                Words(new Rect(plate.x+55,plate.y+5,wide-57,16),state.names[seat],12,0xffffff,TextAnchor.MiddleLeft);
                for(int c=0;c<n;c++){
                    string code=Played(mine,c,b.faces[7*mine+first+c],1e9);
                    bool wild=code[0]=='*';if(wild)code=code.Substring(1);
                    var (rank,suit)=CardArt.Decode(code,false);
                    var chip=new Rect(plate.x+55+c*29,plate.y+24,26,22);
                    Fill(chip,wild?0xf3e4e8:0xf7f4ee,5);
                    int ink=wild?0x5b21b6:SuitInk(suit,0xd62839,0x161824);
                    Words(new Rect(chip.x,chip.y,16,22),rank,11,ink);
                    var pip=Mark(suit);if(pip){var old=GUI.color;GUI.color=Paint(ink);GUI.DrawTexture(new Rect(chip.x+14.5f,chip.y+7,8,8),pip);GUI.color=old;}
                }
            }
            GUI.matrix=saved;
        }
        float badge=k<.24f?.2f+.85f*Mathf.SmoothStep(0,1,k/.24f):k<.58f?1.05f+.12f*Mathf.Sin((k-.24f)*28):Mathf.Max(0,1.12f*(1-Mathf.Pow((k-.58f)/.42f,1.5f)));
        float seen=Mathf.Min(1,k*6)*(k>.88f?Mathf.Max(0,1-(k-.88f)/.12f):1);
        if(badge>.05f&&seen>.02f){
            var saved=GUI.matrix;
            GUI.matrix=saved*Matrix4x4.TRS(middle,Quaternion.Euler(0,0,k<.5f?Mathf.Sin(k*12)*5:(k-.5f)*360),new Vector3(badge,badge,1))*Matrix4x4.Translate(-middle);
            Framed("badge-"+tier,new Rect(middle.x-21,middle.y-21,42,42),42,42,20,seen);
            if(seen>.5f)Words(new Rect(middle.x-24,middle.y-14,48,28),"×"+leaders.Length,13,three?0x1a0738:0x360c04);
            GUI.matrix=saved;
        }
    }

    // One ray of light: a soft-edged wedge, narrow at the bottom, fading towards its far end.
    Texture2D rayArt;
    void Ray(Rect r,int ink,float a){
        if(Event.current.type!=EventType.Repaint)return;
        if(!rayArt){
            rayArt=new Texture2D(64,64,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,hideFlags=HideFlags.HideAndDontSave};
            for(int y=0;y<64;y++)for(int x=0;x<64;x++){
                float up=(y+.5f)/64,half=.06f+.44f*up,off=Mathf.Abs((x+.5f)/64-.5f);
                rayArt.SetPixel(x,y,new Color(1,1,1,Mathf.Clamp01((half-off)*28)*(1-up*up)));
            }
            rayArt.Apply();
        }
        var old=GUI.color;var c=Paint(ink);c.a=a;GUI.color=c;GUI.DrawTexture(r,rayArt);GUI.color=old;
    }

    // ---- verdict ----
    void VerdictCard(float t){
        float age=t-rowShow.fought;
        if(age<0||age>=Verdict)return;
        float pop=Mathf.Clamp01(age/.22f)*Mathf.Clamp01((Verdict-age)/.2f);
        var r=rowShow.result;
        bool tie=rowShow.strike.hits.Length==0,mine=Array.IndexOf(rowShow.strike.hits,0)>=0;
        Fill(new Rect(0,0,844,390),mine?0x5a0a0c:0x040a14,0,.38f*pop);
        // When you are hit the web turns a slow fan of rays behind the card.
        if(mine)for(int k=0;k<12;k++)Turned(k*30+(reduce?0:age*14),new Vector2(422,200),()=>Ray(new Rect(422-44,-330,88,530),0xff5a4d,.42f*pop));
        var lines=new System.Collections.Generic.List<(string text,int ink)>();
        string comment=RowComment(r);
        if(comment!=null)lines.Add((comment,0xf4ead2));
        string Listed(string key)=>string.Join(", ",r.Strings(key));
        var room=RoomWeb.Current?.state;
        if(r!=null&&r.Strings("hits").Length>0)lines.Add((Listed("hits")+" called it!"+(state.localRoom?" +"+(r.Int("wp")>0?r.Int("wp"):room.Int("predWp"))+" C":""),0x9ef0bd));
        if(r!=null&&r.Strings("misses").Length>0)lines.Add(("×  "+Listed("misses")+" guessed wrong"+(state.localRoom?" (−"+Mathf.Max(1,room.Int("predPen"))+" C)":""),0xffb0b6));
        var others=rowShow.strike.hits.Where(i=>i!=0).Select(i=>state.names[i]).ToArray();
        string names=tie?"TIE":mine?"YOU LOSE!":string.Join("  ·  ",others);
        float w=Mathf.Clamp(Wide(names,44)+44,388,480);
        foreach(var line in lines)w=Mathf.Clamp(w,Mathf.Min(480,Wide(line.text,13)+40),480);
        bool along=mine&&others.Length>0;
        // Who shares the loss goes under the title, wrapped as on the web.
        var with=new System.Collections.Generic.List<string>();
        if(along){string line="ALONG WITH ";foreach(var n in others){string more=(line.EndsWith("WITH ")||line==""?"":" · ")+n.ToUpperInvariant();if(Wide(line+more,13)*1.1f>w-36&&line!=""){with.Add(line+" ·");line=n.ToUpperInvariant();}else line+=more;}with.Add(line);if(with.Count>2)with=new(){with[0],with[1]+" …"};}
        float h=52+(tie||mine?0:18)+56+78+with.Count*17+lines.Count*23+16,y=Mathf.Max(20,(390-h)/2);
        var old=GUI.color;
        var box=new Rect(422-w/2,y,w,h);
        Fill(new Rect(box.x,box.y+7,w,h),0,22,.45f*pop);
        Fill(new Rect(box.x-1,box.y-1,w+2,h+2),mine?0xff6b5e:tie?0xc9a96a:0xff9b94,23,.85f*Mathf.Clamp01(pop*5-4));Fill(box,mine?0x2a0609:0x10142a,22,.985f*pop);
        if(pop<.5f){GUI.color=old;return;}
        Words(new Rect(box.x,y+14,w,30),"R O W   "+(rowShow.row+1),24,0xe8d3a2);
        float at=y+46;
        if(!tie&&!mine){Words(new Rect(box.x,at,w,16),others.Length>1?"L O S E R S":"L O S E R",13,0xff9b94);at+=18;}
        if(!mine&&others.Length>3&&Wide(names,26)>w-16){
            // A long list takes two lines rather than shrinking away.
            int half=(others.Length+1)/2;
            Words(new Rect(box.x+8,at-2,w-16,27),string.Join("  ·  ",others.Take(half)),24,0xf4ead2);
            Words(new Rect(box.x+8,at+24,w-16,27),string.Join("  ·  ",others.Skip(half)),24,0xf4ead2);
        }else Words(new Rect(box.x+8,at,w-16,48),names,44,mine?0xff6b5e:0xf4ead2);at+=with.Count>0?50:58;
        foreach(var line in with){Words(new Rect(box.x+8,at,w-16,16),line,13,0xff9b94);at+=17;}if(with.Count>0)at+=6;
        if(tie){var none=new Rect(422-66,at,132,32);Fill(none,0x3a3f55,12);Words(none,"No penalty",16,0xffffff);}
        else{
            var pill=new Rect(422-73,at,146,66);
            Fill(pill,0xf0801f,12);Fill(new Rect(pill.x,pill.y,pill.width,33),0xffa54a,12,.45f);
            Words(new Rect(pill.x+12,at+22,66,38),"PENALTY",11,0x2b1300);
            Words(new Rect(pill.x+66,at,74,66),"×"+rowShow.strike.show.penalty,42,0x2b1300);
        }
        at+=tie?42:76;
        foreach(var line in lines){
            bool said=line.text==comment,called=line.ink==0x9ef0bd;float wide=Mathf.Min(w-40,Wide(line.text,14)),left=box.center.x-wide/2-(said||called?10:0);
            if(said){ // the commentator's microphone, and a slant to the words
                Turned(18,new Vector2(left+4,at+11),()=>{Fill(new Rect(left+1,at+3,7,10),0xc9d2e2,3.5f);Fill(new Rect(left+1,at+6,7,1),0x59647a);Fill(new Rect(left+1,at+8,7,1),0x59647a);Fill(new Rect(left+3,at+13,3,7),0x77839b,1);});
                if(webText!=null)webText.fontStyle=FontStyle.Italic;
            }else if(called){Fill(new Rect(left-1,at+5,13,13),0xff5a5a,6.5f);Fill(new Rect(left+1.5f,at+7.5f,8,8),0xffffff,4);Fill(new Rect(left+3.5f,at+9.5f,4,4),0xff5a5a,2);}
            Words(new Rect(box.x+8+(said||called?10:0),at,w-16,23),line.text,14,line.ink);if(webText!=null)webText.fontStyle=FontStyle.Normal;at+=23;
        }
        GUI.color=old;
    }
    string RowComment(System.Collections.Generic.Dictionary<string,object> r){
        var res=rowShow.plan.res;
        string Name(CrownArena.Entry e)=>state.names[TableRow().seats[e.id]];
        string Face(CrownArena.Entry e)=>e.effective[0].Substring(0,e.effective[0].Length-1);
        if(res.tie)return "Dead heat! Nobody takes a penalty.";
        var streak=r.Map("streak");
        if(streak!=null&&streak.Int("n")>=3)return streak.Text("name")+" has now lost Row "+(res.row+1)+" "+streak.Int("n")+" times. Ouch!";
        if(res.row==3){
            var best=res.entries.OrderByDescending(e=>CrownArena.Strength(3,e)).First();
            if(best.hand=="royal")return Name(best)+" shows a Royal Flush!";
            if(best.hand=="sflush")return Name(best)+" lands a Straight Flush!";
            if(best.hand=="triple")return Name(best)+" shows Three of a Kind!";
        }
        if(res.row==2){
            var perfect=res.entries.FirstOrDefault(e=>e.total==10.5);
            var bust=res.entries.Where(e=>e.bust).ToArray();
            if(perfect!=null)return Name(perfect)+" hits exactly 10.5!";
            if(bust.Length==1)return Name(bust[0])+" went bust!";
            if(bust.Length>1)return "Bust! "+string.Join(", ",bust.Select(Name))+" went over 10.5.";
        }
        if(res.row<2){
            var star=res.entries.Where(e=>e.val==(res.row==0?14:2)).ToArray();
            string what=res.row==0?"Aces":"twos";
            if(star.Length>1)return star.Length+" "+what+" on the table! The penalty multiplies.";
            if(star.Length==1)return Name(star[0])+(res.row==0?" plays an Ace.":" drops a 2.")+" The penalty doubles!";
        }
        if(res.entries.Any(e=>e.joker))return "A Joker joins the fight!";
        if(res.penalty>=4)return "×"+res.penalty+" penalty! That will hurt.";
        var lost=res.losers.Select(id=>res.Find(id)).ToArray();
        if(lost.Length>1)return string.Join(", ",lost.Select(Name))+" share the pain.";
        if(lost.Length==0)return null;
        return res.row switch{
            0=>Name(lost[0])+"'s "+Face(lost[0])+" is the lowest card.",1=>Name(lost[0])+"'s "+Face(lost[0])+" is the highest card.",
            2=>Name(lost[0])+" is furthest from 10.5 with "+lost[0].total.ToString(System.Globalization.CultureInfo.InvariantCulture)+".",
            _=>Name(lost[0])+"'s "+CrownArena.Text("gh_"+lost[0].hand,0)+" is the weakest hand."};
    }
    // +C for a right call and −C for a wrong one, rising from the caller's seat.
    void CallPops(RevealPacket b,float t){
        var r=rowShow.result;
        if(r==null||!state.localRoom||rowShow.strike.hits.Length==0||!AllLanded(t))return;
        float landed=0;
        foreach(int seat in rowShow.strike.hits)landed=Mathf.Max(landed,rowShow.fuse+rowShow.strike.show.Contact(seat)-rowShow.strike.show.cascade);
        float k=(t-landed)/1.55f;
        if(k<=0||k>=1)return;
        var room=RoomWeb.Current?.state;
        int index=0,others=b.seats.Count(s=>s!=0);
        foreach(int seat in b.seats){
            var c=seat==0?new Vector2(421,300):SeatOnFelt(index++,others,rowShow.row).center-new Vector2(0,110);
            string id=PersonId(seat);
            bool hit=Array.IndexOf(r.Strings("hitIds"),id)>=0;
            string pick=r.Map("picks").Text(id??"");
            if(!hit&&(string.IsNullOrEmpty(pick)||pick=="-"))continue;
            var p=new Rect(c.x-26,c.y-k*44,52,20);
            Fill(p,hit?0x1f7a4b:0x8e2c38,10,1-Mathf.Max(0,k-.72f)/.28f);
            if(k<.9f)Words(p,hit?"+"+(r.Int("wp")>0?r.Int("wp"):room.Int("predWp"))+" C":"−"+Mathf.Max(1,room.Int("predPen")),12,0xffffff);
        }
    }

    // ---- between rows, and the opening of a round ----
    void BigCard(string small,string big,string rule,float age,float life){
        float pop=Mathf.Clamp01(age/.25f)*Mathf.Clamp01((life-age)/.3f);
        if(pop<=0)return;
        Fill(new Rect(0,0,844,390),0x060914,0,.42f*pop);
        float w=Mathf.Max(Wide(big,rule==null?80:62)+(rule==null?84:70),300),h=rule==null?158:160,slide=(1-Mathf.Clamp01(age/.25f))*50;
        var box=new Rect(422-w/2+slide,195-h/2,w,h);
        Fill(new Rect(0,194,844,2),0xffe296,0,.7f*pop);
        Fill(new Rect(box.x-1,box.y-1,w+2,h+2),0xc9a96a,25,.55f*pop);Fill(box,0x141a32,24,.97f*pop);
        if(pop<.5f)return;
        Words(new Rect(box.x,box.y+18,w,20),string.Join(" ",small.ToUpperInvariant().ToCharArray()),13,0xe8d3a2);
        Words(new Rect(box.x,box.y+38,w,rule==null?100:80),big,rule==null?80:62,0xfff3cf);
        if(rule!=null)Words(new Rect(box.x,box.y+118,w,22),rule,15,0xd6d3cb);
    }
    void NextRowCard(){
        float age=Time.unscaledTime-nextCard;
        if(age<0||age>=NextCard)return;
        if(nextRow>=4)BigCard("All four rows done","Final Board",null,age,NextCard);
        else BigCard("Next up","Row "+(nextRow+1),RowRules[nextRow],age,NextCard);
    }
    int introRound=-1;
    string introRoom;
    float introAt=-10;
    void RoundIntro(){
        var s=RoomWeb.Current?.state;
        if(s==null||!state.localRoom)return;
        int round=s.Int("round");
        if(introRoom!=s.Text("code")){introRoom=s.Text("code");introRound=round;}
        if(round!=introRound){introRound=round;if(round>0&&state.phase=="dealt"){introAt=Time.unscaledTime;if(!reduce)CrownPlay("round");}}
        float age=Time.unscaledTime-introAt;
        if(reduce||age<0||age>=2.6f)return;
        float pop=Mathf.Clamp01(age/.3f)*Mathf.Clamp01((2.6f-age)/.5f);
        Fill(new Rect(0,0,844,390),0x060914,0,.72f*pop);
        if(pop<.35f)return;
        Words(new Rect(222,98,400,30),"R  O  U  N  D",24,0xe8d3a2);
        Words(new Rect(222,118,400,170),round.ToString(),Mathf.RoundToInt(150*(1+.15f*(1-Mathf.Clamp01(age/.3f)))),0xf0c65f);
        float line=420*Mathf.Clamp01((age-.1f)/.5f);
        Fill(new Rect(422-line/2,292,line,2),0xe8d3a2,1,pop);
    }

    // You won: shown once a round, over the podium.
    string wonKey;
    float wonAt=-1;
    void WinCard(){
        var s=RoomWeb.Current?.state;
        if(s==null||state.phase!="finished"&&!(state.activity is RevealPacket b&&b.row==4)||playingGuest!=null)return;
        string key=s.Text("code")+":"+s.Int("round"),me=s.Text("meId");
        if(wonKey!=key){
            if(Time.unscaledTime-nextCard<NextCard+.2f)return;
            wonKey=key;wonAt=s.Strings("winners").Contains(me)&&nextCard>0?Time.unscaledTime:-1;
            if(wonAt>0){CrownPlay("final");BurstConfetti();}
        }
        float age=Time.unscaledTime-wonAt;
        if(wonAt<0||age>7)return;
        float pop=Mathf.Clamp01(age/.25f)*Mathf.Clamp01((7-age)/.3f);
        Fill(new Rect(0,0,844,390),0x040714,0,.88f*pop);
        Glow(new Vector2(422,195),235,0xffc04a,.2f*pop);
        var box=new Rect(264,42,316,304);
        Fill(new Rect(box.x-2,box.y-2,box.width+4,box.height+4),0xffd23f,20,pop);Fill(box,0x171d3c,18,pop);
        if(pop<.6f)return;
        Words(new Rect(box.x,box.y+20,316,26),string.Join("\u200a\u2009","YOU WON THE ROUND!".ToCharArray()),16,0xffe3a0);
        for(int k=0;k<18;k++)Turned(k*20+(reduce?0:age*14),new Vector2(422,146),()=>Ray(new Rect(422-9,40,18,106),0xffd35a,.5f));
        Glow(new Vector2(422,146),62,0xffd35a,.3f);
        Portrait(422,146,92,0);
        int wins=s.List("players")?.Find(p=>p.Text("id")==me).Int("wins")??1,prize=s.Map("placeWp").Int(me);
        Words(new Rect(box.x+8,206+2,300,32),wins+(wins==1?" round win":" round wins")+" in this room",21,0xffffff);
        int purse=s.Map("wallet").Int("pts");
        if(prize>0)Words(new Rect(box.x,238,316,24),"+"+prize+" Crowns"+(purse>0?"  ·  "+purse+" to spend":""),13,0xc9c6c0);
        if(WebButton(new Rect(342,277,160,42),"      Open the shop",0xe2c98e,0x1a1407,14,0xffe9b8)){wonAt=-1;OpenShop("av");}
        Pic("Shop",new Rect(357,288,19,19));
        if(Event.current.type==EventType.MouseDown&&age>.4f){wonAt=-1;Event.current.Use();}
    }

    // ---- sound: the web's own recipes, rendered once each ----
    AudioSource crownVoice;
    readonly System.Collections.Generic.Dictionary<string,AudioClip> crownClips=new();
    // Word reactions have recorded voices, as on the web; the rest are its synthesised sounds.
    void ReactionSound(string key){
        string name="voice_"+key;
        if(!crownClips.ContainsKey(name))crownClips[name]=Resources.Load<AudioClip>("Crown/Voices/"+key);
        CrownPlay(spoken&&crownClips[name]?name:"emo_"+key);
    }
    // Include the verdict and the first flip cues in the background sample batch.
    System.Collections.Generic.List<System.Threading.Tasks.Task<(string name,float[] samples)>> strikeSounds;
    void PrepareStrikeSounds(System.Collections.Generic.IEnumerable<string> cues){
        strikeSounds=null;
        if(muted||checkingOptions||privacy.Hidden)return;
        var missing=cues.Distinct().Where(key=>!crownClips.ContainsKey(key)).ToArray();
        if(missing.Length==0)return;
        strikeSounds=missing.Select(key=>Later.Run(()=>(key,CrownSound.Render(key)))).ToList();
    }
    void CollectStrikeSounds(){
        if(strikeSounds==null)return;
        for(int i=strikeSounds.Count-1;i>=0;i--){
            var done=strikeSounds[i];
            if(!done.IsCompleted)continue;
            strikeSounds.RemoveAt(i);
            if(done.IsFaulted){Debug.LogException(done.Exception);continue;}
            if(!crownClips.ContainsKey(done.Result.name))CacheSound(done.Result.name,done.Result.samples);
        }
        if(strikeSounds.Count==0)strikeSounds=null;
    }
    AudioClip CacheSound(string name,float[] data){
        AudioClip clip=null;
        if(data!=null&&data.Length>0){
            clip=AudioClip.Create(name,data.Length,1,CrownSynth.Rate,false);
            clip.SetData(data,0);
        }
        crownClips[name]=clip;
        return clip;
    }
    void CrownPlay(string name){
        if(muted||privacy.Hidden||checkingOptions)return;
        if(BrowserCue(name))return;
        if(!crownClips.TryGetValue(name,out var clip))clip=CacheSound(name,CrownSound.Render(name));
        if(!clip)return;
        if(!crownVoice){crownVoice=gameObject.AddComponent<AudioSource>();crownVoice.playOnAwake=false;crownVoice.spatialBlend=0;}
        crownVoice.PlayOneShot(clip,.7f);
    }
}
#endif
