using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text.Json;

static class MotionChecks {
    static void Check(bool ok){if(!ok)throw new Exception("Invalid fitting room motion");}
    public static void Run(){
        string root=Path.GetFullPath("../../../../Runtime/Resources",AppContext.BaseDirectory);
        int models=0,tracks=0;
        foreach(string file in Directory.GetFiles(Path.Combine(root,"Roster"),"*.bytes")){
            using var input=new GZipStream(File.OpenRead(file),CompressionMode.Decompress);
            using var reader=new StreamReader(input);
            using var header=JsonDocument.Parse(reader.ReadLine());
            var nodes=header.RootElement.GetProperty("nodes");
            var data=File.ReadAllBytes(Path.Combine(root,"Motion",Path.GetFileName(file)));
            var motion=new RosterMotion(data,nodes.GetArrayLength());
            Check(motion.scale>0&&motion.scale<=TableDisplay.FittingScale);
            var axes=new float[nodes.GetArrayLength()][];
            foreach(var clip in motion.clips){
                Check(clip.Select(t=>t.node).Distinct().Count()==clip.Length);
                foreach(var track in clip){
                    tracks++;
                    axes[track.node]??=track.axis;
                    Check(axes[track.node].SequenceEqual(track.axis));
                    var keys=track.keys;
                    for(int i=0;i<keys.Length;i+=RosterMotion.Stride){
                        var (a,b,f)=track.Window(keys[i]);
                        Check((a==i&&f==0)||(b==i&&f==1));
                        float norm=0;
                        for(int k=4;k<8;k++)norm+=keys[i+k]*keys[i+k];
                        Check(Math.Abs(norm-1)<.0001f);
                        if(i==0)continue;
                        var mid=track.Window((keys[i]+keys[i-RosterMotion.Stride])*.5f);
                        Check(mid.a==i-RosterMotion.Stride&&mid.b==i&&Math.Abs(mid.fraction-.5f)<.001f);
                    }
                }
            }
            models++;
        }
        Check(models==46&&tracks==1156);
        Console.WriteLine($"{models*3} preview clips and {tracks} tracks passed");
    }
}
