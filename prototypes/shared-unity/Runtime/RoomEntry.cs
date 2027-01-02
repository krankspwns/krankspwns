using System;

// Shared entry screens for a web room seat: create, join by code, change the
// display name and rejoin with the room's rejoin code. A game adapter calls
// Build before drawing its table and Finish after.
public sealed class RoomEntry {
    readonly RoomLink link;
    readonly string game,about;
    readonly Action exit;
    public string name {get;private set;}
    public readonly string avatar;
    string editor,pendingCode;
    public RoomEntry(RoomLink link,string game,string about,string name,string avatar,Action exit){
        this.link=link;this.game=game;this.about=about;this.exit=exit;this.avatar=avatar;
        this.name=string.IsNullOrWhiteSpace(name)?"Player":name.Trim();
    }
    public void Leave(){
        if(link.seat==null)exit?.Invoke();
        else link.Act("leave");
    }
    // Returns true when this screen replaces the table.
    public bool Build(PartyTable.View view,Func<string,Action,int> add,PartyTable.View last,string title){
        if(link.seat!=null&&link.state!=null)return false;
        view.actors=new[]{avatar??"cat"};view.names=new[]{name};
        if(link.seat!=null){
            view.phase="Connecting to room "+link.seat.code;
            view.detail=link.error;
            add("Leave",Leave);
            return true;
        }
        view.phase=link.busy?"Connecting…":title;
        view.detail=(link.error.Length>0?link.error+"\n":"")+about;
        if(link.busy)return true;
        if(editor!=null){
            bool rejoin=editor=="rejoin",naming=editor=="name",creating=editor=="create";
            view.editor=game+"-"+editor;
            view.editorLabel=rejoin?"Rejoin code":(naming||creating)?"Your name":"Room code";
            view.textLimit=rejoin?24:(naming||creating)?12:4;
            int submit=add(creating?"Create Room":rejoin?"Rejoin":naming?"Save name":"Join",()=>{
                string text=(view.draft??"").Trim();
                if(text.Length==0)return;
                if(naming||creating){
                    name=text;if(naming)RoomLink.SaveName?.Invoke(text);
                    if(creating){pendingCode=null;link.Enter("create",name,null,null,avatar);}
                }
                else if(rejoin)link.Enter("join",name,pendingCode,text,avatar);
                else{pendingCode=text.ToUpperInvariant();link.Enter("join",name,pendingCode,null,avatar);}
                editor=null;
            });
            view.submitPlusOne=submit+1;
            view.draft=last?.editor==view.editor?last.draft??"":creating?name:"";
            view.countCodePoints=true;view.draftLimit=view.textLimit;view.draftLabel=view.editorLabel;
            add("Cancel",()=>editor=null);
            return true;
        }
        // A name already seated in the room needs that seat's rejoin code.
        if(pendingCode!=null&&link.error.Contains("rejoin code"))add("Enter rejoin code",()=>editor="rejoin");
#if UNITY_5_3_OR_NEWER
        if((game=="crown"||game=="train")&&!view.arcade)add("Create room",()=>editor="create");
        else
#endif
        add("Create room",()=>{pendingCode=null;link.Enter("create",name,null,null,avatar);});
        add("Join room",()=>editor="code");
        add("Name: "+name,()=>editor="name");
        view.leavePlusOne=add("Practice",()=>exit?.Invoke())+1;
        return true;
    }
    public void Finish(PartyTable.View view){
        if(link.interrupted){view.unconfirmedAction=true;link.Dismiss();}
        if(link.error.Length>0&&link.seat!=null&&link.state!=null)
            view.detail=link.error+(string.IsNullOrEmpty(view.detail)?"":"\n"+view.detail);
    }
}
