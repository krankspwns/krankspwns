using System;
using System.Linq;
using System.Collections.Generic;

class CollectionCheck {
    static void Check(bool ok){if(!ok)throw new Exception("Offline collection mismatch");}
    static void Main(){
        DisplayChecks.Run();
        MotionChecks.Run();
        var room=new OfflineRoom();
        var home=room.Step(-1);
        var all=new HashSet<string>();
        string equipped=home.actors[0];
        Check(home.routes.Length==6&&home.routes.Distinct().Count()==6);
        for(int group=0;group<3;group++){
            var view=room.Step(6+group);
            int offset=group==0?4:3;
            Check(view.fitting==offset&&view.options.Length-offset==(group==1?6:20));
            string first=view.actors[0];
            for(int i=view.options.Length-1;i>=offset;i--){
                var direct=room.Step(i);
                Check(direct.names[0]==view.options[i]);
                Check((FittingCatalog.Look(direct.actors[0])!=null)==(group<2));
            }
            view=room.Step(Array.IndexOf(view.options,view.names[0],offset));
            room.Step(0);
            Check(room.Step(1).actors[0]==first);
            do{
                string id=view.actors[0];
                Check(all.Add(id));
                Check(view.options.Contains("Equip")== (group==0));
                var back=room.Step(2);
                if(group==0)equipped=id;
                Check(back.actors[0]==equipped);
                using var hello=System.Text.Json.JsonDocument.Parse(room.RoomHello);
                Check(hello.RootElement.GetProperty("avatar").GetString()==equipped);
                Check(hello.RootElement.GetProperty("index").GetInt32()==-1);
                Check(hello.RootElement.EnumerateObject().Count()==2);
                Check(back.actors.Distinct().Count()==back.actors.Length);
                view=room.Step(6+group);
                int guard=47;
                while(view.actors[0]!=id&&guard-->0)view=room.Step(1);
                Check(guard>0);
                view=room.Step(1);
            }while(view.actors[0]!=first);
            Check(room.Step(-3).actors[0]==equipped);
        }
        Check(all.Count==46&&new OfflineRoom().Step(-1).actors[0]=="fox");
        Console.WriteLine("Offline collection passed all 46 previews, equip restrictions and session reset");
    }
}
