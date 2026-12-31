using System;
using System.Linq;
using System.Collections.Generic;

public sealed partial class GalleryMatch {
    [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
    static void Register()=>PartyTable.Register("gallery",avatar=>new GalleryMatch(avatar).Step);
    sealed class Record {
        public readonly string source,real,fake,altReal,altFake,question;
        public Record(string s,string r,string f,string ar,string af,string q){
            source=s;real=r;fake=f;altReal=ar;altFake=af;question=q;
        }
    }
    sealed class Lot {
        public readonly string id,name,claim,truth,fake;
        public readonly Record[] records;
        public Lot(string i,string n,string c,string t,string f,Record[] r){
            id=i;name=n;claim=c;truth=t;fake=f;records=r;
        }
    }
    readonly string[] names={"You","Ollie","Pip","Sage","Finn","Milo","Jo","Kira","Ray","Kit","Bea","Ash"},actors={"wizard","owl","rabbit","frog","fox","lion","bear","dog","cat","panda","koala","tiger"};
    int[] seats;
    readonly List<string> history=new();
    int page;
    string returnPhase,draft;
    PartyTable.View lastView;
    static string Clean(string text){
        var clean=System.Text.RegularExpressions.Regex.Replace(text,@"[\s\p{Cc}\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+"," ").Trim();
        if(clean.Length>180)clean=clean.Substring(0,180);
        if(clean.Length>0&&char.IsHighSurrogate(clean[clean.Length-1]))clean=clean.Substring(0,clean.Length-1);
        return System.Text.Encoding.UTF8.GetString(System.Text.Encoding.UTF8.GetBytes(clean)).Normalize();
    }
    int Majority=>seats.Length/2+1;
    string Claims=>string.Join("\n",seats.Where(i=>claims[i]!=null).Select(i=>names[i]+"    "+claims[i]));
    readonly List<Action> actions=new();
    readonly string[] claims=new string[12];
    readonly Dictionary<string,int> evidence=new();
    readonly Dictionary<string,string> opposite=new();
    readonly Random rng;
    Lot[] lots;
    int[] ring;
    Record[] docs;
    int number,house,con,changed;
    string audit,phase;
    bool genuine;
    bool[] votes;
    Lot Current=>lots[number];
    string Original(int i)=>genuine?docs[i].real:docs[i].fake;
    string Altered(int i)=>genuine?docs[i].altReal:docs[i].altFake;
    string Received(int i)=>changed==i?Altered(i):Original(i);
    int Signal(string text)=>evidence.TryGetValue(text,out int score)?score:0;
    public GalleryMatch(string avatar,Random random=null,Func<long> clock=null){
        var watch=System.Diagnostics.Stopwatch.StartNew();
        now=clock??(()=>watch.ElapsedMilliseconds);
        if(!string.IsNullOrEmpty(avatar))actors[0]=avatar;
        rng=random??new Random();
        foreach(var r in Catalog.SelectMany(l=>l.records)){
            opposite[r.real]=r.altReal;opposite[r.fake]=r.altFake;
            if(r.real!=r.fake){evidence[r.real]=1;evidence[r.fake]=-1;}
            if(r.altReal!=r.altFake){evidence[r.altReal]=-1;evidence[r.altFake]=1;}
        }
    }
    T Pick<T>(T[] a)=>a[rng.Next(a.Length)];
    T[] Shuffle<T>(IEnumerable<T> source){
        var a=source.ToArray();
        for(int i=a.Length-1;i>0;i--){
            int j=rng.Next(i+1);
            (a[i],a[j])=(a[j],a[i]);
        }
        return a;
    }
    void Start(){
        history.Clear();archive.Clear();number=house=con=0;audit=null;
        ring=Shuffle(seats).Take(seats.Length/3).OrderBy(x=>x).ToArray();
        lots=Shuffle(Catalog);Begin();
    }
    void Begin(){
        docs=Shuffle(Current.records.Take(seats.Length));genuine=rng.Next(2)==0;
        draft="";changed=-1;phase="forging";extended=missed=false;editAfter=0;warning=null;SetClock(30);Array.Clear(claims,0,claims.Length);
        if(ring[number%ring.Length]!=0){
            var targets=seats.Where(i=>!ring.Contains(i)&&Altered(i)!="").ToArray();
            changed=Pick(targets.Length>0?targets:seats.Where(i=>Altered(i)!="").ToArray());
            if(!Timed)Deliver(changed);
        }
    }
    bool Verdict(int i){
        if(ring.Contains(i))return !genuine;
        double score=Signal(Received(i))*2;
        foreach(int j in seats.Where(j=>i!=j&&claims[j]!=null)){
            string quote=evidence.Keys.FirstOrDefault(t=>claims[j].Contains(t));
            score+=quote!=null?Signal(quote):claims[j].EndsWith("REAL.")?.3:claims[j].EndsWith("FAKE.")?-.3:0;
        }
        return score==0?rng.Next(2)==0:score>0;
    }
    void Deliver(int seat){
        changed=seat;phase="discussion";if(Timed)SetClock(DiscussionSeconds);
        for(int i=1;i<seats.Length;i++){
            bool real=Verdict(i);
            string clue=Received(i);
            if(ring.Contains(i)&&Signal(clue)!=(real?1:-1)&&opposite.TryGetValue(clue,out var alt)&&alt!="")clue=alt;
            string text=docs[i].source+": "+clue+" I think "+(real?"REAL.":"FAKE.");
            claims[i]=text.Substring(0,Math.Min(180,text.Length));
        }
    }
    void Vote(bool real){
        votes=seats.Select(i=>i==0?real:Verdict(i)).ToArray();
        int approvals=votes.Count(x=>x);
        bool housePoint=(approvals>=Majority)==genuine;
        if(housePoint)house++;else con++;
        string Choice(int i)=>missed&&i==0?"MISSED":votes[i]?"REAL":"FAKE";
        var ballot=seats.GroupBy(Choice).Select(g=>g.Key+"    "+g.Count()+"    "+string.Join(", ",g.Select(i=>names[i])));
        string summary=(genuine?"REAL":"FAKE")+"    •    Point to "+(housePoint?"House":"Ring")+
            "\n"+(genuine?Current.truth:Current.fake)+
            "\nGroup verdict    "+(approvals>=Majority?"REAL":"FAKE")+"    "+approvals+" approvals, "+Majority+" needed"+
            "\n"+string.Join("\n",ballot)+
            "\n\nChanged clue    "+names[changed]+"    "+docs[changed].source+
            "\nReceived    "+Received(changed)+"\nOriginal    "+Original(changed)+
            "\nThe recipient could belong to either team.";
        history.Add(summary+"\n\nOriginal evidence and claims\n"+
            string.Join("\n\n",seats.Select(i=>names[i]+"   "+docs[i].source+"   "+Original(i)+
                (claims[i]==null?"":"\nClaim    "+claims[i]))));
        archive.Add(new GalleryExhibit(Tile,housePoint?"HOUSE +1":"RING +1",genuine));
        deadline=0;phase="reveal";
    }
    public PartyTable.View Step(int index){
        if(lastView?.draft!=null)draft=index==-2?lastView.draft:Clean(lastView.draft);
        if(index==-1){phase="seats";deadline=0;lastView=null;}
        else if(!Expired()&&index>=0&&index<actions.Count){warning=null;actions[index]();}
        actions.Clear();
        var labels=new List<string>();
        void Add(string label,Action act){labels.Add(label);actions.Add(act);}
        if(phase=="seats"){
            foreach(int n in Enumerable.Range(4,9))Add(n+" players",()=>{seats=Enumerable.Range(0,n).ToArray();Start();});
            Add(PaceLabel,()=>pace=pace==3?-1:pace+1);
            lastView=null;
            return new PartyTable.View{activity=new GalleryExhibit(-1,"THE COLLECTION"),game="gallery",title="GRAND CON    /    GALLERY",phase="Choose a table",
                detail="One document changes in each lot. The House must spot the truth. The Ring wants a wrong verdict. A tie rejects the lot. First team to three wins. Choose Guided for immediate turns or cycle the pace for timed play.",
                actors=actors.Take(4).ToArray(),names=names.Take(4).ToArray(),options=labels.ToArray()};
        }
        var v=new PartyTable.View{game="gallery",title="GRAND CON    /    GALLERY",actors=actors.Take(seats.Length).ToArray(),names=names.Take(seats.Length).ToArray(),
            phase=$"Lot {number+1}    {Current.name}    •    House {house}   Ring {con}"};
        v.secret=ring.Contains(0)?"Ring   /   This lot is "+(genuine?"real":"fake")+". Ring: "+string.Join(", ",ring.Select(i=>names[i]))+"\nForger: "+names[ring[number%ring.Length]]+"\n"+(genuine?Current.truth:Current.fake):
            "House   /   Identify the real lots.";
        if(LivePhase!="forging")v.secret+="\n"+docs[0].source+"   "+Received(0)+"\n"+docs[0].question;
        if(audit!=null)v.secret+="\n"+audit;
        v.activity=new GalleryExhibit(Tile,phase.ToUpperInvariant());
        if(phase=="forging"){
            v.detail=Current.claim+"\nOne clue is being changed. Check your private card.";
            if(ring.Contains(0)){
                foreach(int i in seats.Where(i=>Altered(i)!="")){
                    v.secret+="\n"+names[i]+"   "+docs[i].source+"   "+Original(i)+" → "+Altered(i);
                    if(ring[number%ring.Length]==0&&changed<0)
                        Add(names[i],()=>{if(Timed)changed=i;else Deliver(i);});
                }
                if(changed>=0)v.secret+="\nSealed    "+names[changed];
            }
            if(Timed)v.detail+=" Clues arrive when the timer ends.";
        }else if(phase=="discussion"||phase=="voting"){
            v.detail=Current.claim+"\n"+Majority+" approvals needed\n"+Claims;
            if(phase=="discussion"){
                v.draft=draft;
                v.detail=(Timed?"Post a claim, check a clue or start the vote.":"Write a claim or choose a stance alone.")+"\n"+v.detail;
                if(audit==null)foreach(int i in seats.Skip(1))
                    Add("Audit "+names[i],()=>audit=$"Audit of lot {number+1} • {names[i]}   {docs[i].source}   {Original(i)}");
                foreach(string choice in new[]{"REAL.","FAKE.","Unsure"})
                    Add("Claim "+choice,()=>Claim(choice));
                if(Timed){
                    Add("Start vote",OpenVote);
                    if(!extended)Add("Add 30 seconds",()=>{extended=true;deadline+=30000;});
                }
            }else{
                Add("Vote REAL",()=>Vote(true));Add("Vote FAKE",()=>Vote(false));
                if(!Timed)Add("Edit claim",()=>phase="discussion");
            }
        }else if(phase=="reveal"){
            v.detail=history[number];v.activity=archive[number];
            if(house==3||con==3)Add("Standings",()=>phase="finished");
            else Add("Next lot",()=>{number++;Begin();});
        }else if(phase=="history"){
            v.phase="Lot "+(page+1)+"    /    "+lots[page].name;
            v.detail=history[page];v.activity=archive[page];
            if(page>0)Add("Previous lot",()=>page--);
            if(page+1<history.Count)Add("Next lot",()=>page++);
            Add("Back",()=>phase=returnPhase);
        }else{
            v.activity=new GalleryExhibit(-2,$"HOUSE {house}   RING {con}");
            v.phase=house==3?"HOUSE wins":"RING wins";
            v.detail=string.Join("\n",seats.Select(i=>names[i]+(ring.Contains(i)?"   Ring":"   House")));
            Add("Play again",Start);Add("Change table",()=>phase="seats");
        }
        if(history.Count>0&&phase!="history")Add("Case files",()=>{returnPhase=phase;phase="history";page=history.Count-1;});
        if(phase!="history"&&phase!="finished")v.phase+="    /    "+phase;
        ShowClock(v);v.options=labels.ToArray();lastView=v;return v;
    }
}
