using System;
using System.Linq;
using System.Text.Json;

// Host only the action/view contract. The Unity player is tested separately.
namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public class PartyTable {
    public delegate View Step(int index);
    public static void Register(string key,Func<string,Step> factory){}
    public class MapItem {public float x,y,w,h; public int actionPlusOne; public string label;}
    public sealed class Standing {public int seat,wins,points;public string name;public bool me;}
    public class View {
        [NonSerialized] public Standing[] standings;
        [NonSerialized] public object setup;
    [NonSerialized] public Func<float,bool,(float needle,float progress)> balance;
        public MapItem[] map;
        [NonSerialized] public object activity;
    // Local practice only. The turn owner may be a different player.
    [NonSerialized] public int practiceSeat;
    [NonSerialized] public bool refreshPrivate;
        [NonSerialized] public int[] champions;
        public string game,title,phase,detail,secret,draft,draftLabel;
        public int draftLimit=180;
    [NonSerialized] public bool countCodePoints;
        public bool poll,train,arcade,localRoom,unconfirmedAction;
        public string editor,editorLabel;
        public int submitPlusOne,textLimit,leavePlusOne,goldPlusOne;
    public int fitting;
        public int hiddenCount,drawNumber,shuffleAction=-1,sourceSeat=-1,targetSeat=-1;
        public string pairRank,drawNotice;
        public string[] actors,names,cards,options,routes;
        public int active=-1,selected=-1;
        public int[] handActions,hits;
    }
}
