#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;
// Opening a row on the green table: cards turn one by one while the penalty builds, the attack plays over
// the dimmed table, the verdict card, then the next row's title. CrownGuestStrike.cs holds the timeline.
public sealed partial class PartyTable {
    int tableFrame=-9;
    bool OnTable=>Time.frameCount-tableFrame<=2;
    GuestStrike practiceStrike;
    CrownShowdown practiceShow;
    // The strike belonging to the cards on show, in an online room or in practice.
    GuestStrike Opening(){
        if(state.activity is RevealPacket)return guestStrike;
        if(!(state.activity is CrownShowdown s)||s.board==null)return null;
        if(practiceShow!=s){
            practiceShow=s;s.board.received=Time.unscaledTime;
            practiceStrike=GuestStrike.Bind(new View{names=state.names,reveal=s.board},practiceStrike);
        }
        return practiceStrike;
    }
    RevealPacket TableBoard()=>state.activity as RevealPacket??(Opening()!=null?((CrownShowdown)state.activity).board:null);
    bool PodiumDue(RevealPacket b)=>b.row==4&&state.localRoom&&(Opening()==null||Opening().At(Time.unscaledTime)==GuestStrike.Stage.Done);

    // ---- 3D attacks, filmed on their own and laid over the table ----
    const float StrikePixels=74,StrikeCentre=.2f;
    const int StrikeLayer=28;
    Camera strikeCamera;
    RenderTexture strikeLight,strikePicture;
    Material strikeInk;
    int strikeFrame=-9;
    static bool Solid(string style)=>style=="comet"||style=="fist"||style=="ice"||style=="cannon"||style=="ufo"||style=="swords";
    bool StrikeOnTable=>playingGuest!=null&&OnTable;
    float StrikeSize(int seat)=>StrikeOnTable?Mathf.Clamp(playingGuest.spots[seat].width/CrownSeats.Scale/170,.55f,1):SeatScale;
    Vector3 StrikeAt(int seat){
        if(!StrikeOnTable)return seats[seat].root.position;
        var s=playingGuest.spots[seat];
        // The stage aims .77 above a seat's feet; put that point on the cards.
        return new Vector3((s.x/CrownSeats.Scale-422)/StrikePixels,StrikeCentre+(195-s.y/CrownSeats.Scale)/StrikePixels-.77f*StrikeSize(seat),0);
    }
    void FilmStrike(){
        if(!StrikeOnTable||!Solid(playingGuest.table.style)||reduce||privacy.Hidden)return;
        if(!strikeCamera){
            strikeCamera=new GameObject("Table strike").AddComponent<Camera>();
            strikeCamera.transform.SetParent(transform,false);strikeCamera.enabled=false;
            strikeCamera.clearFlags=CameraClearFlags.SolidColor;strikeCamera.backgroundColor=Color.clear;
            strikeCamera.orthographic=true;strikeCamera.allowHDR=false;strikeCamera.cullingMask=1<<StrikeLayer;
            strikeCamera.nearClipPlane=.1f;strikeCamera.farClipPlane=40;
        }
        if(!strikeLight){
            var deep=SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32;
            strikeLight=new RenderTexture(1266,585,24,deep,RenderTextureReadWrite.Linear);
            strikePicture=new RenderTexture(1266,585,0,deep,RenderTextureReadWrite.Linear);
        }
        if(!strikeInk)strikeInk=new Material(Resources.Load<Shader>("CrownStrikeInk"));
        strikeCamera.targetTexture=strikeLight;
        strikeCamera.aspect=844f/390;
        strikeCamera.orthographicSize=195/StrikePixels;
        strikeCamera.transform.SetPositionAndRotation(new Vector3(0,StrikeCentre,-12),Quaternion.identity);
        stage.StrikeLayer(StrikeLayer);
        strikeCamera.Render();
        Graphics.Blit(strikeLight,strikePicture,strikeInk);
        strikeFrame=Time.frameCount;
    }
    void DropStrike(){
        if(strikeCamera)strikeCamera.targetTexture=null;
        if(strikeLight){strikeLight.Release();Destroy(strikeLight);strikeLight=null;}
        if(strikePicture){strikePicture.Release();Destroy(strikePicture);strikePicture=null;}
    }

