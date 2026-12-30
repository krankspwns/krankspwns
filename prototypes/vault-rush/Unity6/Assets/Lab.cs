using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using UnityEngine;
using UnityEngine.Rendering;
using Unity.Profiling;
using static UnityEngine.Mathf;
public partial class Encounter
{
    static readonly string pathLab=Environment.GetEnvironmentVariable("VAULT_REPORTS");
    static readonly string modeLab=Environment.GetEnvironmentVariable("VAULT_MODE");
    static bool LabMode => !string.IsNullOrEmpty(pathLab);
    VaultModel[] cast=new VaultModel[12], giants=new VaultModel[2];
    LineRenderer[] effects=new LineRenderer[2];
    readonly float[][] shots={new float[]{0f,10f,23f,0f,1f,0f},new float[]{1f,3.6f,8f,-0.95f,2.85f,-0.8f},new float[]{-0.4f,1.7f,5f,1.75f,1.26f,1.7f},new float[]{1.7f,1.75f,4.7f,3f,1.24f,1f},new float[]{-1.6f,1.75f,5.5f,-3.35f,1.42f,1.5f},new float[]{0f,7f,-3f,0f,7f,-34f},new float[]{0f,4.6f,13.4f,0f,2.02f,0f},new float[]{0f,6f,12f,0f,1.8f,0f},new float[]{-3f,1.9f,3.4f,1f,1.18f,1f},new float[]{-4.2f,2.3f,4.4f,0.05f,1.45f,0.1f}};
    void Place(float t,char s,int index=6){
        float c=t%4,cycle=Clamp01((c-1.7f)/1.59f),lift=SmoothStep(0,1,cycle*1.5f)*(1-SmoothStep(0,1,(cycle-.86f)/.14f)),hit=Clamp01(1-(c-3.29f)*3);
        bool f=s=='C'||s=='E',many=s=='D'||s=='E';
        var a=shots[index];view.transform.position=new Vector3(a[0],a[1],-a[2]);view.transform.LookAt(new Vector3(a[3],a[4],-a[5]));
        for(int i=0;i<12;i++){
            var m=cast[i];bool show=i<(many?12:s=='A'?0:3);
            if(m.root.gameObject.activeSelf!=show)m.root.gameObject.SetActive(show);
            if(!show)continue;
            var pos=many?new Vector3((i%4-1.5f)*2.4f,.15f,2-i/4*2):start[i];
            float yaw=many?0:i==2?-48:50,stride=0,punch=0;
            if(many){pos.x+=.4f*Sin(t*3+i);stride=28*Sin(t*13+i);if(f)punch=Max(0,Sin(t*7+i));}
            else if(f&&i==0){float u=SmoothStep(0,1,c)-SmoothStep(0,1,(c-3.3f)/.7f);pos.x-=1.35f*u;pos.z+=1.35f*u;yaw=130;stride=c<1||c>3.3f?28*Sin(t*13):0;punch=c>=1&&c<3.3f?Max(0,Sin((c-1)*7)):0;}
            m.root.SetPositionAndRotation(pos,Quaternion.Euler(0,yaw,0));Pose(m,stride,punch);
        }
        for(int i=0;i<2;i++){
            var m=giants[i];var fx=effects[i];bool show=i<(s=='E'?2:s=='A'||s=='D'?0:1);
            if(m.root.gameObject.activeSelf!=show)m.root.gameObject.SetActive(show);
            fx.enabled=show&&f&&c>1.7f&&hit>0;if(!show)continue;
            m.root.SetPositionAndRotation(i==0?center:new Vector3(3,.15f,3),Quaternion.Euler(0,i==0?-32:32,0));
            m.Joint("Upper arm -1").localRotation=m.Joint("Upper arm 1").localRotation=Quaternion.Euler(f?143*lift:0,0,0);
            m.Joint("Chest").localRotation=Quaternion.Euler(f?12*lift-25*(c>=3.29f?hit:0):0,0,0);
            if(fx.enabled){
                fx.startColor=fx.endColor=new Color(1,.28f,.02f);
                float radius=Radius*(c<3.29f?1:1-hit);fx.widthMultiplier=.04f*radius;
                for(int k=0;k<100;k++)fx.SetPosition(k,m.root.position+Vector3.up*.13f+Quaternion.Euler(0,k*3.6f,0)*Vector3.right*radius);
            }
        }
    }
    void ResizeLab(int w,int h){
        var old=view.targetTexture;if(old){view.targetTexture=null;old.Release();Destroy(old);}
        view.targetTexture=new RenderTexture(w,h,24,RenderTextureFormat.ARGB32){antiAliasing=Refined&&!high?2:4};
        view.aspect=(float)w/h;
    }
    void SaveLab(string name, bool jpeg=false){
        var rt=view.targetTexture;var last=RenderTexture.active;
        var tmp=RenderTexture.GetTemporary(rt.width,rt.height,0,RenderTextureFormat.ARGB32);
        Graphics.Blit(rt,tmp);RenderTexture.active=tmp;
        var tex=new Texture2D(rt.width,rt.height,TextureFormat.RGB24,false);
        tex.ReadPixels(new Rect(0,0,rt.width,rt.height),0,0);
        File.WriteAllBytes(pathLab+"/media/"+name+(jpeg?".jpg":".png"),jpeg?tex.EncodeToJPG(95):tex.EncodeToPNG());
        Destroy(tex);RenderTexture.active=last;RenderTexture.ReleaseTemporary(tmp);
    }
    IEnumerator Lab(){
        var end=new WaitForEndOfFrame();Application.runInBackground=true;QualitySettings.vSyncCount=0;Application.targetFrameRate=-1;
        if(modeLab=="protocol"){
            VaultWire.Check(Resources.Load<TextAsset>("Wire").text);
            RunnerPhysics.Verify(Resources.Load<TextAsset>("Steps").text);
            UnityEngine.Debug.Log("Motion and protocol passed");Application.Quit();yield break;
        }
        if(modeLab=="inspect" || modeLab=="inspectOld"){
            yield return InspectWorld(); Application.Quit();yield break;
        }
        if(modeLab=="captureAction"){
            yield return ActionReview();Application.Quit();yield break;
        }
        if(modeLab=="captureWalk" || modeLab=="captureJourney"){
            yield return WalkClassic();
            Application.Quit();
            yield break;
        }
        if(modeLab=="playtest"){
            const float dt=1f/60;
            Time.captureFramerate=60;
            ResizeLab(1280,720);
            for(int k=0;k<720;k++){
                int stepID=k%240;
                if(stepID==0)ResetFight();
                Vector3 move=stepID<25?(center-start[0]).normalized:Vector3.zero;
                Advance(dt,move,stepID==0?k/240:-1,stepID==10,stepID==181&&k>=240,stepID>=40&&stepID<175);
                if(stepID==15 && (dash<=.68f || active!=k/240 || Vector3.Distance(party[active].root.position,start[0])<1))throw new Exception("Dash or swap");
                if(stepID==150 && (!ring.enabled || armor>=150))throw new Exception("Strike or windup");
                if(stepID==199 && (impact<=0 || hp!=(k<240?75:100) || (k>=240&&height<=.55f)))throw new Exception("Damage or dodge");
                yield return null;yield return end;
                if(k%2==0)SaveLab("play-"+(k/2).ToString("D3"));
            }
            UnityEngine.Debug.Log("LAB PASS movement, dash, swap, strike, windup, damage, jump, dodge, reset");
            Application.Quit();yield break;
        }
        for(int i=0;i<12;i++)cast[i]=i<3?party[i]:new VaultModel(names[i%3].ToLowerInvariant());
        giants[0]=boss;giants[1]=new VaultModel("golden");effects[0]=ring;effects[1]=Instantiate(ring);
        ResizeLab(1920,1080);Place(0,'B');yield return end;
        UnityEngine.Debug.Log("LAB Ready "+Time.realtimeSinceStartup+" "+SystemInfo.graphicsDeviceName+" "+SystemInfo.graphicsDeviceType);
        if(modeLab=="captureClassic" || modeLab=="capturePolished"){
            if(Polished)DrawPolish(0,1,true);
            VerifyCrossings();
            ShowMap();
            yield return null; yield return end; SaveLab(modeLab+"0");
            view.fieldOfView=48;
            Vector3[] sites={new(31,0,-31),new(-31,0,-31),new(-31,0,31),new(31,0,31)};
            int shot=1;
            foreach(var site in sites){
                foreach(float distance in new[]{13f,33f}){
                    view.transform.position=site.normalized*distance+Vector3.up*5;
                    view.transform.LookAt(site+Vector3.up*2);
                    yield return null; yield return end; SaveLab(modeLab+shot++);
                }
            }
            view.fieldOfView=27;
            Place(2.8f,'C');
            if(Polished)DrawPolish(0,2.8f,true);
            yield return null; yield return end; SaveLab(modeLab+"9");
            Application.Quit();yield break;
        }
        if(modeLab.StartsWith("capture")){
            float[] times={0,0,0,0,0,0,2.8f,3.49f,.4f,3.02f};
            for(int i=0;i<10;i++){Place(times[i],i<6?'B':'C',i);yield return null;yield return end;SaveLab(modeLab+i);}
            if(modeLab.Contains("video")){
                ResizeLab(1280,720);
                for(int i=0;i<360;i++){Place(i/30f,'C');yield return null;yield return end;SaveLab(modeLab+"-"+i.ToString("D3"));}
            }
        }else{
            var timing=new FrameTiming[1];
            var calls=ProfilerRecorder.StartNew(ProfilerCategory.Render,"Draw Calls Count");
            var tris=ProfilerRecorder.StartNew(ProfilerCategory.Render,"Triangles Count");
            var jobs=new List<(int,int,char,int)>();
            foreach(int w in new[]{1920,960,2560,3840})foreach(char s in "CABDE")jobs.Add((w,w==960?480:w*9/16,s,0));
            foreach(int cap in new[]{60,120,0,0})jobs.Add((1920,1080,'C',cap));
            if(modeLab=="classic" || modeLab=="polished"){
                jobs.Clear();
                foreach(int width in new[]{1920,3840})foreach(int cap in new[]{0,120})
                    for(int repeat=0;repeat<3;repeat++)jobs.Add((width,width*9/16,'E',cap));
            }
            if(modeLab=="mobile"){jobs.Clear();foreach(char workload in "E")jobs.Add((960,480,workload,60));}
            if(modeLab=="tour"){
                jobs.Clear();
                foreach(char workload in "VTA")foreach(int cap in new[]{0,120})jobs.Add((1920,1080,workload,cap));
                for(int i=3;i<12;i++) cast[i].root.gameObject.SetActive(false);
                giants[1].root.gameObject.SetActive(false);
                effects[1].enabled=false;
            }
            bool windowed=modeLab.StartsWith("screen");
            if(windowed){
                jobs.Clear();
                jobs.Add((1920,1080,'C',0));
                view.targetTexture=null;
                Screen.SetResolution(1920,1080,FullScreenMode.Windowed);
                yield return null;yield return end;
                UnityEngine.Debug.Log($"Window {Screen.width}x{Screen.height} camera {view.pixelWidth}x{view.pixelHeight}");
            }
            int num=0;
            foreach(var job in jobs){
                var (w,h,s,cap)=job;
                string file=$"{pathLab}/data/{modeLab}-{s}-{w}-{cap}-{num++}.csv";
                if(File.Exists(file))continue;
                if(!windowed)ResizeLab(w,h);Application.targetFrameRate=cap==0?-1:cap;
                if(modeLab=="tour")StartTour(s);
                var sw=Stopwatch.StartNew();double last=0;bool measuring=false;
                var samples=new List<(double,double,double,long,long)>(250000);
                for(;;){
                    float seconds=(float)sw.Elapsed.TotalSeconds;
                    if(modeLab=="tour")Tour(s,seconds,Time.deltaTime);
                    else {
                        Place(seconds,s);
                        if(Polished)DrawPolish(Time.deltaTime,seconds,true);
                    }
                    FrameTimingManager.CaptureFrameTimings();
                    yield return null;yield return end;
                    double now=sw.Elapsed.TotalSeconds;
                    if(!measuring&&now>=15){measuring=true;if(modeLab=="tour")StartTour(s);sw.Restart();last=0;continue;}
                    if(!measuring)continue;
                    bool valid=FrameTimingManager.GetLatestTimings(1,timing)>0;
                    samples.Add(((now-last)*1000,valid?timing[0].cpuFrameTime:0,valid?timing[0].gpuFrameTime:0,calls.Valid?calls.LastValue:0,tris.Valid?tris.LastValue:0));last=now;
                    if(now>=60)break;
                }
                using(var writer=new StreamWriter(file+".part"))foreach(var a in samples)writer.WriteLine(FormattableString.Invariant($"{a.Item1:F5},{a.Item2:F5},{a.Item3:F5},{a.Item4},{a.Item5}"));
                File.Move(file+".part",file);UnityEngine.Debug.Log("LAB "+file);
                if(modeLab=="smoke")break;
            }
            calls.Dispose();tris.Dispose();
        }
        Application.Quit();
    }
}
