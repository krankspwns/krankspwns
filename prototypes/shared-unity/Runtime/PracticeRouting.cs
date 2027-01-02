using System;

// Shared by the offline player, desktop bridge and integration checks.
public sealed partial class PartyTable {
 [Serializable] public class MapItem {public int actionPlusOne;public float x,y,w,h;public string label;}
 public sealed class Standing {public int seat,wins,points;public string name;public bool me;}
 [Serializable] public partial class View {
    [NonSerialized] public Func<float,bool,(float needle,float progress)> balance;
    [NonSerialized] public object activity;
    // Local practice only. The turn owner may be a different player.
    [NonSerialized] public int practiceSeat;
    [NonSerialized] public bool refreshPrivate;
        [NonSerialized] public int[] champions;
    public string title,phase,detail,secret,game;
    // Localized copies belong to this exact view. Preserve later additions
    // such as letters, and discard the copy if a different panel takes over.
    [NonSerialized] string privateSource,privateZh,privateTw;
    internal void SetPrivateCopy(string zh,string tw){
        privateSource=secret;privateZh=zh;privateTw=tw;
    }
    internal string PrivateText(int language){
        string copy=language==1?privateZh:language==2?privateTw:null;
        if(copy==null||string.IsNullOrEmpty(privateSource)||secret==null||
           !secret.StartsWith(privateSource,StringComparison.Ordinal))return secret;
        return secret.Length==privateSource.Length?copy:copy+secret.Substring(privateSource.Length);
    }
    public string editor,editorLabel;
    public string roomActivity,activityKey;
    public int courseSeed;
    public int submitPlusOne,textLimit,leavePlusOne;
    // The option drawn in gold: 0 for the last one, -1 for none.
    public int goldPlusOne;
    // Final places, best first. Seat is the place in names, or -1 for someone who left.
    [NonSerialized] public Standing[] standings;
    // A game's own setup screen. Joker Bomb's is a BombSetup.
    [NonSerialized] public object setup;
    public void RestoreEditor(View previous){
        if(string.IsNullOrEmpty(editor)||submitPlusOne<=0||submitPlusOne>options.Length||
           textLimit<=0||textLimit>500)return;
        countCodePoints=true;draftLimit=textLimit;draftLabel=editorLabel;
        draft=previous?.editor==editor?previous.draft??"":
            (editor=="crown-create"||editor=="train-create")&&names?.Length>0?names[0]:"";
    }
    [NonSerialized] public string draft,draftLabel;
    [NonSerialized] public int draftLimit=180;
    [NonSerialized] public bool countCodePoints;
    public bool poll,arcade,localRoom,unconfirmedAction;
    public MapItem[] map;
    public int[] hits;
    public string[] options,actors,names,cards,routes;
    public int[] handActions;
    public int fitting;
    public int hiddenCount,drawNumber,shuffleAction=-1,sourceSeat=-1,targetSeat=-1;
    public string pairRank,drawNotice;
    public int selected=-1;
    public int active=-1;
    public bool train;
 }
 // Keep a room action independent of its position as options change on polls.
 sealed class LeavePrompt {
    string game,phase;
    bool roomAction;
    public bool Open=>game!=null;
    public void Cancel()=>game=null;
    static bool HasLeave(View v)=>v.leavePlusOne>0&&v.leavePlusOne<=v.options.Length;
    public bool Begin(View v,int index){
       if(Open||v?.arcade!=true||string.IsNullOrEmpty(v.game)||v.game=="arcade")return false;
       if(index!=-3&&(index<0||!HasLeave(v)||index!=v.leavePlusOne-1))return false;
       game=v.game;phase=v.phase;roomAction=index!=-3;
       return true;
    }
    public bool Valid(View v)=>Open&&v?.arcade==true&&game==v.game&&
       (!roomAction||phase==v.phase&&HasLeave(v));
    public bool Confirm(View v,out int index){
       bool ok=Valid(v);
       index=ok&&roomAction?v.leavePlusOne-1:-3;
       Cancel();
       return ok;
    }
 }
 readonly LeavePrompt leave=new();
 public delegate View Step(int index);
 static readonly System.Collections.Generic.Dictionary<string,Func<string,Step>> nativeGames=new();
 public static void Register(string game,Func<string,Step> factory)=>nativeGames[game]=factory;
 partial void BindRoomActivity(View next);
 partial void BindCrownRoom(View next);
 Step local;
 OfflineRoom offline;
 View menu,pending;
 int PracticeAccessory(View view){
    if(offline==null||view==null||view.localRoom||view.fitting!=0||view.actors==null||view.actors.Length==0)return -1;
    if(view.game!="arcade"&&(menu==null||local==null))return -1;
    int seat=view.practiceSeat;
    if(seat<0||seat>=view.actors.Length)return -1;
    return offline.AccessoryFor(view.actors[seat]);
 }
 void LocalAction(int index){
    if(index==-3&&menu!=null){
       pending=menu;menu=null;local=null;
       return;
    }
    pending=local(index);
    pending.arcade=menu!=null;
 }
 string socketPath;
 LocalSeat seat;
 void HomeOptions(){
    if(socketPath==null||pending.routes==null)return;
    int n=pending.options.Length;
    Array.Resize(ref pending.options,n+1);
    pending.options[n]="Local rooms";
    pending.detail="Playing as "+pending.actors[0]+". Choose practice or join a local room on this Mac.";
 }
 void ExitSeat(bool failed){
    seat?.Dispose();seat=null;
    pending=offline.Step(-1);HomeOptions();
    if(failed)pending.detail="Local room unavailable. Practice is still available.";
 }
 bool RouteSeat(View current,int index,Func<int,string> encode){
    if(seat==null){
        if(socketPath==null||current?.routes==null||index!=current.options.Length-1)return false;
        try{seat=new LocalSeat(socketPath);}
        catch(Exception){ExitSeat(true);return true;}
        seat.Send(offline.RoomHello);
        return true;
    }
    if(index==-3)ExitSeat(false);
    else seat.Send(encode(index));
    return true;
 }
 void ReadSeat(Func<string,View> decode,bool expired){
    if(seat==null)return;
    if(!seat.Read(out string line)){
        if(expired)ExitSeat(true);
        return;
    }
    try{
        var next=line==null?null:decode(line);
        if(next?.options==null||next.names==null||next.actors==null||next.actors.Length!=next.names.Length||
           next.names.Length<1||next.names.Length>12||
           !(next.game=="arcade"||next.game=="last-train"||next.game=="crown-clash")){
            ExitSeat(true);return;
        }
        next.arcade=true;
        next.unconfirmedAction=seat.UnconfirmedAction;
        next.routes=null;
        pending=next;
    }catch(Exception){ExitSeat(true);}
 }
 void OpenOffline(string path=null,string portrait=null){
    socketPath=LocalSeat.Supported(path)?path:null;
    offline=new OfflineRoom(Array.Empty<string>(),portrait);
    pending=offline.Step(-1);HomeOptions();
    foreach(var route in pending.routes)if(!nativeGames.ContainsKey(route))
       throw new InvalidOperationException("Missing practice module: "+route);
 }
 bool Dispatch(View state,int index){
       if(local==null&&index>=0&&state?.routes!=null&&index<state.routes.Length&&
          nativeGames.TryGetValue(state.routes[index],out var factory)){
          menu=state;
          local=factory(menu.actors[0]);
          index=-1;
       }
       if(local!=null)LocalAction(index);
       else if(offline!=null){pending=offline.Step(index);HomeOptions();}
       else return false;
       return true;
 }
}
