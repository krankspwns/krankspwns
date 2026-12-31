using System;
using System.Linq;
using System.Collections.Generic;

class CollectionCheck {
    static void Check(bool ok){if(!ok)throw new Exception("Offline collection mismatch");}
    static void Main(){
        DisplayChecks.Run();
        MotionChecks.Run();
        Check(GuestPortrait.Enabled("arcade",Array.Empty<string>()));
        Check(!GuestPortrait.Enabled("arcade",new[]{"-arcadeCheck","captures"}));
        Check(!GuestPortrait.Enabled("arcade",new[]{"-partyMultiSeat"}));
        Check(!GuestPortrait.Enabled("bridge",Array.Empty<string>()));
        var preference=new GuestPortrait(true,"cat");
        var isolated=new GuestPortrait(false,"cat");
        Check(preference.initial=="cat"&&isolated.initial==null);
        foreach(string value in new[]{null,"","CAT","cat ","cat\n","../cat","hat","not-an-avatar"}){
            Check(new GuestPortrait(true,value).initial==null);
            Check(new OfflineRoom(Array.Empty<string>(),value).SelectedAvatar=="fox");
        }
        var guest=new OfflineRoom();
        Check(guest.Accessory==-1&&!guest.SetAccessory(-2)&&!guest.SetAccessory(14));
        var inventory=new[]{"hat","unknown"};
        var sandbox=new OfflineRoom(inventory);
        inventory[0]="crown";
        Check(sandbox.SetAccessory(0)&&!sandbox.SetAccessory(2)&&sandbox.Accessory==0);
        Check(sandbox.AccessoryFor("fox")==0&&sandbox.AccessoryFor("cat")==-1&&sandbox.RoomHello==guest.RoomHello);
        Check(sandbox.SetAccessory(-1)&&sandbox.AccessoryFor("fox")==-1);
        foreach(var item in GearCatalog.Items){
            int slot=Array.FindIndex(GearCatalog.Items,x=>x.id==item.id);
            Check(!guest.SetAccessory(slot)&&guest.Accessory==-1);
            var owned=new OfflineRoom(new[]{item.id});
            Check(owned.SetAccessory(slot)&&owned.AccessoryFor("fox")==slot);
            var pool=owned.Step(6);
            owned.Step(Array.IndexOf(pool.options,"Cat"));owned.Step(2);
            Check(owned.AccessoryFor("fox")==-1&&owned.AccessoryFor("cat")==slot);
            Check(owned.RoomHello=="{\"index\":-1,\"avatar\":\"cat\"}");
        }
        var room=new OfflineRoom();
        var home=room.Step(-1);
        var en=new TableLanguage(0);
        Check(en.Code=="en"&&en.Next.Code=="zh"&&en.Next.Next.Code=="zht"&&en.Next.Next.Next.Code=="en");
        Check(new TableLanguage(99).index==0&&new TableLanguage(-1).index==0);
        foreach(var lang in new[]{en.Next,en.Next.Next}){
            Check(home.options.All(key=>lang.Caption(key)!=key&&en.Caption(key)==key));
            Check(home.options.Select(lang.Caption).Distinct().Count()==home.options.Length);
            Check(lang.Caption("AS")=="AS"&&lang.Caption("Guest 2")=="Guest 2");
            Check(room.HomeCopy(lang,home.detail,true).Contains("Fox")&&room.HomeCopy(lang,home.detail,true).Contains("Mac"));
            Check(!room.HomeCopy(lang,home.detail,false).Contains("Mac"));
            Check(!room.HomeCopy(lang,"Local room unavailable. Practice is still available.",true).Contains("Mac"));
        }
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
                foreach(var lang in new[]{en.Next,en.Next.Next}){
                    Check(room.CollectionHeading(lang,direct.phase).StartsWith(direct.names[0]));
                    Check(room.CollectionCopy(lang,direct.detail)!=direct.detail);
                    Check(room.CollectionCopy(en,direct.detail)==direct.detail);
                    Check(direct.options.Take(offset).All(s=>lang.Caption(s)!=s));
                }
                Check((FittingCatalog.Look(direct.actors[0])!=null)==(group<2));
            }
            view=room.Step(Array.IndexOf(view.options,view.names[0],offset));
            room.Step(0);
            Check(room.Step(1).actors[0]==first);
            do{
                string id=view.actors[0];
                Check(all.Add(id));
                Check(view.options.Contains("Equip")== (group==0));
                preference.Begin(view,2);
                isolated.Begin(view,2);
                var back=room.Step(2);
                Check(isolated.Accept(back)==null);
                string saved=preference.Accept(back);
                Check(saved==(group==0?id:null)&&preference.Accept(back)==null);
                var restored=new OfflineRoom(Array.Empty<string>(),id);
                Check(restored.SelectedAvatar==(group==0?id:"fox")&&restored.Accessory==-1);
                var reopened=restored.Step(-1);
                Check(reopened.actors.Distinct().Count()==reopened.actors.Length);
                Check(restored.Step(6).actors[0]==restored.SelectedAvatar);
                if(group==0){
                    Check(restored.RoomHello==room.RoomHello);
                    preference.Begin(view,3);
                    Check(preference.Accept(back)==null);
                    preference.Begin(view,2);
                    Check(preference.Accept(view)==null&&preference.Accept(back)==null);
                    preference.Begin(view,2);
                    reopened.actors[0]="another";
                    Check(preference.Accept(reopened)==null&&preference.Accept(back)==null);
                }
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
        Console.WriteLine("Offline collection passed all 46 previews, guest portrait restoration, session isolation and equip restrictions");
    }
}
