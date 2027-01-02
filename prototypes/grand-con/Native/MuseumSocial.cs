using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

// A discussion snapshot never includes team assignments or the other channel.
sealed class MuseumDiscussion {
    public int[] looks;
    public bool[] present;
    public string[] lines;
    public string heading,feedback;
    public bool ghosts;
    public int meeting;
    public MuseumReport call;
    public long seconds,advanceWait;
    public string clockPhase;
}

partial class MuseumMatch {
    int discussionSeconds=60;
    readonly List<string> ghosts=new();
    PartyTable.View editor;
    bool ghostOpen;
    long nextMessage;
    string feedback;

    string ghostDraft;
    void HideGhostChat(){
        ghostDraft=editor?.draft;
        editor=null;ghostOpen=false;feedback=null;
    }
    void CloseChat(){
        ghostDraft=null;
        editor=null;ghostOpen=false;feedback=null;
    }
    void Post(string text,bool fromDraft=true){
        if(me.alive&&phase!="discussion")return;
        if(now<nextMessage){feedback="Wait a second before sending again.";return;}
        if(PartyText.Limit(text,280,out _)!=text){feedback="Use at most 280 characters.";return;}
        try{text=text.Normalize();}
        catch(ArgumentException){feedback="Check the characters in your message.";return;}
        text=Regex.Replace(text,@"[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]"," ").Trim();
        if(text.Length==0){feedback="Write a message first.";return;}
        var log=me.alive?chat:ghosts;
        log.Add("You    /    "+text);
        if(log.Count>(me.alive?60:30))log.RemoveAt(0);
        nextMessage=now+1000;feedback=null;
        if(fromDraft&&editor!=null)editor.draft="";
        if(!me.alive)ghostDraft=null;
    }
    void Compose(PartyTable.View v){
        v.draft=editor?.draft??(me.alive?"":ghostDraft??"");v.draftLabel=me.alive?"Meeting":"Ghosts only";
        v.draftLimit=280;v.countCodePoints=true;editor=v;
        var discussion=new MuseumDiscussion{
            looks=players.Select(p=>p.look).ToArray(),
            present=players.Select(p=>phase=="live"?p!=me&&!p.known:p.alive).ToArray(),
            lines=(me.alive?chat:ghosts).AsEnumerable().Reverse().ToArray(),
            call=me.alive?meetingCall:null,clockPhase=phase,
            seconds=phase=="live"?0:Math.Max(0,SecondsLeft(deadline)),
            advanceWait=phase=="discussion"?Math.Max(0,SecondsLeft(lastMeeting+10000)):0,
            heading=me.alive?MeetingHeader():"Only out players can read this chat.",
            ghosts=!me.alive,feedback=feedback,meeting=history.Count+1
        };
        v.activity=discussion;
        v.detail=(feedback==null?"":feedback+"\n")+"Local practice    /    "+
            (me.alive?"Meeting messages":"Ghost messages only")+"\n"+
            string.Join("\n",discussion.lines);
        Add("Send message",()=>Post(editor.draft));
    }
}
