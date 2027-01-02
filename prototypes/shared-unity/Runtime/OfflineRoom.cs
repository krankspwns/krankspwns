using System;
using System.Linq;

// Store only a catalog key, never a profile, inventory or preview. A menu
// acknowledgement must match the character chosen before it can be saved.
sealed class GuestPortrait {
    public readonly bool enabled;
    public readonly string initial;
    string requested;
    public GuestPortrait(bool enabled,string saved){
        this.enabled=enabled;
        initial=enabled?OfflineRoom.FreePortrait(saved):null;
    }
    public static bool Enabled(string product,string[] args)=>product=="arcade"&&
        !args.Contains("-arcadeCheck")&&!args.Contains("-partyMultiSeat");
    public void Begin(PartyTable.View current,int action){
        requested=null;
        if(enabled&&current?.game=="arcade"&&current.fitting==4&&action==2&&
            current.options?.Length>2&&current.options[2]=="Equip"&&current.actors?.Length==1)
            requested=OfflineRoom.FreePortrait(current.actors[0]);
    }
    public string Accept(PartyTable.View next){
        string id=requested;requested=null;
        return id!=null&&next?.game=="arcade"&&next.routes?.Length>0&&next.fitting==0&&
            next.actors?.Length>0&&next.actors[0]==id?id:null;
    }
}

// Accessories apply only to this local practice session.
partial class OfflineRoom {
    class Item {
        public readonly string id,name,tier,price;
        public readonly int group;
        public Item(string id,string name,string tier,string price,int group){
            this.id=id;this.name=name;this.tier=tier;this.price=price;this.group=group;
        }
    }
    static readonly string[] Sections={"Characters","Shop","Royal Shop"};
    static readonly string[] Games={"Crown Clash","Last Train","Hidden Alliance","Last Laugh","The Grand Con","Gallery"};
    static readonly string[] Routes={"crown-clash","last-train","bridge","last-laugh","grand-con","gallery"};
    int section=-1,index;
    Item[] pool;
    Item selected=Roster.Single(a=>a.id=="fox"&&a.group==0);
    // Guest inventories are empty. Tests supply a separate owned-item snapshot.
    readonly bool[] ownedAccessories=new bool[GearCatalog.Items.Length];
    public string SelectedAvatar=>selected.id;
    public int Accessory {get;private set;}=-1;
    internal static string FreePortrait(string id)=>Roster.FirstOrDefault(a=>a.group==0&&a.id==id)?.id;
    public OfflineRoom():this(Array.Empty<string>()){}
    internal OfflineRoom(string[] owned,string portrait=null){
        selected=Roster.FirstOrDefault(a=>a.group==0&&a.id==portrait)??selected;
        for(int i=0;i<ownedAccessories.Length;i++)
            ownedAccessories[i]=Array.IndexOf(owned,GearCatalog.Items[i].id)>=0;
    }
    public bool OwnsAccessory(int slot)=>slot>=0&&slot<ownedAccessories.Length&&ownedAccessories[slot];
    public bool SetAccessory(int slot){
        if(slot!=-1&&!OwnsAccessory(slot))return false;
        Accessory=slot;
        return true;
    }
    public int AccessoryFor(string actor)=>actor==selected.id?Accessory:-1;
    // Only a catalog-backed free selection crosses the local socket.
    public string RoomHello=>"{\"index\":-1,\"avatar\":\""+selected.id+"\"}";
    PartyTable.View Home(){
        section=-1;
        var actors=new[]{"fox","panda","rabbit","ninja"};
        PracticeSeats.Equip(actors,selected.id);
        return new PartyTable.View{
            title="THE GAME ROOM",game="arcade",phase="Offline practice",
            detail="Playing as "+selected.name+". Choose a table or browse the collection.\nUse the desktop launcher for local rooms.",
            actors=actors,names=new[]{"You","Mochi","Pip","Kira"},
            options=Games.Concat(Sections).ToArray(),routes=Routes,active=0
        };
    }
    public PartyTable.View Step(int action){
        if(action<0)return Home();
        if(section<0){
            int choice=action-Games.Length;
            if(choice<0||choice>=Sections.Length)return Home();
            section=choice;
            pool=Roster.Where(a=>a.group==section).ToArray();
            index=section==0?Array.IndexOf(pool,selected):0;
        }else if(action==0||action==1){
            index=(index+pool.Length+(action==0?-1:1))%pool.Length;
        }else if(action>=(section==0?4:3)&&action-(section==0?4:3)<pool.Length){
            index=action-(section==0?4:3);
        }else{
            if(action==2&&pool[index].group==0)selected=pool[index];
            return Home();
        }
        var item=pool[index];
        var controls=item.group==0?new[]{"Previous","Next","Equip","Games"}:new[]{"Previous","Next","Games"};
        return new PartyTable.View{
            game="arcade",title=Sections[section].ToUpperInvariant(),phase=item.name+"    /    "+item.tier.ToUpperInvariant(),
            actors=new[]{item.id},names=new[]{item.name},active=0,arcade=true,
            detail=item.price+"    /    "+(index+1)+" of "+pool.Length+"\n"+
                (item.group==0?(selected==item?"Currently equipped":"Equip as your guest character"):"Preview only. Your balance and inventory stay unchanged."),
            fitting=controls.Length,options=controls.Concat(pool.Select(a=>a.name)).ToArray()
        };
    }
}
