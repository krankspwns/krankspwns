using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text.Json;

static class MotionChecks {
    static void Check(bool ok){if(!ok)throw new Exception("Invalid fitting room motion");}
    public static void Run(){
        string root=Path.GetFullPath("../../../../Runtime/Resources",AppContext.BaseDirectory);
        var gear=GearCatalog.Items;
        var fits=JsonSerializer.Deserialize<GearFits>(File.ReadAllText(Path.Combine(root,"GearFits.json")),
            new JsonSerializerOptions{IncludeFields=true});
        Check(fits.rows.Length==gear.Length*46&&fits.rows.Count(r=>r.hide)==208);
        Check(gear.Length==14&&gear.Select(a=>a.id).Distinct().Count()==14);
        for(int i=0;i<gear.Length;i++){
            Check(File.Exists(Path.Combine(root,"Gear",gear[i].id+".bytes")));
            Check(GearCatalog.Wrap(i-14)==i&&GearCatalog.Wrap(i+14)==i);
        }
        int models=0,tracks=0;
        foreach(string file in Directory.GetFiles(Path.Combine(root,"Roster"),"*.bytes")){
            using var input=new GZipStream(File.OpenRead(file),CompressionMode.Decompress);
            using var reader=new StreamReader(input);
            using var header=JsonDocument.Parse(reader.ReadLine());
            var nodes=header.RootElement.GetProperty("nodes");
            var id=Path.GetFileNameWithoutExtension(file);
            var names=nodes.EnumerateArray().Select(n=>n.GetProperty("name").GetString()).ToArray();
            foreach(var item in gear){
                var fit=fits.Find(id,item.id);
                Check(fit!=null&&names.Contains(fit.socket)&&(!fit.hide||names.Contains("Headpiece")));
                for(int clip=0;clip<4;clip++){
                    var frame=fit.Frame(clip);
                    Check(frame.scale>0&&frame.scale<=TableDisplay.FittingScale&&float.IsFinite(frame.height));
                    Check(frame==(clip==3?(fit.jumpSize,fit.jumpY):(fit.size,fit.y)));
                }
                foreach(var pose in new[]{fit.mount,fit.piece}){
                    Check(pose.pos.Length==3&&pose.pos.All(float.IsFinite));
                    Check(pose.scale.Length==3&&pose.scale.All(n=>n>0&&float.IsFinite(n)));
                    Check(pose.rot.Length==4&&Math.Abs(pose.rot.Sum(n=>n*n)-1)<.0001);
                }
            }
            var data=File.ReadAllBytes(Path.Combine(root,"Motion",Path.GetFileName(file)));
            var motion=new RosterMotion(data,nodes.GetArrayLength());
            Check(motion.scale>0&&motion.scale<=TableDisplay.FittingScale);
            Check(motion.clips.Length==4&&motion.jumpScale>0&&motion.jumpScale<=TableDisplay.FittingScale);
            for(int i=0;i<4;i++){
                var playback=new GearMotion();
                playback.Select(i);
                playback.Tick(motion,.05f,true,false);
                playback.Tick(motion,.05f,false,true);
                Check(playback.age==0&&playback.clip==i);
                playback.Tick(motion,.05f,false,false);
                Check(playback.age==.05f&&playback.clip==i);
                playback.age=motion.duration[i]-.01f;
                playback.Tick(motion,.03f,false,false);
                Check(playback.clip==(i>=2?0:i)&&Math.Abs(playback.age-.02f)<.0001f);
                playback.Select(i);Check(playback.age==0&&playback.clip==i);
                int selected=i;
                float age=motion.duration[i]-.01f;
                motion.Advance(ref selected,ref age,0);
                Check(selected==i&&age<motion.duration[i]);
                motion.Advance(ref selected,ref age,.5f);
                Check(selected==(i>=2?0:i)&&Math.Abs(age-.05f)<.0001f);
            }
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
        Check(models==46&&tracks==1498);
        Console.WriteLine($"{models*4} preview clips and {tracks} tracks passed");
    }
}
