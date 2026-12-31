using System;
using System.Collections;
using System.IO;
using UnityEngine;

public sealed partial class PartyTable {
    string checkDirectory;
    string checkFailure;
    partial void StartChecks(){
        var args=Environment.GetCommandLineArgs();
        int flag=Array.IndexOf(args,"-arcadeCheck");
        if(flag<0)return;
        if(flag+1>=args.Length||!Directory.Exists(args[flag+1])){
            Debug.LogError("Missing functional check directory");
            Application.Quit(1);return;
        }
        checkDirectory=args[flag+1];
        Application.logMessageReceived+=CheckLog;
        StartCoroutine(CheckPlayer());
    }
    void CheckLog(string message,string trace,LogType type){
        if(type==LogType.Error||type==LogType.Exception||type==LogType.Assert)checkFailure=message;
    }
    void CaptureTable(string key){
        Expect(cam&&seats?.Length==state.actors.Length,"Missing camera or actors");
        var frame=new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
        try{
            frame.ReadPixels(new Rect(0,0,Screen.width,Screen.height),0,0);
            frame.Apply();
            var pixels=frame.GetPixels32();
            int light=0,dark=0;
            for(int i=0;i<pixels.Length;i+=43){
                int sum=pixels[i].r+pixels[i].g+pixels[i].b;
                if(sum>480)light++;
                if(sum<300)dark++;
            }
            Expect(light>10&&dark>10,"Flat frame in "+key);
            using(var stream=new FileStream(Path.Combine(checkDirectory,key+".png"),FileMode.CreateNew)){
                var png=frame.EncodeToPNG();
                stream.Write(png,0,png.Length);
            }
            Debug.Log("ARCADE_FRAME "+key);
        }finally{Destroy(frame);}
    }
    IEnumerator CheckPlayer(){
        var steps=Scenario(()=>state,CaptureTable).GetEnumerator();
        float start=Time.realtimeSinceStartup;
        bool passed=false;
        while(true){
            yield return new WaitForEndOfFrame();
            try{
                Expect(error==null&&checkFailure==null,error??checkFailure);
                Expect(!privacy.Hidden,"Functional check interrupted by a hidden table");
                Expect(Time.realtimeSinceStartup-start<120,"Functional check timeout");
                if(waiting||pending!=null||state==null||Time.time-changed<.9f)continue;
                if(!steps.MoveNext()){passed=true;break;}
                Send(steps.Current);
            }catch(Exception e){Debug.LogException(e);break;}
        }
        steps.Dispose();
        Application.logMessageReceived-=CheckLog;
        if(passed)Debug.Log("ARCADE_CHECK_PASS");
        Application.Quit(passed?0:1);
    }
}
