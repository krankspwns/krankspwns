using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

partial class MuseumMatch {
    int discussionSeconds=60;
    readonly List<string> ghosts=new(),history=new();
    PartyTable.View editor;
    bool ghostOpen;
    long nextMessage;
    string feedback;

    void CloseChat(){
        editor=null;ghostOpen=false;feedback=null;
    }
    void Post(string text){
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
        if(editor!=null)editor.draft="";
    }
    void Compose(PartyTable.View v){
        v.draft=editor?.draft??"";v.draftLabel=me.alive?"Meeting":"Ghosts only";
        v.draftLimit=280;v.countCodePoints=true;editor=v;
        v.detail=(feedback==null?"":feedback+"\n")+"Local practice    /    "+
            (me.alive?"Meeting messages":"Ghost messages only")+"\n"+
            string.Join("\n",(me.alive?chat:ghosts).AsEnumerable().Reverse());
        Add("Send message",()=>Post(editor.draft));
    }
}
