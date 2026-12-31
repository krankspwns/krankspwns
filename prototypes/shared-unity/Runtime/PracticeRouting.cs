using System;

// Shared by the offline player, desktop bridge and integration checks.
public sealed partial class PartyTable {
 [Serializable] public class MapItem {public int actionPlusOne;public float x,y,w,h;public string label;}
 [Serializable] public class View {
    [NonSerialized] public Func<float,bool,(float needle,float progress)> balance;
    [NonSerialized] public object activity;
        [NonSerialized] public int[] champions;
    public string title,phase,detail,secret,game;
    public string editor,editorLabel;
    public string roomActivity,activityKey;
    public int courseSeed;
    public int submitPlusOne,textLimit;
    public void RestoreEditor(View previous){
        if(string.IsNullOrEmpty(editor)||submitPlusOne<=0||submitPlusOne>options.Length||
           textLimit<=0||textLimit>500)return;
        countCodePoints=true;draftLimit=textLimit;draftLabel=editorLabel;
        draft=previous?.editor==editor?previous.draft??"":"";
    }
    [NonSerialized] public string draft,draftLabel;
    [NonSerialized] public int draftLimit=180;
    [NonSerialized] public bool countCodePoints;
    public bool poll,arcade;
    public MapItem[] map;
    public int[] hits;
    public string[] options,actors,names,cards,routes;
    public int[] handActions;
    public int hiddenCount,drawNumber,shuffleAction=-1,sourceSeat=-1,targetSeat=-1;
    public string pairRank,drawNotice;
    public int selected=-1;
    public int active=-1;
    public bool train;
 }
 public delegate View Step(int index);
 static readonly System.Collections.Generic.Dictionary<string,Func<string,Step>> nativeGames=new();
 public static void Register(string game,Func<string,Step> factory)=>nativeGames[game]=factory;
 partial void BindRoomActivity(View next);
 Step local;
 OfflineRoom offline;
 View menu,pending;
 void LocalAction(int index){
    if(index==-3&&menu!=null){
       pending=menu;menu=null;local=null;
       return;
    }
    pending=local(index);
    pending.arcade=menu!=null;
 }
 void OpenOffline(){
    offline=new OfflineRoom();
    pending=offline.Step(-1);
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
       else if(offline!=null)pending=offline.Step(index);
       else return false;
       return true;
 }
}
