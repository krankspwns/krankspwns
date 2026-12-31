using System;
using System.Reflection;
using System.Collections.Generic;

namespace UnityEngine {
    public enum RuntimeInitializeLoadType {BeforeSceneLoad}
    public class RuntimeInitializeOnLoadMethodAttribute : Attribute {
        public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType _) {}
    }
}
public sealed partial class PartyTable {
    static void Main(string[] args){
        foreach(var type in typeof(PartyTable).Assembly.GetTypes())
            foreach(var method in type.GetMethods(BindingFlags.NonPublic|BindingFlags.Static))
                if(method.IsDefined(typeof(UnityEngine.RuntimeInitializeOnLoadMethodAttribute)))
                    method.Invoke(null,null);
        if(args.Length==3&&args[0]=="--rooms"){CheckSocket(args[1],args[2]);return;}
        View Form(string key)=>new View{editor=key,editorLabel="Letter",submitPlusOne=1,textLimit=500,options=new[]{"Send"}};
        var first=Form("one");first.RestoreEditor(null);
        Expect(first.draft==""&&first.draftLimit==500&&first.countCodePoints,"Missing room editor");
        first.draft="private 🚂";
        var poll=Form("one");poll.RestoreEditor(first);
        Expect(poll.draft==first.draft,"Lost draft during poll");
        var other=Form("two");other.RestoreEditor(poll);
        Expect(other.draft=="","Draft exposed after recipient change");
        CheckRoomChallenges();
        CheckSeats();
        // The museum task launcher and the museum match share the Grand Con view.
        foreach(var entry in nativeGames){
            var view=entry.Value(null)(-1);
            Expect(PracticeGuide.Find(view.game)!=null,"Missing practice guide for "+entry.Key);
        }
        int actions=0;
        for(int repeat=0;repeat<24;repeat++){
            var table=new PartyTable();
            table.OpenOffline();
            var seen=new HashSet<string>();
            foreach(int action in Scenario(()=>table.pending,key=>Expect(seen.Add(key),"Duplicate capture"))){
                Expect(table.Dispatch(table.pending,action),"Unexpected desktop fallback");
                actions++;
            }
            Expect(seen.Count==7,"Missing capture");
        }
        Console.WriteLine("24 six-game practice checks passed with "+actions+" actions");
    }
}
