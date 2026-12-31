using System;
using System.Linq;
using System.Collections.Generic;
using System.Text.RegularExpressions;

sealed partial class TrainJourney {
    static readonly string[] Reactions={"laugh","wow","cry","think","angry","cool","sus","shh","eyes","heart","oof","rip","aiyo","steady","faster","gg","wp","gl"};
    readonly Queue<long> mailTimes=new();
    readonly Queue<string> outbox=new();
    string social,reaction;
    long reacted;
    int recipient;
    PartyTable.View editor;
    void ResetSocial(){
        social=reaction=null;editor=null;mailTimes.Clear();outbox.Clear();
    }
    void Letter(){
        string text=editor.draft;
        if(string.IsNullOrWhiteSpace(text)||text.Length>500)return;
        try{text=text.Normalize();}catch(ArgumentException){return;}
        text=Regex.Replace(text,@"[\s\p{Cc}\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+"," ").Trim();
        if(text.Length==0||mailTimes.Count>=8)return;
        mailTimes.Enqueue(now());
        outbox.Enqueue("Round "+round+"    To "+Name(recipient)+"    "+text);
        if(outbox.Count>400)outbox.Dequeue();
        social=null;editor=null;
    }
    void Social(PartyTable.View v){
        bool nightTime=phase=="moves"||phase=="responses";
        bool day=phase=="morning"||phase=="lounge"||phase=="vote"||phase=="tie"||phase=="result";
        if((!nightTime&&!day)||walking||listeningMenu)return;
        long t=now();
        if(day&&reaction!=null&&t-reacted<8000){
            v.detail+="\nYou    "+Title(reaction);v.poll=true;
        }
        if(outbox.Count>0)v.secret+="\nSent letters\n"+string.Join("\n",outbox.Reverse());
        if(social==null){
            if(day&&currentEvent!="fog")Add("React",()=>social="react");
            if(day||currentEvent!="quiet")Add("Write letter",()=>social="address");
            return;
        }
        actions.Clear();labels.Clear();v.phase="Carriage    /    "+social;
        if(social=="react"){
            v.detail="Choose a lounge reaction.";
            if(reaction!=null&&t-reacted<900){v.poll=true;v.detail="Give it a moment.";}
            else foreach(string key in Reactions)Add(Title(key),()=>{reaction=key;reacted=now();social=null;});
        }else if(social=="address"){
            v.detail="Choose a local recipient. Sent letters appear on your private card. Bots do not reply.";
            while(mailTimes.Count>0&&t-mailTimes.Peek()>=60000)mailTimes.Dequeue();
            if(mailTimes.Count>=8){v.detail="Eight letters this minute. Please wait.";v.poll=true;}
            else foreach(int i in Enumerable.Range(1,size-1).Where(i=>alive[i]==alive[0]))
                Add(Name(i),()=>{recipient=i;social="compose";editor=null;});
            if(labels.Count==0&&!v.poll)v.detail="No other traveller can receive your letter.";
        }else{
            v.detail="To "+Name(recipient)+"    /    Write a local practice letter.";
            v.draft=editor?.draft??"";v.draftLimit=500;v.draftLabel="Letter";editor=v;
            Add("Send letter",Letter);
        }
        Add("Back",()=>{social=null;editor=null;});
    }
}