    // ---- sound ----
    AudioSource crownSource;
    readonly Dictionary<string,Task<float[]>> crownTakes=new();
    readonly Dictionary<string,AudioClip> crownClips=new();
    GuestStrike scored;
    void SoundOpening(GuestStrike g,float now){
        if(scored!=g){
            // Written off the main thread so the cards never stutter.
            scored=g;
            if(crownClips.Count>70){foreach(var c in crownClips.Values)Destroy(c);crownClips.Clear();}
            foreach(var name in g.Cues(float.NegativeInfinity,float.PositiveInfinity,reduce).Distinct())
                if(!crownClips.ContainsKey(name)&&!crownTakes.ContainsKey(name)){string cue=name;crownTakes[cue]=Task.Run(()=>CrownSound.Render(cue));}
        }
        foreach(var name in crownTakes.Keys.ToArray()){
            var take=crownTakes[name];
            if(!take.IsCompleted)continue;
            crownTakes.Remove(name);
            if(take.IsFaulted||take.Result==null||take.Result.Length==0)continue;
            var clip=AudioClip.Create(name,take.Result.Length,1,CrownSynth.Rate,false);
            clip.SetData(take.Result,0);crownClips[name]=clip;
            break;
        }
        float from=Mathf.Max(g.heard,now-.4f);
        g.heard=now;
        if(!OnTable||privacy.Hidden||muted)return;
        if(!crownSource){crownSource=gameObject.AddComponent<AudioSource>();crownSource.playOnAwake=false;crownSource.spatialBlend=0;}
        foreach(var name in g.Cues(from,now,reduce))if(crownClips.TryGetValue(name,out var clip))crownSource.PlayOneShot(clip);
    }

