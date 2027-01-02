using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;

// Plays the recordings of the web game's own sounds, placed left and right of the listener.
public sealed class HudSound
{
    public struct Spot { public float gain,pan,angle,far; public bool behind; }
    public static readonly Spot Here=new(){gain=1};
    readonly AudioSource[] voices=new AudioSource[14]; readonly AudioLowPassFilter[] dull=new AudioLowPassFilter[14]; int next;
    readonly float[] plain=new float[14]; float duck=1; // each voice's own level, and the shared duck below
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
        int i=next++%voices.Length;var s=voices[i];s.Stop();s.clip=Clip(name);plain[i]=Mathf.Clamp01(Level(name)*at.gain*gain*Loud);s.volume=plain[i]*duck;s.pitch=pitch;s.panStereo=at.pan;dull[i].enabled=at.behind;s.Play();Duck(0);
    }
    // sound.js:10 runs everything through a limiter at -16 dB. Here the voices share one duck: when the ones still playing add up
    // past full scale, all of them come down together at once, and recover over about half a second.
    void Duck(float dt)
    {
        float sum=0;for(int i=0;i<voices.Length;i++)if(voices[i].isPlaying)sum+=plain[i];
        float want=sum>1.15f?1.15f/sum:1;duck=want<duck?want:Mathf.MoveTowards(duck,want,dt*2.5f);
        for(int i=0;i<voices.Length;i++)if(voices[i].isPlaying)voices[i].volume=plain[i]*duck;
    }
    // sound.js:86-90: the wind-up runs until the strike lands, so joining late hears it quicker. The recordings last the full wind plus .08 s.
    public void Windup(string skill,Spot at,float seconds)
    {
        string name=Knows("windup_"+skill)?"windup_"+skill:"windup_titan";var c=Clip(name);
        float d=seconds==0?.9f:Mathf.Max(.08f,seconds),full=c!=null?c.length-.08f:d;
        Play(name,at,1,Mathf.Clamp(full/d,.6f,2.5f));
    }
    const float Loud=2.2f; // the recordings are full scale, and the web game mixes well below that
    public void Mood(int act,float rush,float dt)
    {
        Duck(dt);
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
