using System;
using System.IO;

// Idle, Walk and Celebrate share bounds. Jump has separate bounds after those clips.
sealed class RosterMotion {
    public const int Stride=11;
    public sealed class Track {
        public int node;
        public float[] axis,keys;
        public (int a,int b,float fraction) Window(float t){
            int lo=0,hi=keys.Length/Stride-1;
            while(lo+1<hi){
                int mid=(lo+hi)/2;
                if(keys[mid*Stride]<=t)lo=mid;else hi=mid;
            }
            int a=lo*Stride,b=hi*Stride;
            return (a,b,a==b?0f:Math.Clamp((t-keys[a])/(keys[b]-keys[a]),0f,1f));
        }
    }
    public const int Jump=3;
    public readonly Track[][] clips=new Track[4][];
    public readonly float[] duration=new float[4];
    public readonly float scale,baseY,jumpScale,jumpY;
    public void Advance(ref int clip,ref float age,float delta){
        age+=Math.Clamp(delta,0,.06f);
        if(age<duration[clip])return;
        age-=duration[clip];
        if(clip==2||clip==Jump)clip=0;
    }
    public RosterMotion(byte[] data,int boneCount){
        using var r=new BinaryReader(new MemoryStream(data,false));
        float Read(){
            float f=r.ReadSingle();
            if(float.IsInfinity(f)||float.IsNaN(f))throw new InvalidDataException();
            return f;
        }
        int Count(int min,int max){
            float n=Read();
            if(n<min||n>max||n!=(int)n)throw new InvalidDataException();
            return (int)n;
        }
        float[] ReadValues(int count){
            var values=new float[count];
            for(int i=0;i<count;i++)values[i]=Read();
            return values;
        }
        (float size,float y) Bounds(){
            float low=Read(),high=Read(),radius=Read();
            if(low>0||high<1||radius<=0)throw new InvalidDataException();
            float size=Math.Min(TableDisplay.FittingScale,Math.Min(3.45f/(high-low),3.6f/radius));
            return (size,TableDisplay.FittingY-low*size);
        }
        (scale,baseY)=Bounds();
        for(int i=0;i<clips.Length;i++){
            if(i==Jump)(jumpScale,jumpY)=Bounds();
            duration[i]=Read();
            if(duration[i]<=0)throw new InvalidDataException();
            var tracks=clips[i]=new Track[Count(1,boneCount)];
            for(int j=0;j<tracks.Length;j++){
                int node=Count(0,boneCount-1),count=Count(1,4096);
                var track=tracks[j]=new Track{node=node,axis=ReadValues(4),keys=ReadValues(count*Stride)};
                for(int k=Stride;k<track.keys.Length;k+=Stride)
                    if(track.keys[k]<=track.keys[k-Stride])throw new InvalidDataException();
            }
        }
        if(r.BaseStream.Position!=data.Length)throw new InvalidDataException();
    }
}