    // ---- the attack over the table ----
    readonly Dictionary<int,(float x,float foot,float size,bool face)> figures=new();
    static string SceneOf(string style,int tier)=>style switch{
        "shark" or "kraken" or "cannon"=>"Sea","dragon" or "fist"=>"Ember","ice"=>"Snow",
        "katana" or "kitsune" or "ninja"=>"Moon"+Mathf.Clamp(tier,1,3),"thunder" or "wolf"=>"Night",
        "eagle" or "cards" or "swords"=>"Dusk",_=>"Space"};
    static int AccentOf(string style,int tier)=>tier==3?0xcfadff:tier==2?0xff995b:style switch{
        "katana"=>0xffacc8,"ice"=>0x82edff,"shark"=>0x69caff,"kraken"=>0x5af6d6,"ufo"=>0x68ffb6,"wolf"=>0x95e6ff,
        "thunder"=>0xb3adff,"blackhole"=>0xcda1ff,"kitsune"=>0xff99ba,_=>0xffd16b};
    void Figure(int seat){
        if(!figures.TryGetValue(seat,out var f))return;
        if(f.face)Portrait(f.x,f.foot,f.size,seat);else Traveller(seat,f.x,f.foot,f.size);
    }
    void TableStrike(GuestStrike g,float now){
        var show=g.table;
        float age=now-g.start,t=age-show.cascade;
        float fade=Mathf.Clamp01(age/.28f)*Mathf.Clamp01((g.Verdict-now)/.3f);
        int accent=AccentOf(show.style,show.tier);
        if(show.tier>0)Pic("Scene"+SceneOf(show.style,show.tier),new Rect(0,0,844,390),.74f*fade);
        else Fill(new Rect(0,0,844,390),0x04061a,0,.6f*fade);
        foreach(int i in g.leaders){
            if(figures.TryGetValue(i,out var f))Fill(new Rect(f.x-f.size*.5f,(f.face?f.foot:f.foot-f.size*.5f)-f.size*.5f,f.size,f.size),accent,f.size*.5f,.24f*fade);
            Figure(i);
        }
        foreach(int i in g.hits)Figure(i);
        if(Event.current.type==EventType.Repaint){
            if(Solid(show.style)&&strikePicture&&Time.frameCount-strikeFrame<=1)
                GUI.DrawTexture(new Rect(0,0,844,390),strikePicture,ScaleMode.StretchToFill,true);
            var old=GUI.matrix;
            int columns=Math.Min(4,show.cards.Length);
            float pitch=1188f/columns;
            GUI.matrix=old*Matrix4x4.TRS(new Vector3(0,-64/CrownSeats.Scale,0),Quaternion.identity,new Vector3(1/CrownSeats.Scale,1/CrownSeats.Scale,1));
            CrownSeats.table=g.spots;
            try{
                if(show.clash!=null){clashSample=default;DrawClash(show.clash,t-CrownClash.Lead);}
                else if(show.dragon!=null){dragonSample=default;DrawDragons(show.dragon,t);}
                else if(show.eagle!=null){eagleSample=default;DrawEagles(show.eagle,t);}
                else if(show.thunder!=null){thunderSample=default;DrawThunder(show.thunder,t);}
                else if(show.kraken!=null){krakenSample=default;DrawKraken(show.kraken,t);}
                else if(show.tarot!=null){tarotSample=default;DrawTarot(show.tarot,t);}
                else if(show.wolf!=null){wolfSample=default;DrawWolves(show.wolf,t);}
                else if(show.kitsune!=null){foxSample=default;DrawKitsune(show.kitsune,t);}
                else if(show.targets.Length>0){
                    if(show.style=="katana"){bladeSample=default;DrawKatana(show,t,columns,pitch,g.leaders[0]);}
                    else if(show.style=="blackhole"){holeSample=default;DrawBlackHoles(show,t,columns,pitch);}
                    else if(show.style=="ninja"){ninjaSample=default;DrawNinjas(show,t,columns,pitch,g.leaders[0]);}
                    else if(show.style=="shark"){sharkSample=default;DrawSharks(show,t,columns,pitch);}
                    else if(show.style=="meteors"){meteorSample=default;DrawMeteors(show,t,columns,pitch);}
                }
            }finally{CrownSeats.table=null;GUI.matrix=old;}
            foreach(int i in g.hits){
                // The penalty bursts out of the cards it lands on.
                float since=age-show.Contact(i);
                if(since<0||since>1.1f)continue;
                var spot=g.spots[i];
                float pop=1+.5f*Mathf.Pow(1-Mathf.Clamp01(since/.18f),2);
                int size=Mathf.RoundToInt((g.packet.penalty>=4?44:36)*pop);
                var at=new Vector2(spot.x/CrownSeats.Scale,Mathf.Max(70,spot.y/CrownSeats.Scale+44-14*since));
                float a=Mathf.Clamp01((1.1f-since)/.3f);
                Turned(-8,at,()=>Fill(new Rect(at.x-38,at.y-17,76,34),0x3a182b,6,.85f*a));
                if(a>.35f){Words(new Rect(at.x-70,at.y-38,144,80),"×"+g.packet.penalty,size,0x19101e);Words(new Rect(at.x-72,at.y-40,144,80),"×"+g.packet.penalty,size,accent);}
            }
        }
        if(show.tier>0)StrikeTitle(g,accent,Mathf.Clamp01(age/.2f));
        if(WebButton(new Rect(16,342,62,34),"Skip",0x131426,0xffffff,13,0x6a6f86)){g.Skip(now);return;}
    }
    void StrikeTitle(GuestStrike g,int accent,float open){
        string name=CrownShowdown.AttackName(g.table.style,g.table.tier,0).ToUpperInvariant();
        string rank=g.table.tier==3?"III":g.table.tier==2?"II":"I";
        string from=Names(g.leaders,170,12),to=Names(g.hits,300,12);
        float a=Wide(name,13)+10,b=Wide(from,12)+4,c=Wide(to,12)+4,w=24+34+a+14+b+24+c+18,x=422-w/2;
        float half=w/2*open;
        Fill(new Rect(422-half,18,half*2,31),0x15132a,0,.95f);
        Fill(new Rect(422-half,18,half*2,2),accent);Fill(new Rect(422-half,47,half*2,2),accent);
        if(open<1)return;
        Pic("Crest",new Rect(x+18,26,14,15));
        Words(new Rect(x+34,18,22,31),rank,12,accent,TextAnchor.MiddleLeft);x+=58;
        Words(new Rect(x,18,a,31),name,13,accent,TextAnchor.MiddleLeft);x+=a;
        Fill(new Rect(x+3,25,1,17),0xffffff,0,.26f);x+=14;
        Words(new Rect(x,18,b,31),from,12,0xffffff,TextAnchor.MiddleLeft);x+=b;
        Words(new Rect(x,18,20,31),"→",13,0xff9a94);x+=24;
        Words(new Rect(x,18,c,31),to,12,0xff9a94,TextAnchor.MiddleLeft);
    }
    // As many names as fit, then how many more.
    string Names(int[] who,float room,int size){
        string all="";
        for(int i=0;i<who.Length;i++){
            string next=(i>0?all+" + ":"")+state.names[who[i]];
            if(i>0&&Wide(next,size)>room)return all+" +"+(who.Length-i);
            all=next;
        }
        return all;
    }
    // One line, made smaller rather than cut off.
    void Fit(Rect r,string text,int size,int ink,int least=9){
        while(size>least&&Wide(text,size)>r.width)size--;
        if(Wide(text,size)>r.width){
            while(text.Length>4&&Wide(text+"…",size)>r.width)text=text.Substring(0,text.Length-1);
            text+="…";
        }
        Words(r,text,size,ink);
    }

