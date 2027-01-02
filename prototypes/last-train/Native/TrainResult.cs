#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using J=System.Collections.Generic.Dictionary<string,object>;

// A private result opens once, the moment it arrives: a check, a sighting, footsteps, a lock, or a ghost's whisper.
// While people walk the lounge at dawn it is a short note instead, so it never stops anyone walking.
public sealed partial class PartyTable {
    const string ResultSheet="Your private result",SignalSheet="Signal Stop";
    static readonly string[] NightResults={"check","watch","glimpse","manifest","check-blocked","watch-blocked","glimpse-blocked","manifest-blocked"},
        DawnResults={"footsteps","lock","clue","post","post-blocked","sleep","ghostWhisper"};
    readonly HashSet<string> resultsRead=new();object resultNow;string resultRoom;
    static string ResultKey(J s,object r)=>s.Text("code")+"/"+s.Int("match")+"/"+r.Int("round")+"/"+r.Text("type")+"/"+r.Text("time")+r.Text("from");
    string ResultText(J s,object r){
        string N(string id)=>WhoIs(s,id);string type=r.Text("type"),who=N(r.Text("targetId"));
        return type switch{
            "check"=>r.Flag("dust")?(r.Text("alignment")=="bad"?"Bomb residue detected on their equipment.":"No bomb residue detected on their equipment."):"Their exact role stays secret.",
            "watch"=>"This shows the attack target. It does not reveal healing or poison.",
            "glimpse"=>"Faces in the corridor. You saw one of them sneaking out, but not which.",
            "manifest"=>r.Flag("walked")?"They left their cabin tonight.":"They stayed in their cabin tonight.",
            "clue"=>"You found this in a lost suitcase. It is true.",
            "sleep"=>"Someone gave you a sleeping pill. Your power did nothing tonight, but you were safe from the attack.",
            "post"=>r.Strings("ids").Length==0?"Nobody came to "+who+"’s door.":"These travellers came to "+who+"’s door.",
            "lock"=>"Only a Careful Passenger can lock their door.",
            "footsteps"=>"It could be a Saboteur, or a good traveller on a night job.",
            "ghostWhisper"=>"Ghosts can be wrong, and a Saboteur ghost may lie.",
            _=>"No result was revealed tonight."};
    }
    string ResultHead(J s,object r){
        string N(string id)=>WhoIs(s,id);string type=r.Text("type");
        return type switch{
            "check" or "manifest"=>N(r.Text("targetId")),"watch"=>r.Text("targetId")==null?"Nobody was targeted.":N(r.Text("targetId")),
            "glimpse"=>r.Strings("ids").Length>2?"One of these three is a Saboteur.":"One of these two is a Saboteur.",
            "clue"=>N(r.Text("targetId"))+" is not the "+RoleTitle(r.Text("role"))+".","sleep"=>"A sleeping pill.","post"=>"Your door watch",
            "lock"=>"A lock clicked next door.","footsteps"=>"Footsteps in the night.","ghostWhisper"=>N(r.Text("from"))+"’s ghost whispers:",_=>"Your power was blocked."};
    }
    static string[] FacesIn(J s,object r)=>r.Text("type") switch{
        "glimpse" or "post"=>r.Strings("ids"),
        "ghostWhisper"=>new[]{r.Text("from"),r.Text("aboutId")}.Where(i=>i!=null).ToArray(),
        "footsteps"=>s.List("players").Where(p=>Near(r,"from").Contains(p.Int("seat"))).Select(p=>p.Text("id")).ToArray(),
        "lock"=>s.List("players").Where(p=>Near(r,"near").Contains(p.Int("seat"))).Select(p=>p.Text("id")).ToArray(),
        _=>r.Text("targetId")==null?Array.Empty<string>():new[]{r.Text("targetId")}};
    static int[] Near(object r,string key)=>(r.List(key)??new List<object>()).Select(v=>Convert.ToInt32(v)).ToArray();
    void WatchResults(J s){
        if(Event.current.type!=EventType.Repaint)return;
        string room=s.Text("code")+"/"+s.Int("match"),phase=s.Text("phase");var reports=s.Map("me").List("reports");
        if(reports==null)return;
        // Coming back to a journey does not open old results again.
        if(resultRoom!=room){resultRoom=room;resultNow=null;resultsRead.Clear();foreach(var r in reports)if(r.Int("round")<s.Int("round"))resultsRead.Add(ResultKey(s,r));}
        if(s.Flag("paused")||privateOpen)return;
        if(resultNow!=null){if(sheet==null)ShowSheet(ResultSheet);return;}
        if(!(phase is "night" or "gathering" or "morning" or "discussion"))return;
        var next=reports.FirstOrDefault(r=>r.Int("round")==s.Int("round")&&!resultsRead.Contains(ResultKey(s,r))&&(NightResults.Contains(r.Text("type"))||phase!="night"&&DawnResults.Contains(r.Text("type"))));
        if(next==null||sheet!=null)return;
        resultsRead.Add(ResultKey(s,next));
        if(next.Text("type")=="footsteps")TrainPlay("nightStep");
        if(s.Flag("openFloor")&&phase!="night"){
            string verdict=next.Text("type") switch{"check"=>next.Text("alignment")=="bad"?" · BAD":" · GOOD","manifest"=>next.Flag("walked")?" · WALKED":" · STAYED IN","ghostWhisper"=>" “"+next.Text("word")+"”"+(next.Text("aboutId")!=null?" · "+WhoIs(s,next.Text("aboutId")):""),_=>""};
            string names=next.Text("type") is "glimpse" or "post" or "lock" or "footsteps"?string.Join(" · ",FacesIn(s,next).Select(i=>WhoIs(s,i))):"";
            toasts.Add((Time.unscaledTime+8,Say(ResultHead(s,next))+verdict,names.Length>0?names:Say(ResultText(s,next))));
            return;
        }
        if(phase!="discussion"){resultNow=next;ShowSheet(ResultSheet);}
    }
    bool ResultSheets(string current){
        if(current==SignalSheet){
            if(SheetFrame(new Rect(222,92,400,206),SignalSheet))return true;
            Glass(new Rect(246,160,72,72),3);Icon(new Rect(258,172,48,48),BOLT);
            Bold(new Rect(336,154,264,18),"CALLED LAST NIGHT",11,0xf0c878,TextAnchor.MiddleLeft);
            Passage(new Rect(336,176,264,70),Say("If today’s vote ties, nobody leaves the train and there is no re-vote."),14,0xe3e8f0);
            if(WebButton(new Rect(336,246,264,38),"Got It",0x8a6420,Ice,14,0xffdf9c))sheet=null;
            return true;
        }
        if(current!=ResultSheet)return false;
        var s=Room;var r=resultNow;if(s==null||r==null){sheet=null;resultNow=null;return true;}
        if(SheetFrame(new Rect(192,26,460,338),ResultSheet)){resultNow=null;return true;}
        string type=r.Text("type");bool heard=type is "lock" or "footsteps";
        Bold(new Rect(212,74,420,16),type=="ghostWhisper"?"A WHISPER FROM BEYOND":heard?"ONLY YOU HEARD THIS":"FOR YOUR EYES ONLY",10,0xf0c878);
        var faces=FacesIn(s,r);float step=Mathf.Min(92,400f/Mathf.Max(1,faces.Length)),x=422-step*(faces.Length-1)/2f;
        if(faces.Length==0){Glass(new Rect(392,98,60,60),3);Icon(new Rect(402,108,40,40),type=="sleep"?KIT:CROSS);}
        foreach(string id in faces){FaceOf(x,126,58,id);if(faces.Length>1||heard)Bold(new Rect(x-step/2,157,step,18),WhoIs(s,id),12);x+=step;}
        Bold(new Rect(206,178,432,28),ResultHead(s,r),19,0xfff3d6);
        var (verdict,ink)=type switch{"check"=>r.Text("alignment")=="bad"?("BAD",0xff8fa3):("GOOD",0x8ff5c4),"manifest"=>r.Flag("walked")?("WALKED",0xffc27a):("STAYED IN",0x8ff5c4),"watch" when r.Text("targetId")!=null=>("ATTACK TARGET",0xff8fa3),"ghostWhisper"=>(r.Text("word"),0xcfc8ff),_=>(null,0)};
        float y=208;if(verdict!=null){Bold(new Rect(206,y,432,38),verdict,27,ink,TextAnchor.MiddleCenter,true);y+=40;}
        string text=Say(ResultText(s,r));float tall=Tall(text,13,380);Passage(new Rect(232,y+4,380,tall),text,13,0xd3dae5);
        float left=212,w=420;
        if(type=="footsteps"&&state.notebook!=null){
            var seats=faces.Select(PlaceOf).Where(i=>i>0).ToArray();bool tagged=seats.All(i=>state.notebook.Person(i).path);
            if(WebButton(new Rect(212,310,206,42),tagged?"Tagged As Walk Path":"Tag These Cabins",tagged?0x1f5a4c:0x29405e,Ice,14)&&!tagged)foreach(int i in seats)state.notebook.Person(i).path=true;
            left=426;w=206;
        }
        if(WebButton(new Rect(left,310,w,42),"Got It",0x8a6420,Ice,15,0xffdf9c)){resultNow=null;sheet=null;}
        return true;
    }
}
#endif
