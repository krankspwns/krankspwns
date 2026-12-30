using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using Newtonsoft.Json.Linq;

// Reads the web game's HD map files unchanged. This mirrors public/vault/hd-codec.js step for step:
// every guess must land on the same number, so keep the order of arithmetic when editing.
public static class HdCodec
{
    public sealed class Piece { public string name; public int count; public bool soft; public short[] wide; public byte[] narrow; public int[] ids; }
    public sealed class Plants { public int count; public short[] place; public byte[] look; }
    public sealed class Pack { public readonly List<Piece> pieces=new(); public readonly Dictionary<string,Plants> plants=new(); }
    static readonly string[] Streams={"ref","spot","px","py","pz","u","v","lu","lv","side","n","c"};
    const int Ref=0,Spot=1,Px=2,U=5,Lu=7,Side=9,Nor=10,Col=11,Recent=250;

    public static byte[] Unzip(byte[] raw)
    {
        if(raw.Length<2||raw[0]!=31||raw[1]!=139)return raw;
        int size=BitConverter.ToInt32(raw,raw.Length-4);
        using var zip=new GZipStream(new MemoryStream(raw),CompressionMode.Decompress);
        using var all=new MemoryStream(size>0&&size<=128<<20?size:0);
        zip.CopyTo(all);
        return all.ToArray();
    }

    public static Pack Read(byte[] file)
    {
        var data=Unzip(file);
        int size=BitConverter.ToInt32(data,0), at=4+size;
        var head=JObject.Parse(Encoding.UTF8.GetString(data,4,size));
        var from=new int[12]; var high=new int[12];
        for(int k=0;k<12;k++){
            int n=(int)head["streams"][Streams[k]];
            from[k]=at; high[k]=n; at+=k>=Px&&k<=Lu+1?2*n:n;
        }
        var pack=new Pack();
        foreach(var m in head["meshes"])
            pack.pieces.Add(new Piece{name=(string)m[0],count=(int)m[1],ids=new int[(int)m[2]],
                soft=m.Count()>3&&Truthy(m[3]),wide=new short[(int)m[1]*8],narrow=new byte[(int)m[1]*8]});
        new Walker{data=data,at=from,high=high}.Run(pack.pieces);
        foreach(var p in ((JObject)head["plants"]).Properties()){
            int n=(int)p.Value[0],q=at+(int)p.Value[1],b=at+(int)p.Value[2];
            pack.plants[p.Name]=new Plants{count=n,place=Running16(data,q,n,6),look=Running8(data,b,n,8)};
        }
        return pack;
    }
    static int Count(this JToken t)=>((JArray)t).Count;
    static bool Truthy(JToken t)=>t.Type==JTokenType.Boolean?(bool)t:t.Type==JTokenType.Integer&&(int)t!=0;

    static short[] Running16(byte[] d,int from,int n,int parts)
    {
        var made=new short[n*parts]; int all=n*parts;
        for(int c=0;c<parts;c++){int v=0;for(int i=0;i<n;i++){int j=from+c*n+i;v+=d[j]|d[j+all]<<8;made[i*parts+c]=unchecked((short)v);}}
        return made;
    }
    static byte[] Running8(byte[] d,int from,int n,int parts)
    {
        var made=new byte[n*parts];
        for(int c=0;c<parts;c++){int v=0;for(int i=0;i<n;i++){v+=d[from+c*n+i];made[i*parts+c]=unchecked((byte)v);}}
        return made;
    }

    // Three lighter index lists per piece, or null where the full one stays in use.
    public static int[][] ReadFar(byte[] file)
    {
        var d=Unzip(file); int n=BitConverter.ToInt32(d,0),from=4+n*4,T=(d.Length-from)/9,t=0;
        var lists=new int[n][];
        int Step(int c){int z=d[from+c*3*T+t]|d[from+(c*3+1)*T+t]<<8|d[from+(c*3+2)*T+t]<<16;return (z&1)!=0?-(z+1>>1):z>>1;}
        for(int i=0;i<n;i++){
            int length=BitConverter.ToInt32(d,4+i*4); if(length==0)continue;
            var l=new int[length]; int was=0;
            for(int j=0;j<length;j+=3,t++){was+=Step(0);l[j]=was;l[j+1]=was+Step(1);l[j+2]=was+Step(2);}
            lists[i]=l;
        }
        return lists;
    }

    sealed class Walker
    {
        public byte[] data; public int[] at,high;
        int Byte(int k)=>data[at[k]++];
        short Word(int k,int guess){int i=at[k]++,d=data[i]|data[i+high[k]]<<8;d=d>>1^-(d&1);return unchecked((short)(guess+d));}
        static int Clamp(int x)=>x<-32768?-32768:x>32767?32767:x;
        // Math.round in JavaScript sends halves upwards.
        static int Round(double x){if(double.IsNaN(x))return 0;x=Math.Floor(x+.5);return x<-32768?-32768:x>32767?32767:(int)x;}
        static int Face(double x)=>(int)Math.Floor(x*127+.5)+128;