    // ---- the penalty panel while the cards turn ----
    void PenaltyPanel(GuestStrike g,double lag,string[] hand,int row){
        var plan=g.plan;
        int pot=CrownArena.NoPot;
        double since=0;
        foreach(var s in plan.steps)if(s.t<=lag&&s.pot!=CrownArena.NoPot&&s.pot!=pot){pot=s.pot;since=lag-s.t;}
        var spot=CrownArena.Spotlight(plan).FindLast(s=>s.start<=lag);
        bool any=plan.order.Length>0&&spot.start>0&&spot.start<=lag;
        var box=new Rect(row<3?520:536,249,232,123);
        int ink=pot==CrownArena.TiePot?0xa7d4ff:pot>1?0xffb36b:0xe8d3a2;
        Fill(box,ink,14,.55f);Fill(new Rect(box.x+1,box.y+1,box.width-2,box.height-2),0x10392c,13);
        string value=pot==CrownArena.TiePot?"Tie":pot<0?"×?":"×"+pot;
        int big=Mathf.RoundToInt(22*(1+.35f*Mathf.Pow(1-Mathf.Clamp01((float)since/260),2)));
        Words(new Rect(box.x+44,box.y+2,90,28),"P E N A L T Y",10,ink);
        Words(new Rect(box.x+128,box.y-4,66,40),value,big,ink);
        var inner=new Rect(box.x+6,box.y+31,box.width-12,box.height-37);
        bool danger=any&&spot.danger&&!spot.best;
        if(any)Fill(inner,danger?0xff5f55:0xe8d3a2,10,.8f);
        Fill(new Rect(inner.x+1,inner.y+1,inner.width-2,inner.height-2),0x07120e,9,.97f);
        if(!any)return;
        int seat=spot.pid;
        var label=CrownArena.Value(plan.res,seat);
        string tag=spot.best?"★ Strongest!":danger?"In danger!":label?.text??"";
        string name=state.names[seat];
        float nw=Mathf.Min(86,Wide(name,12)+2),tw=tag.Length==0?0:Wide(tag,10)+14,at=inner.center.x-(26+nw+5+tw)/2;
        Portrait(at+11,inner.y+15,22,seat);
        Words(new Rect(at+26,inner.y+4,nw,22),name,12,0xffffff,TextAnchor.MiddleLeft);
        if(tw>0){
            var t=new Rect(at+31+nw,inner.y+6.5f,tw,17);
            Fill(t,spot.best?0xe8d3a2:danger?0xd63c48:0x2b3b36,8.5f);
            Words(t,tag,10,spot.best?0x1a1407:0xffffff);
        }
        int n=hand.Length;
        for(int k=0;k<n;k++)FeltCard(new Rect(inner.center.x+(k-(n-1)*.5f)*40-17.5f,inner.y+30,35,50),hand[k]);
    }

