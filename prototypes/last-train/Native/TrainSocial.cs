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
    int recipient,pin=-1;
    PartyTable.View editor;
    void ResetSocial(){
        social=reaction=null;editor=null;mailTimes.Clear();outbox.Clear();
    }
    static string Message(string text,int limit){
        if(string.IsNullOrWhiteSpace(text)||PartyText.Limit(text,limit,out _)!=text)return "";
        try{text=text.Normalize();}catch(ArgumentException){return "";}
        return Regex.Replace(text,@"[\s\p{Cc}\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+"," ").Trim();
    }
    void Speak(){
        string text=Message(editor.draft,280);
        if(text.Length==0||!alive[0]||night.gag==0||BotSpeaking||phase!="lounge")return;
        social=null;editor=null;
        Debate(-1,text);
    }
    void Farewell(){
        string text=Message(editor.draft,120);
        if(text.Length==0||saidFarewell||removedSeat!=0||phase!="result")return;
        string line="Your last words    "+text;
        ledger+="\n"+line;log.Add(line);saidFarewell=true;
        social=null;editor=null;
    }
    void Letter(){
        string text=Message(editor.draft,500);
        if(text.Length==0||mailTimes.Count>=8)return;
        mailTimes.Enqueue(now());
        if(correspondents.Add(recipient))Credit(0,"penpal");
        outbox.Enqueue("Round "+round+"    To "+Name(recipient)+"    "+text);
        if(outbox.Count>400)outbox.Dequeue();
        social=null;editor=null;
    }
    void Social(PartyTable.View v){
        bool nightTime=phase=="moves"||phase=="responses";
        bool day=phase=="gathering"||phase=="morning"||phase=="lounge"||phase=="vote"||phase=="tie"||phase=="result";
        if((!nightTime&&!day)||walking||listeningMenu)return;
        long t=now();
        if(day&&currentEvent!="fog"&&reaction!=null&&t-reacted<8000){
            v.detail+="\nYou    "+Title(reaction);v.poll=true;
        }
        if(outbox.Count>0)v.secret+="\nSent letters\n"+string.Join("\n",outbox.Reverse());
        if(social==null){
            if(day&&phase!="result"&&pin>=0)v.secret+="\nYour pin    "+Name(pin);
            if(day&&currentEvent!="fog")Add("React",()=>social="react");
            if(phase=="result"&&removedSeat==0&&!saidFarewell)Add("Last words",()=>{social="farewell";editor=null;});
            if(day||currentEvent!="quiet")Add("Write letter",()=>social="address");
            if(day&&phase!="result"&&alive[0])Add("Pin suspect",()=>social="pin");
            if(phase=="lounge"&&!BotSpeaking&&alive[0]&&night.gag!=0)Add("Speak",()=>{social="speech";editor=null;});
            return;
        }
        actions.Clear();labels.Clear();v.phase="Carriage    /    "+social;
        if(social=="pin"){
            v.detail="Mark one suspect without casting a vote.";
            foreach(int i in Live.Where(i=>i!=0))Add(Name(i),()=>{pin=i;social=null;});
            if(pin>=0)Add("Remove pin",()=>{pin=-1;social=null;});
        }else if(social=="speech"){
            v.detail="Share a public message to finish your speaking turn.";
            v.countCodePoints=true;v.draft=editor?.draft??"";v.draftLimit=280;v.draftLabel="Speech";editor=v;
            Add("Speak now",Speak);
        }else if(social=="farewell"){
            v.detail="Share one final public message. It will appear in the journey log.";
            v.countCodePoints=true;v.draft=editor?.draft??"";v.draftLimit=120;v.draftLabel="Last words";editor=v;
            Add("Share once",Farewell);
        }else if(social=="react"){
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
            v.countCodePoints=true;v.draft=editor?.draft??"";v.draftLimit=500;v.draftLabel="Letter";editor=v;
            Add("Send letter",Letter);
        }
        Add("Back",()=>{social=null;editor=null;});
    }
}
