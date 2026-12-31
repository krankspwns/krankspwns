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
    static void Main(){
        foreach(var type in typeof(PartyTable).Assembly.GetTypes())
            foreach(var method in type.GetMethods(BindingFlags.NonPublic|BindingFlags.Static))
                if(method.IsDefined(typeof(UnityEngine.RuntimeInitializeOnLoadMethodAttribute)))
                    method.Invoke(null,null);
        CheckSeats();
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