    // ---- verdict and next-row cards ----
    void VerdictCard(GuestStrike g,float now){
        float age=now-g.Verdict,open=reduce?1:Mathf.Clamp01(age/.22f),shut=reduce?1:Mathf.Clamp01((g.Verdict+GuestStrike.Card-now)/.2f);
        float a=Mathf.Min(open,shut);
        Fill(new Rect(0,0,844,390),0x04061a,0,.5f*a);
        if(a<.55f)return;
        bool tie=g.score.tie,you=Array.IndexOf(g.hits,0)>=0;
        var others=g.hits.Where(i=>i!=0).ToArray();
        var p=g.packet;
        string called=p.hits!=null&&p.hits.Length>0?"✓ "+string.Join(", ",p.hits)+" called it!"+(p.coins>0?"  +"+p.coins+" C":""):null;
        string missed=p.misses!=null&&p.misses.Length>0?"✗ "+string.Join(", ",p.misses)+" guessed wrong"+(p.miss>0?"  (−"+p.miss+" C)":""):null;
        int lines=(called!=null?1:0)+(missed!=null?1:0);
        float tall=(you&&others.Length>0?20:0)+206+lines*21,rise=reduce?0:10*(1-open);
        var r=new Rect(422-195,Mathf.Max(8,188-tall/2)+rise,390,tall);
        Fill(new Rect(r.x-3,r.y+6,r.width+6,r.height+4),0,24,.45f);
        Fill(r,you?0xff5a4d:tie?0xa7d4ff:0xff9b94,22);
        Fill(new Rect(r.x+2,r.y+2,r.width-4,r.height-4),you?0x2a0609:0x10142a,20);
        float y=r.y+12;
        Words(new Rect(r.x,y,r.width,26),"R O W   "+(g.Row+1),18,0xe8d3a2);y+=28;
        if(tie){Words(new Rect(r.x,y,r.width,46),"It's a tie!",32,0xffffff,TextAnchor.MiddleCenter,true);y+=62;}
        else if(you){
            Words(new Rect(r.x,y,r.width,46),"YOU LOSE!",36,0xff6b5e,TextAnchor.MiddleCenter,true);y+=48;
            if(others.Length>0){Fit(new Rect(r.x+20,y,r.width-40,18),"along with "+string.Join(", ",others.Select(i=>state.names[i])),13,0xffc2bd);y+=20;}
            y+=10;
        }else{
            Words(new Rect(r.x,y,r.width,16),g.hits.Length>1?"LOSERS":"LOSER",12,0xff9b94);y+=16;
            Fit(new Rect(r.x+18,y,r.width-36,38),string.Join(", ",g.hits.Select(i=>state.names[i])),30,0xffffff,13);y+=42;
        }
        var pill=new Rect(r.center.x-72,y,144,56);
        if(tie){Fill(new Rect(pill.x,pill.y+6,144,40),0x394057,12);Words(new Rect(pill.x,pill.y+6,144,40),"No penalty",15,0xd6dbe8);}
        else{
            float thump=reduce?0:3*Mathf.Pow(1-Mathf.Clamp01((age-.18f)/.25f),2);
            pill=new Rect(pill.x-thump,pill.y-thump,pill.width+2*thump,pill.height+2*thump);
            Fill(pill,0xf0801f,12);Fill(new Rect(pill.x,pill.y,pill.width,pill.height*.55f),0xffb25e,12,.7f);
            Words(new Rect(pill.x+8,pill.y+6,62,pill.height-6),"PENALTY",9,0x2b1300);
            Words(new Rect(pill.x+62,pill.y,pill.width-66,pill.height),"×"+p.penalty,34,0x2b1300);
        }
        y+=63;
        Fit(new Rect(r.x+18,y,r.width-36,20),g.Comment(),13,0xd6dbe8);y+=23;
        if(called!=null){Fit(new Rect(r.x+14,y,r.width-28,18),called,13,0x8ff0b4);y+=21;}
        if(missed!=null)Fit(new Rect(r.x+14,y,r.width-28,18),missed,13,0xffb3bd);
    }
    void NextCard(GuestStrike g,float now){
        float age=now-g.Leave,a=reduce?1:Mathf.Min(Mathf.Clamp01(age/.24f),Mathf.Clamp01((GuestStrike.Title-age)/.24f));
        Fill(new Rect(0,0,844,390),0x04150f,0,.45f*a);
        Fill(new Rect(0,194,844,1),0xe8d3a2,0,.5f*a);
        if(a<.5f)return;
        bool last=g.Row==3;
        var r=new Rect(247,107-8*(1-a),350,178);
        Fill(new Rect(r.x-3,r.y+6,356,182),0,20,.45f);
        Fill(r,0xa08850,18);Fill(new Rect(r.x+1.5f,r.y+1.5f,347,175),0x12162d,16.5f);
        Words(new Rect(r.x,r.y+16,350,20),last?"ALL FOUR ROWS DONE":"N E X T   U P",12,0xe8d3a2);
        string title=last?"Final Board":"Row "+(g.Row+2);
        Words(new Rect(r.x,r.y+42,350,82),title,last?54:72,0xfff1cf);
        Words(new Rect(r.x,r.y+133,350,22),last?"Lowest total wins":RowRules[g.Row+1],14,0xd6dbe8);
    }
    // After the verdict, the left box names who paid.
    void LoserPlate(GuestStrike g,Rect r){
        bool tie=g.score.tie;
        Fill(r,tie?0x26314a:0x4a1626,9);
        if(tie){Words(r,"It's a tie  ·  No penalty",12,0xd6dbe8);return;}
        Portrait(r.x+18,r.center.y,26,g.hits[0]);
        Words(new Rect(r.x+36,r.y+3,110,12),g.hits.Length>1?"LOSERS":"LOSER",8,0xff9b94,TextAnchor.MiddleLeft);
        Words(new Rect(r.x+36,r.y+14,r.width-86,17),Names(g.hits,r.width-90,12),12,0xffffff,TextAnchor.MiddleLeft);
        Fill(new Rect(r.xMax-45,r.y+5,39,r.height-10),0xb8272b,7);
        Words(new Rect(r.xMax-45,r.y+5,39,r.height-10),"×"+g.packet.penalty,14,0xffffff);
    }
    // What the attack left on a loser's card.
    void Scar(GuestStrike g,Rect r,float since){
        string mark=g.table.mark;
        if(mark==null||Event.current.type!=EventType.Repaint)return;
        if(mark=="bitten"){
            int side=CrownSeats.Side(0,1);
            for(int k=0;k<5;k++){float bite=r.width*(.1f+.2f*Mathf.Sin(k*Mathf.PI/4));Fill(new Rect(side>0?r.x-1:r.xMax-bite+1,r.y+r.height*(.33f+k*.1f),bite,r.height*.105f),0x0f3529,2);}
            return;
        }
        if(crownMark!=mark){
            crownMark=mark;
            crownDamage=Resources.Load<Texture2D>("Crown/"+mark+"-ov");crownGlow=Resources.Load<Texture2D>("Crown/"+mark+"-gl");
        }
        if(crownDamage)GUI.DrawTexture(r,crownDamage);
        if(!crownGlow)return;
        var old=GUI.color;GUI.color=new Color(1,1,1,reduce?.55f:.55f+.45f*Mathf.Cos(8*since));
        GUI.DrawTexture(r,crownGlow);GUI.color=old;
    }
}
#endif