        public void Run(List<Piece> meshes)
        {
            var cx=new int[Recent];var cy=new int[Recent];var cz=new int[Recent];var cv=new int[Recent];
            var g=new int[3];
            foreach(var m in meshes){
                var W=m.wide;var N=m.narrow;var I=m.ids;
                bool plain=m.name=="turf"||m.name=="gold"||m.name=="crystal", baked=m.name!="cliff"&&m.name!="crystal";
                int next=0,seen=0,last=0,pa=0,pb=0,pc=0;
                for(int t=0;t<I.Length;t+=3){
                    int first=next;
                    for(int k=0;k<3;k++){
                        int back=Byte(Ref);
                        if(back==255){back=Byte(Ref);back|=Byte(Ref)<<8;back|=Byte(Ref)<<16;}
                        I[t+k]=next-back;
                        if(back!=0)continue;
                        int v=next++,o=v*8,known=k,a=k>0?I[t]:-1,b=k>1?I[t+1]:-1,far=-1;
                        if(known==2){
                            bool inA=a==pa||a==pb||a==pc,inB=b==pa||b==pb||b==pc;
                            if(inA&&inB&&a!=b)far=pa!=a&&pa!=b?pa:pb!=a&&pb!=b?pb:pc;
                        }
                        int ao=a*8,bo=b*8,fo=far*8,gx,gy,gz;
                        if(far>=0){gx=Clamp(W[ao]+W[bo]-W[fo]);gy=Clamp(W[ao+1]+W[bo+1]-W[fo+1]);gz=Clamp(W[ao+2]+W[bo+2]-W[fo+2]);}
                        else{int p=known>0?(b>=0?bo:ao):last*8;gx=v>0?W[p]:0;gy=v>0?W[p+1]:0;gz=v>0?W[p+2]:0;}
                        int spot=Byte(Spot),twin=-1;
                        if(spot>1){int c=(seen-spot+1)%Recent;twin=cv[c];W[o]=(short)cx[c];W[o+1]=(short)cy[c];W[o+2]=(short)cz[c];}
                        else if(spot==1){W[o]=(short)gx;W[o+1]=(short)gy;W[o+2]=(short)gz;}
                        else{W[o]=Word(Px,gx);W[o+1]=Word(Px+1,gy);W[o+2]=Word(Px+2,gz);}
                        if(spot<2){int c=seen++%Recent;cx[c]=W[o];cy[c]=W[o+1];cz[c]=W[o+2];cv[c]=v;}
                        double r=0,q=0,s=0;bool flat=false;
                        if(known==2){
                            double ex=W[bo]-W[ao],ey=W[bo+1]-W[ao+1],ez=W[bo+2]-W[ao+2],dx=W[o]-W[ao],dy=W[o+1]-W[ao+1],dz=W[o+2]-W[ao+2],ee=ex*ex+ey*ey+ez*ez;
                            if(ee>0){
                                r=(dx*ex+dy*ey+dz*ez)/ee;double hx=dx-r*ex,hy=dy-r*ey,hz=dz-r*ez;q=Math.Sqrt((hx*hx+hy*hy+hz*hz)/ee);
                                if(far>=0){
                                    double fx=W[fo]-W[ao],fy=W[fo+1]-W[ao+1],fz=W[fo+2]-W[ao+2],rf=(fx*ex+fy*ey+fz*ez)/ee,kx=fx-rf*ex,ky=fy-rf*ey,kz=fz-rf*ez,kk=kx*kx+ky*ky+kz*kz;
                                    if(kk>0){flat=true;s=(hx*kx+hy*ky+hz*kz)/kk;r-=s*rf;}
                                }
                            }
                        }
                        for(int pair=0;pair<2;pair++){
                            int c=3+pair*2;
                            if(pair==1?!baked&&m.name=="crystal":plain){W[o+c]=0;W[o+c+1]=0;continue;}
                            double gu,gv;
                            if(known==2){
                                double ux=W[bo+c]-W[ao+c],uy=W[bo+c+1]-W[ao+c+1];
                                if(flat){gu=W[ao+c]+r*ux+s*(W[fo+c]-W[ao+c]);gv=W[ao+c+1]+r*uy+s*(W[fo+c+1]-W[ao+c+1]);}
                                else{
                                    gu=W[ao+c]+r*ux-q*uy;gv=W[ao+c+1]+r*uy+q*ux;
                                    double hu=W[ao+c]+r*ux+q*uy,hv=W[ao+c+1]+r*uy-q*ux;
                                    if(Byte(Side)!=0){gu=hu;gv=hv;}
                                }
                            }else{int p=known>0?ao:twin>=0&&pair==0?twin*8:last*8;gu=v>0?W[p+c]:0;gv=v>0?W[p+c+1]:0;}
                            W[o+c]=Word(pair==1?Lu:U,Round(gu));W[o+c+1]=Word((pair==1?Lu:U)+1,Round(gv));
                        }
                        int near=(known>0?(b>=0?b:a):last)*8;
                        for(int c=3;c<6;c++){int guess=v>0?N[near+c]:0;N[o+c]=unchecked((byte)(Byte(Col)+guess));}
                        last=v;
                    }
                    pa=I[t];pb=I[t+1];pc=I[t+2];
                    if(next>first){
                        int A=pa*8,B=pb*8,C=pc*8;
                        double ex=W[B]-W[A],ey=W[B+1]-W[A+1],ez=W[B+2]-W[A+2],fx=W[C]-W[A],fy=W[C+1]-W[A+1],fz=W[C+2]-W[A+2];
                        double x=ey*fz-ez*fy,y=ez*fx-ex*fz,z=ex*fy-ey*fx,l=Math.Sqrt(x*x+y*y+z*z);if(l==0)l=1;
                        g[0]=Face(x/l);g[1]=Face(y/l);g[2]=Face(z/l);
                        for(int v=first;v<next;v++)for(int c=0;c<3;c++){
                            int guess=m.soft&&v>0&&next-first<3?N[(v-1)*8+c]:g[c];N[v*8+c]=unchecked((byte)(Byte(Nor)+guess));
                        }
                    }
                }
            }
        }
    }
}
