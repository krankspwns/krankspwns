using System;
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
    const float Verdict=3.2f,NextCard=1.9f,Loose=StrikeSpots.Loose,Merging=1.5f,Fusing=1.98f;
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
    static float OwnFigure(int row){
        int n=CrownArena.Rows[row];float w=CrownArena.HandWidth(row,838,384,true,true);
        return 421.5f-((n-1)*.5f*(w+(n==2?3:4))+w*.5f)-76;
    }
    struct FeltSeat {public float x,y,panel,tall,card,cy,turn;public Vector2 center;public bool tight;}
    static FeltSeat SeatOnFelt(int k,int others,int row){
        int n=CrownArena.Rows[row];
        bool tight=others>6;
        float panel=Mathf.Min(182,(730f-(others-1)*4)/Mathf.Max(1,others));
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
        if(guestStrike.hits.Length>0){length=0;foreach(int seat in guestStrike.hits)length=Mathf.Max(length,fight.Contact(seat)-fight.cascade);length+=1.5f;}
        show.fuse=show.turned+(guestStrike.leaders.Length>1&&guestStrike.hits.Length>0?Fusing:0);show.fought=show.fuse+length;show.done=show.fought+Verdict;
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
        float shown=Mathf.Clamp01((t-rowShow.turned)/.3f)*Mathf.Clamp01((rowShow.fought+.3f-t)/.3f);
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
        float reveal=fight.style=="shark"?.62f*Mathf.Clamp01((age-firstHit)/.42f):
            live?Mathf.Clamp01((age-firstHit)/.42f):Mathf.Clamp01((age-landed-.35f)/.5f);
        float picture=Mathf.Clamp01(age/.3f)*Mathf.Clamp01((rowShow.fought+.3f-t)/.3f)*(1-.8f*reveal);
        var old=GUI.color;
        if(fight.tier>0)Fill(new Rect(0,0,844,390),0x04061a,0,(live?.58f:.8f)*shown);
        if(fight.style!=null){
            string key=fight.style+"-"+fight.tier;
            if(sceneKey!=key||scenePicture is RenderTexture kept&&!kept.IsCreated()){sceneKey=key;scenePicture=ScenePaint(Resources.Load<Texture2D>("Crown/Scenes/"+key));}
            if(scenePicture){
                var screen=new Rect(0,0,844,390);
                if(!live)Fill(screen,0x04061a,0,.6f*picture);
                GUI.color=live?new Color(.53f,.53f,.53f,.66f*picture):new Color(.45f,.45f,.45f,.8f*picture);
                GUI.DrawTexture(screen,scenePicture,ScaleMode.StretchToFill);GUI.color=old;
            }
        }
        // The two sides stand clear of the scene.
        int k=0,others=b.seats.Count(s=>s!=0);
        foreach(int seat in b.seats){
            bool fights=Array.IndexOf(rowShow.strike.hits,seat)>=0||Array.IndexOf(rowShow.strike.leaders,seat)>=0;
            if(seat==0){if(fights&&shown>.5f)Fighter(b,0,t,OwnFigure(rowShow.row),374,96,Accent(fight));continue;}
            var s=SeatOnFelt(k++,others,rowShow.row);
            if(fights&&shown>.5f)Fighter(b,seat,t,s.x,s.y+64,s.panel<70?64:74,Accent(fight));
        }
        Vector2 Head(int seat){if(seat==0)return new Vector2(OwnFigure(rowShow.row),326);int place=0;foreach(int q in b.seats){if(q==0)continue;if(q==seat)break;place++;}var s=SeatOnFelt(place,others,rowShow.row);return new Vector2(s.x,s.y+30);}
        (Vector2,float) Hand(int seat){if(seat==0)return (new Vector2(421.5f,285),62);int place=0;foreach(int q in b.seats){if(q==0)continue;if(q==seat)break;place++;}var s=SeatOnFelt(place,others,rowShow.row);return (s.center,Mathf.Clamp(Mathf.Min(s.panel,s.tall)*.46f,32,74));}
        StrikeAir(fight,.62f*shown);
        Sights(b,t,Head,Hand,Accent(fight));
        if(Event.current.type==EventType.Repaint&&!privacy.Hidden){
            PaintedStrike(fight,age,Hand);
            var matrix=GUI.matrix;
            StrikeSpots.spots=rowShow.strike.spots;
            try{
                GUI.matrix=matrix*Matrix4x4.TRS(new Vector3(422-640*Loose,195-387*Loose,0),Quaternion.identity,new Vector3(Loose,Loose,1));
                if(age>=0)DrawEffects(fight,age,4,297,rowShow.strike.leaders.Length>0?rowShow.strike.leaders[0]:0,age);
            }finally{StrikeSpots.spots=null;GUI.matrix=matrix;GUI.color=old;}
        }
        if(live&&!reduce&&!privacy.Hidden&&Event.current.type==EventType.Repaint){
            foreach(int seat in fight.targets){
                float since=age-Impact(seat);
                if(since>=0&&since<1.78f)CreatureHit(Hand(seat).Item1,since,fight);
            }
        }
        if(t<rowShow.fuse){
            float since=t-rowShow.turned;
            if(since<Merging)Fusion(b,since/Merging);
            FusedName(fight,(since-Merging+.35f)/(Fusing-Merging+.35f));
        }
        // Title: rank, attack, and who strikes whom.
        string Names(int[] who)=>string.Join(" & ",who.Select(i=>state.names[i]));
        string title=fight.tier==0?"DEAD HEAT!":CrownShowdown.AttackName(fight.style,fight.tier,language.index).ToUpperInvariant();
        string rank=fight.tier==0?"":new[]{"I","II","III"}[fight.tier-1];
        string from=Names(rowShow.strike.leaders),to=Names(rowShow.strike.hits);
        float a=LeanWide(title,15)+10,f=fight.tier==0?0:Wide(from,14)+8,g=fight.tier==0?0:Mathf.Min(430,Wide(to,14)+8);
        float w=a+(fight.tier==0?34:f+g+98),x=422-w/2;
        Fill(new Rect(x,17,w,29),0x0a0c20,0,.9f*shown);
        int gold=Accent(fight);
        Fill(new Rect(x,16,w,1.6f),gold,0,shown);Fill(new Rect(x,45,w,1.6f),gold,0,shown);
        if(shown<.4f)return;
        float at=x+12;
        if(fight.tier>0){Pic("Crest",new Rect(at,23,14,15));Words(new Rect(at+15,17,22,29),rank,12,gold);at+=37;}
        Leaning(new Rect(at,17,a,29),title,15,gold);at+=a;
        if(fight.tier>0){
            Fill(new Rect(at,23,1,17),0xffffff,0,.3f);at+=6;
            Words(new Rect(at,17,f+4,29),from,14,0xffffff);at+=f+4;
            Words(new Rect(at,17,20,29),"→",15,0xff9b94);at+=20;
            Words(new Rect(at,17,g+4,29),to,14,0xff9b94);
        }
    }
    // The name the joined winners strike under.
    void FusedName(CrownShowdown fight,float k){
        if(k<=0||k>=1)return;
        var leaders=rowShow.strike.leaders;bool three=leaders.Length>2;
        float pop=Mathf.Clamp01(k/.16f)*Mathf.Clamp01((1-k)/.16f),size=.8f+.2f*Mathf.Clamp01(k/.16f);
        int light=three?0xc9a6ff:0xffcf7a;
        string name=CrownShowdown.AttackName(fight.style,fight.tier,language.index),kind=three?"APEX · ×3+ FUSION":"EVOLVED · ×2 FUSION",who=string.Join(" & ",leaders.Take(3).Select(i=>state.names[i]));
        float w=Mathf.Max(190,Mathf.Max(Wide(name,25),Wide(who,13))+48);
        var mid=new Vector2(422,172);int tint=FuseInk(fight.style,three);
        Glow(mid,170,tint,.34f*pop);
        float wide=Mathf.Pow(k,.5f);
        Ring(mid,(three?170:125)*wide,three?6:4.5f,light,.9f*(1-k));Ring(mid,(three?105:78)*wide,2.5f,0xffffff,.8f*(1-k));
        if(three)Ring(mid,210*wide,3.5f,0x82e1ff,.8f*(1-k));
        // Lightning leaves the merge and dies before the name does.
        if(!reduce&&k<.5f)for(int i=0;i<(three?5:3);i++){
            float a=i*Mathf.PI*2/(three?5:3)+.35f;
            Jag(mid,mid+new Vector2(Mathf.Cos(a)*230,Mathf.Sin(a)*150),i*7+(int)(k*16),three?0xd7afff:tint,Mathf.Clamp01((.5f-k)*4));
        }
        var saved=GUI.matrix;
        GUI.matrix=saved*Matrix4x4.TRS(new Vector3(422,172,0),Quaternion.identity,new Vector3(size,size,1))*Matrix4x4.Translate(new Vector3(-422,-172,0));
        var box=new Rect(422-w/2,112,w,120);
        Fill(new Rect(box.x-1.5f,box.y-1.5f,w+3,123),light,15,pop);Fill(box,three?0x4b2a86:0xa8452c,14,.94f*pop);Fill(new Rect(box.x,box.y,w,52),0xffffff,14,.07f*pop);
        if(pop>.5f){
            int n=Mathf.Min(3,leaders.Length);
            for(int i=0;i<n;i++){float x=422+(i-(n-1)*.5f)*42;Portrait(x,136,28,leaders[i]);if(i<n-1)Words(new Rect(x+13,126,16,20),"+",13,0xffffff);}
            Words(new Rect(box.x,154,w,18),who,13,0xffffff);
            Words(new Rect(box.x,171,w,16),kind,10,0xffe3a0);
            Words(new Rect(box.x,186,w,38),name,25,0xffffff);
        }
        GUI.matrix=saved;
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
    void Core(Vector2 c,float core,float k,bool three){
        if(core<=.02f)return;
        int tint=FuseInk(rowShow.strike.show.style,three);float r=(34+86*core)*(three?1.24f:1.04f),turn=reduce?0:k*(60+k*260);
        Glow(c,r*1.5f,tint,.75f*core);Glow(c,r*1.05f,three?0x73e1ff:0xff4123,.5f*core);Glow(c,r*.8f,three?0xd291ff:0xffc346,.8f*core);Glow(c,r*.5f,0xfffff5,.95f*core);
        Ring(c,r*.72f,1.5f,0xffffff,.8f*core);
        for(int q=0;q<2;q++)for(int i=0;i<4;i++)Turned(turn*.55f+q*45+i*90,c,()=>Fill(new Rect(c.x-r*.66f,c.y-r*.66f,r*1.32f,1.6f),0xffffff,0,.55f*core));
        void Dashes(float radius,float angle,float width,int ink,int count){for(int i=0;i<count;i++)Turned(angle+i*360f/count,c,()=>Fill(new Rect(c.x-radius*1.9f/count,c.y-radius,radius*3.8f/count,width),ink,width/2,.85f*core));}
        Dashes(r*.96f,turn,three?3.5f:2.6f,three?0xe2c8ff:0xffd27a,24);
        if(three)Dashes(r*1.28f,-turn*1.2f,2.4f,0x8cebff,34);
    }
    // A jagged bolt from a to b: a soft coloured path with a white wire in it.
    void Jag(Vector2 a,Vector2 b,int seed,int ink,float alpha){
        var from=a;var along=(b-a);var side=new Vector2(-along.y,along.x).normalized;
        for(int i=1;i<=7;i++){
            float off=i==7?0:Mathf.Repeat(Mathf.Sin(seed*12.9898f+i*78.233f)*43758.5453f,1)*34-17;
            var to=a+along*i/7f+side*off;var d=to-from;var at=from;
            Turned(Mathf.Atan2(d.y,d.x)*Mathf.Rad2Deg,at,()=>{Fill(new Rect(at.x,at.y-3.5f,d.magnitude+1,7),ink,3.5f,.4f*alpha);Fill(new Rect(at.x,at.y-1.2f,d.magnitude+1,2.4f),0xffffff,1.2f,alpha);});
            from=to;
        }
    }
    void Fusion(RevealPacket b,float k){
        var leaders=rowShow.strike.leaders;
        int count=Mathf.Min(3,leaders.Length),row=rowShow.row,n=CrownArena.Rows[row],first=CrownArena.Start(row);
        bool three=count>2;
        int edge=three?0xb07bff:0xffb04a,light=three?0xc9a6ff:0xffcf7a;
        var middle=new Vector2(422,168);
        float merge=Mathf.Clamp01((k-.48f)/.52f),rise=1-Mathf.Pow(1-Mathf.Clamp01(k/.16f),3),burst=Mathf.Clamp01((k-.72f)/.28f);
        Core(middle,Mathf.Min(1,Mathf.Pow(k,1.15f)*1.12f),k,three);
        int others=b.seats.Count(s=>s!=0),j=0,slot=0;
        var homes=new System.Collections.Generic.Dictionary<int,Vector2>{[0]=new Vector2(421,285)};
        foreach(int seat in b.seats)if(seat!=0)homes[seat]=SeatOnFelt(j++,others,row).center;
        // Each joined player's own small creature spirals in with them, behind the plates.
        string kind=rowShow.strike.show.style;
        float spirit=(.64f+.34f*Mathf.Sin(k*Mathf.PI*.85f))*(1-Mathf.Max(0,k-.84f)/.16f);
        if(spirit>.05f&&!reduce&&Event.current.type==EventType.Repaint&&kind is "dragon" or "kitsune" or "wolf" or "eagle" or "kraken" or "shark" or "ninja"){
            float clock=Time.realtimeSinceStartup*1000%600000,size=spirit*(kind is "dragon" or "kraken"?.31f:.39f);int place=0;
            foreach(int seat in leaders.Take(3).OrderBy(seat=>homes[seat].x)){
                float start=(three?new[]{205f,-25f,90f}[place]:place==0?180:0)*Mathf.Deg2Rad;place++;
                Vector2 Orbit(float q){
                    float a=start+.55f+Mathf.Pow(q,1.65f)*(three?9.8f:7.8f),far=(three?121:101)*Mathf.Pow(1-q,1.12f),e=Mathf.Min(1,q*2.3f);
                    return Vector2.Lerp(homes[seat],middle+new Vector2(Mathf.Cos(a)*far,Mathf.Sin(a)*far*.78f),e*e*(3-2*e));
                }
                var here=Orbit(k);var step=here-Orbit(Mathf.Max(0,k-.012f));float heading=Mathf.Atan2(step.y,step.x);
                Creature(kind,rowShow.strike.show.tier,new BeastState{t=clock,stride=clock*.015,flap=clock*.013,bite=.35,rise=1,reach=.5,x=70,y=4},
                    here.x,here.y,heading,size,Mathf.Cos(heading)<0?-size:size,1);
            }
        }
        foreach(int seat in leaders.Take(3).OrderBy(seat=>homes[seat].x)){
            float angle=(three?new[]{205f,-25f,90f}[slot]:slot==0?180:0)*Mathf.Deg2Rad;slot++;
            float spin=angle+Mathf.Pow(merge,1.72f)*(three?6.6f:5.4f),far=(three?150:138)*Mathf.Pow(1-merge,1.38f);
            var goal=middle+new Vector2(Mathf.Cos(spin)*far,Mathf.Sin(spin)*far*(three?.55f:.86f));
            var p=Vector2.Lerp(homes[seat],goal,rise);
            float size=merge>.78f?Mathf.Max(.12f,1-(merge-.78f)/.22f):1,turn=merge*(three?28:20)*(slot==1?-1:1);
            if(merge>.97f)continue;
            Glow(p,70,light,.3f*rise);
            var saved=GUI.matrix;
            GUI.matrix=saved*Matrix4x4.TRS(p,Quaternion.Euler(0,0,turn),new Vector3(size*(.35f+.65f*rise),size*(.35f+.65f*rise),1))*Matrix4x4.Translate(-p);
            int mine=Array.IndexOf(b.seats,seat);
            float wide=54+Mathf.Max(Wide(state.names[seat],12),n*25)+10;
            var plate=new Rect(p.x-wide/2,p.y-25,wide,50);
            Fill(plate,edge,12);Fill(new Rect(plate.x+1.5f,plate.y+1.5f,wide-3,47),0x17102a,11);
            Portrait(plate.x+27,p.y,36,seat);
            Words(new Rect(plate.x+49,plate.y+4,wide-53,18),state.names[seat],12,0xffffff,TextAnchor.MiddleLeft);
            for(int c=0;c<n;c++){
                string code=Played(mine,c,b.faces[7*mine+first+c],1e9);
                bool wild=code[0]=='*';if(wild)code=code.Substring(1);
                var (rank,suit)=CardArt.Decode(code,false);
                var chip=new Rect(plate.x+49+c*25,plate.y+25,23,17);
                Fill(chip,0xf7f8f6,4);
                int ink=wild?0x7b3fd0:SuitInk(suit,0xc43347,0x161a27);
                Words(new Rect(chip.x-1,chip.y,16,17),rank,10,ink);
                var pip=Mark(suit);if(pip){var old=GUI.color;GUI.color=Paint(ink);GUI.DrawTexture(new Rect(chip.x+13,chip.y+5,7,7),pip);GUI.color=old;}
            }
            GUI.matrix=saved;
        }
        float badge=merge>.8f?Mathf.Max(0,1-(merge-.8f)/.2f):rise;
        if(badge>.1f){
            float r=19*badge*(1+.25f*merge);
            Ring(middle,r+2,3,0xffffff,.9f);Fill(new Rect(middle.x-r,middle.y-r,r*2,r*2),three?0x6d3bd1:0xe98a22,r);
            if(badge>.5f)Words(new Rect(middle.x-24,middle.y-14,48,28),"×"+leaders.Length,16,0xffffff);
        }
        if(burst>0){Glow(middle,40+burst*60,0xffffff,.8f*Mathf.Sin(burst*Mathf.PI*.75f));Ring(middle,40+burst*150,4*(1-burst)+1,light,1-burst);}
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
        if(!crownClips.TryGetValue(name,out var clip))clip=CacheSound(name,CrownSound.Render(name));
        if(!clip)return;
        if(!crownVoice){crownVoice=gameObject.AddComponent<AudioSource>();crownVoice.playOnAwake=false;crownVoice.spatialBlend=0;}
        crownVoice.PlayOneShot(clip,.7f);
    }
}
#endif
