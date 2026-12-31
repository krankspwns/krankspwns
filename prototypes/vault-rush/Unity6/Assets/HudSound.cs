using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;

// Plays the recordings of the web game's own sounds, placed left and right of the listener.
public sealed class HudSound
{
    public struct Spot { public float gain,pan,angle,far; public bool behind; }
    public static readonly Spot Here=new(){gain=1};
    readonly AudioSource[] voices=new AudioSource[14]; readonly AudioLowPassFilter[] dull=new AudioLowPassFilter[14]; int next;
    readonly AudioSource[] score=new AudioSource[3]; readonly AudioSource wind;
    readonly Dictionary<string,AudioClip> clips=new(); readonly JObject levels; readonly GameObject host;
    public bool effects=PlayerPrefs.GetInt("vault-sound",1)==1,music=PlayerPrefs.GetInt("vault-music",1)==1;

    public HudSound(Camera ear)
    {
        if(!ear.GetComponent<AudioListener>())ear.gameObject.AddComponent<AudioListener>();
        host=new GameObject("Match sound");levels=JObject.Parse(Resources.Load<TextAsset>("Sound/levels").text);
        for(int i=0;i<voices.Length;i++){
            var o=new GameObject("Voice "+i);o.transform.SetParent(host.transform);voices[i]=o.AddComponent<AudioSource>();voices[i].playOnAwake=false;
            dull[i]=o.AddComponent<AudioLowPassFilter>();dull[i].cutoffFrequency=1300;dull[i].enabled=false;
        }
        for(int i=0;i<3;i++){score[i]=Loop("score_"+i);}
        wind=Loop("wind");
    }
    public void Dispose(){if(host)Object.Destroy(host);}
    AudioSource Loop(string name){var o=new GameObject(name);o.transform.SetParent(host.transform);var s=o.AddComponent<AudioSource>();s.clip=Clip(name);s.loop=true;s.volume=0;return s;}
    AudioClip Clip(string name){if(!clips.TryGetValue(name,out var c))clips[name]=c=Resources.Load<AudioClip>("Sound/"+name);return c;}
    public bool Knows(string name)=>levels[name]!=null;
    float Level(string name)=>(float)levels[name];
    public void Play(string name,float gain=1,float pitch=1)=>Play(name,Here,gain,pitch);
    public void Play(string name,Spot at,float gain=1,float pitch=1)
    {
        if(!effects||at.gain<=0)return;
        int i=next++%voices.Length;var s=voices[i];s.Stop();s.clip=Clip(name);s.volume=Mathf.Clamp01(Level(name)*at.gain*gain*Loud);s.pitch=pitch;s.panStereo=at.pan;dull[i].enabled=at.behind;s.Play();
    }
    const float Loud=2.2f; // the recordings are full scale, and the web game mixes well below that
    public void Mood(int act,float rush,float dt)
    {
        for(int i=0;i<3;i++){
            float want=music&&i==act?Mathf.Min(1,Level("score_"+i)*Loud):0;var s=score[i];
            if(want>0&&!s.isPlaying)s.Play();
            s.volume=Mathf.MoveTowards(s.volume,want,dt*.6f);
            if(want==0&&s.volume==0&&s.isPlaying)s.Stop();
        }
        float air=effects&&act>=0?Level("wind")*Loud*(.02f+.1f*rush)/.12f:0;
        if(air>0&&!wind.isPlaying)wind.Play();
        wind.volume=Mathf.Lerp(wind.volume,air,1-Mathf.Exp(-4*dt));wind.pitch=.7f+.3f*rush;
        if(air==0&&wind.volume<.001f&&wind.isPlaying)wind.Stop();
    }
    public void Keep(){PlayerPrefs.SetInt("vault-sound",effects?1:0);PlayerPrefs.SetInt("vault-music",music?1:0);PlayerPrefs.Save();}
}
