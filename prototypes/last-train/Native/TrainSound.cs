#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// The web's sounds at the web's moments (public/last-train.js cue(), last-train-lounge.js, last-train-night.js).
// The clips come from export-sounds.cjs. Everyone hears the same cues, so a sound never gives away a secret choice.
public sealed partial class PartyTable {
    readonly Dictionary<string,AudioClip> trainClips=new();
    readonly Dictionary<string,float> trainHeard=new();
    readonly List<(float at,string name)> trainLater=new();
    AudioSource trainVoice,trainScore,trainFilm;
    string cueSide,cueRoom,cuePhase,cueSpeaker,cueTurn;
    int cueNight,cueEmote=-1,cueMail,cueTick,cueLeft;
    long cueCall;
    bool cueHall,cueQuest;
    float cueFlight,cabinStep;
    AudioClip TrainClip(string name){
        if(!trainClips.TryGetValue(name,out var clip))trainClips[name]=clip=Resources.Load<AudioClip>("TrainSfx/"+name);
        return clip;
    }
    AudioSource TrainSource(){
        var a=gameObject.AddComponent<AudioSource>();a.playOnAwake=false;a.spatialBlend=0;return a;
    }
    void TrainPlay(string name,float volume=1){
        if(muted||privacy.Hidden||checkingOptions||!Application.isFocused&&!Application.runInBackground)return;
        float now=Time.unscaledTime;
        if(trainHeard.TryGetValue(name,out float last)&&now-last<.06f)return;
        var clip=TrainClip(name);if(!clip)return;
        trainHeard[name]=now;
        if(!trainVoice)trainVoice=TrainSource();
        trainVoice.PlayOneShot(clip,volume);
    }
    void TrainQuiet(){
        cueRoom=null;trainLater.Clear();
        if(trainScore)trainScore.Stop();if(trainFilm)trainFilm.Stop();
    }
    void TrainSounds(float dt){
        string phase=state.trainPhase;
        var link=RoomWeb.Current;var s=state.localRoom?link?.state:null;
        float now=Time.unscaledTime;
        string room=(s?.Text("code")??"practice")+":"+(s?.Int("match")??0);
        bool fresh=cueRoom!=room&&!(cueRoom!=null&&phase=="briefing");
        bool entered=!fresh&&cuePhase!=phase;
        var latest=s?.List("history")?.LastOrDefault();
        int outs=latest?.List("outs")?.Count??0;
        if(entered){
            trainLater.Clear();
            if(phase=="boarding"){
                TrainPlay("horn",.8f);
                if(!trainFilm)trainFilm=TrainSource();
                trainFilm.clip=TrainClip("boarding");if(trainFilm.clip&&!muted&&!privacy.Hidden)trainFilm.Play();
            }else if(phase=="settling"||phase=="gathering")TrainPlay("door");
            else if(phase=="morning"){TrainPlay("bell");if(outs>0)trainLater.Add((now+1.1f,"sting"));}
            else if(phase=="revoteInfo")TrainPlay("tie");
            else if(phase=="voteResult"&&s!=null&&outs==0)TrainPlay("pop");
            else if(phase=="finished"&&s!=null){
                var mine=s.List("players")?.Find(p=>p.Text("id")==s.Text("meId"));
                TrainPlay((mine?.Text("group")=="saboteur")==(s.Text("winner")=="bad")?"good":"bad");
            }
            if(phase!="boarding"&&trainFilm)trainFilm.Stop();
            cueFlight=-1;cueTick=cueLeft=0;
        }
        if(s!=null){
            int half=s.Int("nightPhase");
            if(!fresh&&!entered&&phase=="night"&&half!=cueNight)TrainPlay("creak");
            cueNight=half;
            string speaker=s.Text("speakerId");
            if(!fresh&&phase=="discussion"&&speaker!=null&&speaker==s.Text("meId")&&(entered||speaker!=cueSpeaker))TrainPlay("chime");
            cueSpeaker=speaker;
            bool quest=s.Map("me").Map("quest").Flag("done");
            if(!fresh&&quest&&!cueQuest)TrainPlay("chime");
            cueQuest=quest;
            int mail=s.Map("me").List("letters")?.Count(m=>m.Text("to")==s.Text("meId"))??0;
            if(!fresh&&mail>cueMail)TrainPlay("letter");
            cueMail=mail;
            // Reactions from the others; your own sounds as you send it.
            int emote=s.Int("emoteN");
            if(!fresh&&cueEmote>=0&&emote>cueEmote)foreach(var e in s.List("emotes")??new List<object>())
                if(e.Int("n")>cueEmote&&s.Long("now")-e.Long("at")<6000)TrainEmote(e.Text("e"));
            cueEmote=emote;
            float left=Mathf.Max(0,(s.Long("deadline")-link.ServerNow())*.001f),time=s.Int("duration")-left;
            bool paused=s.Flag("paused")||s.Long("deadline")<=0;
            if(!paused){
                int sec=Mathf.CeilToInt(left);
                // Ticks only for the person who still has to act.
                bool act=phase=="discussion"&&speaker==s.Text("meId")||phase=="voting"&&s.Map("me").Flag("alive")&&s.Map("me").Text("vote")==null;
                if(act&&sec>0&&sec<=5&&sec!=cueTick){TrainPlay("tick");if(sec==5)Buzz(40);}
                cueTick=sec;
                if(phase=="discussion"){
                    foreach(int n in new[]{90,60,30})if(cueLeft>n&&sec<=n)TrainPlay("chime");
                    cueLeft=sec;
                }
                if(phase=="voteResult"&&outs>0&&!reduce){
                    foreach(var (at,name) in Flight)if(cueFlight>=0&&cueFlight<at&&time>=at)TrainPlay(name);
                    cueFlight=Mathf.Max(0,time);
                }
            }
            // The moon's answer, when the picture shows it.
            string side=phase=="voteResult"?state.trainExit?.alignment:null;
            if(!fresh&&side!=null&&cueSide==null)TrainPlay(side=="Good"?"good":"bad");
            cueSide=side;
            bool hall=state.activity is TrainPatrol p&&!p.inside;
            if(!fresh&&!entered&&phase=="night"&&hall!=cueHall)TrainPlay("door");
            cueHall=hall;
            if(!fresh&&state.trainCallAt>cueCall)TrainPlay("nightCast");
            cueCall=state.trainCallAt;
            string vote=phase=="voting"?s.Map("me").Text("vote"):null;
            if(!fresh&&!entered&&vote!=null&&cueTurn==null)TrainPlay("punch");
            cueTurn=vote;
        }
        cueRoom=room;cuePhase=phase;
        for(int i=trainLater.Count-1;i>=0;i--)if(now>=trainLater[i].at){TrainPlay(trainLater[i].name);trainLater.RemoveAt(i);}
        // Footsteps on your own cabin floor.
        if(InCabin&&cabinWalk.pace>.3){cabinStep-=dt;if(cabinStep<=0){cabinStep=.34f;TrainPlay("nightStep");}}else cabinStep=0;
        // The night carriage score, at the web's level for each part of the journey.
        bool call=false;
#if PARTY_VOICE
        call=audioCall&&audioCall.State==VoiceCall.Phase.Live;
#endif
        float want=muted||effectsOnly||privacy.Hidden||phase=="boarding"||s.Flag("paused")||call?0:phase=="discussion"?.07f:phase=="lobby"?.1f:phase=="finished"?.22f:.16f;
        if(!trainScore){
            trainScore=TrainSource();trainScore.loop=true;trainScore.volume=0;trainScore.clip=TrainClip("score");
        }
        if(trainScore.clip&&want>0&&!trainScore.isPlaying)trainScore.Play();
        trainScore.volume=Mathf.Lerp(trainScore.volume,want,1-Mathf.Exp(-dt/.45f));
        if(want==0&&trainScore.volume<.002f&&trainScore.isPlaying)trainScore.Pause();
    }
    // The cannon page: the door, the hop, the barrel, the shot and the cry.
    static readonly (float at,string name)[] Flight={(.9f,"door"),(2.4f,"pop"),(3.3f,"creak"),(4.7f,"boom"),(4.85f,"throw"),(4.9f,"wail")};
    void TrainEmote(string key){
        if(TrainClip("voice_"+key))TrainPlay("voice_"+key,.9f);else TrainPlay("emo_"+key);
    }
}
#endif
