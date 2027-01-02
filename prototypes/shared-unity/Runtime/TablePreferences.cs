using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

readonly struct TablePreferences {
    public readonly bool calm,muted,effectsOnly,still;
    public TablePreferences(bool calm,bool muted,bool effectsOnly=false,bool still=false){this.calm=calm;this.muted=muted;this.effectsOnly=effectsOnly;this.still=still;}
    public int Encode()=>(calm?1:0)|(muted?2:0)|(effectsOnly?4:0)|(still?8:0);
    public static TablePreferences Decode(int flags)=>flags<0||flags>15?default:
        new TablePreferences((flags&1)!=0,(flags&2)!=0,(flags&4)!=0,(flags&8)!=0);
    public bool Audible(bool hidden)=>!muted&&!hidden;
    public enum CardSound { None,Deal,Slide }
    // Use only visible hand counts. Polls, drag previews and reordering a hand
    // must never replay a deal.
    public CardSound Cards(PartyTable.View previous,PartyTable.View next,bool covered){
        if(!Audible(covered)||previous==null||next==null||previous.game!=next.game)return CardSound.None;
        // Instant bots can settle the contract in the same step as the opening lead.
        if(next.cards==null){
            if(next.game=="bridge"&&previous.handActions!=null&&Array.Exists(previous.handActions,i=>i>=0))
                return CardSound.Slide;
            return CardSound.None;
        }
        if(next.game=="bridge"){
            if(next.cards.Length==13&&previous.cards?.Length!=13)return CardSound.Deal;
            if(previous.cards?.Length==next.cards.Length+1)return CardSound.Slide;
        }
        if(previous.cards==null&&next.game=="crown-clash"&&next.cards.Length==7)
            return CardSound.Deal;
        return CardSound.None;
    }
    public const int Rate=24000;
    // Filtered paper rustle. A deal has two strokes separated by a short pause.
    public static float[] Paper(bool deal){
        int length=deal?Rate/20:Rate/12;
        var samples=new float[deal?length+Rate*7/100:length];
        var random=new System.Random(deal?91:92);
        for(int stroke=0;stroke<(deal?2:1);stroke++){
            double last=0;
            for(int i=0;i<length;i++){
                double raw=random.NextDouble()*2-1;
                double envelope=Math.Min(1,i/48.0)*(length-1-i)/length;
                samples[stroke*Rate*7/100+i]=(float)((raw-last)*envelope*(stroke==0?.11:.075));
                last=raw;
            }
        }
        return samples;
    }
    // Short, damped tap with a softer release. No file or network dependency.
    public static float[] Tap(){
        var samples=new float[Rate/20];
        var noise=new System.Random(43);
        double filtered=0;
        for(int i=0;i<samples.Length;i++){
            double t=(double)i/Rate;
            filtered=.72*filtered+.28*(2*noise.NextDouble()-1);
            samples[i]=(float)(filtered*.36*Math.Min(1,i/18.0)*Math.Exp(-135*t)*
                Math.Min(1,(samples.Length-1-i)/64.0));
        }
        return samples;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    const string PreferencesKey="party.table.options.v1";
    // effectsOnly: sounds without the music, where a game has music. still: no vibration.
    bool muted,effectsOnly,still,checkingOptions;
    float originalVolume;
    AudioSource tapSource;
    AudioClip tapClip,dealClip,slideClip;
    AudioSource paperSource;
    static AudioClip Effect(string title,float[] samples){
        var clip=AudioClip.Create(title,samples.Length,1,TablePreferences.Rate,false);
        clip.SetData(samples,0);
        return clip;
    }
    void PlayCards(View next){
        if(!paperSource||checkingOptions)return;
        if(state?.game!=next.game){paperSource.Stop();return;}
        var cue=new TablePreferences(reduce,muted).Cards(state,next,privacy.Hidden||privateOpen||guide.Open||leave.Open);
        if(cue==TablePreferences.CardSound.None)return;
        if(BrowserCue(cue==TablePreferences.CardSound.Deal?"deal":"play"))return;
        paperSource.clip=cue==TablePreferences.CardSound.Deal?dealClip:slideClip;
        paperSource.Play();
    }

    void InitOptions(){
        originalVolume=AudioListener.volume;
        var options=TablePreferences.Decode(PlayerPrefs.GetInt(PreferencesKey,0));
        reduce=options.calm;
        muted=options.muted;effectsOnly=options.effectsOnly;
        still=options.still;
        if(!UnityEngine.Object.FindAnyObjectByType<AudioListener>())gameObject.AddComponent<AudioListener>();
        tapClip=Effect("Table tap",TablePreferences.Tap());
        dealClip=Effect("Card deal",TablePreferences.Paper(true));
        slideClip=Effect("Card slide",TablePreferences.Paper(false));
        paperSource=gameObject.AddComponent<AudioSource>();
        paperSource.playOnAwake=false;
        paperSource.spatialBlend=0;
        tapSource=gameObject.AddComponent<AudioSource>();
        tapSource.playOnAwake=false;
        tapSource.spatialBlend=0;
        tapSource.clip=tapClip;
        ApplySound();
    }
    void ApplySound(){
        if(!tapSource)return; // Focus events can precede Start and the original volume snapshot.
        var options=new TablePreferences(reduce,muted);
        bool audible=options.Audible(privacy.Hidden);
#if UNITY_WEBGL && !UNITY_EDITOR
        PartyAudible(audible?1:0);
#endif
        AudioListener.volume=audible?originalVolume:0;
        if(!audible){tapSource.Stop();paperSource.Stop();}
    }
    void SaveOptions(){
        ApplySound();
        if(checkingOptions)return;
        try{
            PlayerPrefs.SetInt(PreferencesKey,new TablePreferences(reduce,muted,effectsOnly,still).Encode());
            PlayerPrefs.Save();
        }catch(PlayerPrefsException){
            UnityEngine.Debug.LogWarning("Table options apply for this session only.");
        }
    }
#if UNITY_WEBGL && !UNITY_EDITOR
    [System.Runtime.InteropServices.DllImport("__Internal")] static extern int PartyEffect(string key);
    [System.Runtime.InteropServices.DllImport("__Internal")] static extern void PartyAudible(int on);
    static bool BrowserCue(string key)=>PartyEffect(key)!=0;
#else
    static bool BrowserCue(string key)=>false;
#endif
    void Tap(){
        if(tapSource&&!muted&&!privacy.Hidden&&!checkingOptions&&!BrowserCue("tap"))tapSource.Play();
    }
    void BuzzBy(int strength){
        if(!still&&!privacy.Hidden&&!checkingOptions)PartyBuzz.Play(strength);
    }
    void ToggleBuzz(){still=!still;SaveOptions();BuzzBy(2);}
    void DrawOptions(){
        // In the arcade a game's own way back sits here, so this one stays on the first screen.
        if(PartyBuzz.Available&&openTools==null&&(HomeScreen||!state.arcade)&&Button(new Rect(284,10,148,42),Caption(still?"Vibration off":"Vibration on")))ToggleBuzz();
        if(Button(new Rect(12,10,128,42),Caption(reduce?"Motion off":"Motion on"))){
            reduce=!reduce;SaveOptions();
        }
        if(Button(new Rect(148,10,128,42),Caption(muted?"Effects off":"Effects on"))){
            muted=!muted;SaveOptions();
            if(!muted)Tap();
        }
    }
    void DisposeOptions(){
        if(tapSource)AudioListener.volume=originalVolume;
        if(tapClip)Destroy(tapClip);
        if(dealClip)Destroy(dealClip);
        if(slideClip)Destroy(slideClip);
    }
}
#endif
