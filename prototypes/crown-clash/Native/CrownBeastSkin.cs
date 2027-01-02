using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;

// The sculpted creature as the web stores it: one packed file each, made by tools/crown/beasts.
// No Unity types, so the same bytes can be checked outside the editor.
public sealed class CrownBeastSkin {
    public int count;
    public float[] place,normal,tint,uv,joint,weight;   // 3, 3, 4, 4 (u, v, material, shade), 4 and 4 a corner
    public ushort[] faces;
    public readonly List<(string name,string parent,BeastVec at)> joints=new List<(string,string,BeastVec)>();

    public static CrownBeastSkin Read(byte[] packed){
        byte[] raw=packed;
        if(packed[0]==31&&packed[1]==139)
            using(var zip=new GZipStream(new MemoryStream(packed),CompressionMode.Decompress))
            using(var all=new MemoryStream()){zip.CopyTo(all);raw=all.ToArray();}
        int head=BitConverter.ToInt32(raw,0),at=4+head;
        string text=Encoding.UTF8.GetString(raw,4,head);
        double Number(string key)=>Real(Regex.Match(text,"\""+key+"\":\\s*([-\\d.eE]+)").Groups[1].Value);
        var s=new CrownBeastSkin{count=(int)Number("n")};
        int n=s.count,corners=(int)Number("i");float size=(float)Number("size");
        foreach(Match m in Regex.Matches(text,"\\[\\s*\"([^\"]+)\",\\s*(?:\"([^\"]*)\"|null|0),\\s*\\[([^\\]]+)\\]\\s*\\]")){
            var p=m.Groups[3].Value.Split(',');
            s.joints.Add((m.Groups[1].Value,m.Groups[2].Value,new BeastVec(Real(p[0]),Real(p[1]),Real(p[2]))));
        }
        // Each part of a corner is stored together for all corners, which packs smaller.
        float[] Take(int items,int bytes,Func<int,float> read,int room=0,float[] into=null,int first=0){
            room=room==0?items:room;into??=new float[n*room];
            for(int c=0;c<items;c++)for(int i=0;i<n;i++)into[i*room+c+first]=read(at+(c*n+i)*bytes);
            at+=n*items*bytes;return into;
        }
        s.place=Take(3,2,o=>BitConverter.ToInt16(raw,o)*size/32767);
        s.normal=Take(3,1,o=>Math.Max(-1,(sbyte)raw[o]/127f));
        s.tint=Take(4,1,o=>raw[o]/255f);
        s.uv=Take(1,1,o=>raw[o],4,null,2);
        Take(1,1,o=>raw[o]/255f,4,s.uv,3);
        Take(2,2,o=>BitConverter.ToInt16(raw,o)/4095f,4,s.uv);
        s.joint=Take(4,1,o=>raw[o]);
        s.weight=Take(4,1,o=>raw[o]/255f);
        s.faces=new ushort[corners];
        Buffer.BlockCopy(raw,at,s.faces,0,corners*2);
        return s;
    }
    static double Real(string v)=>double.Parse(v,System.Globalization.CultureInfo.InvariantCulture);

    // Brush dabs: a solid block of leaning, toned paint strokes that repeats every eight dabs.
    public const int DabSize=64;
    public static byte[] Dabs(){
        const int size=DabSize,cells=8;const double k=cells/(double)size;
        var o=new byte[size*size*size*4];var seeds=new float[cells*cells*cells*7];
        uint seed=11;
        unchecked{for(int i=0;i<seeds.Length;i++){seed=(seed^seed>>15)*2246822519u+1640531527u;seeds[i]=(float)((seed^seed>>13)/4294967296.0);}}
        double Wave(double a,double b)=>.20*Math.Sin(a*Math.PI*.5+2*Math.Sin(b*Math.PI*.25));
        void Slab(int z){
            int at=z*size*size*4;
            for(int y=0;y<size;y++)for(int x=0;x<size;x++,at+=4){
                double px=x*k+Wave(y*k,z*k),py=y*k+Wave(z*k,x*k),pz=z*k+Wave(x*k,y*k);
                int bx=(int)Math.Floor(px-.5),by=(int)Math.Floor(py-.5),bz=(int)Math.Floor(pz-.5),best=0;double near=9;
                for(int c=0;c<8;c++){
                    int cx=bx+(c&1),cy=by+(c>>1&1),cz=bz+(c>>2),id=((cz&7)*64+(cy&7)*8+(cx&7))*7;
                    double dx=cx+.15+.7*seeds[id]-px,dy=cy+.15+.7*seeds[id+1]-py,dz=cz+.15+.7*seeds[id+2]-pz,d=dx*dx+dy*dy+dz*dz;
                    if(d<near){near=d;best=id;}
                }
                for(int c=0;c<4;c++)o[at+c]=(byte)(seeds[best+3+c]*255);
            }
        }
#if UNITY_WEBGL && !UNITY_EDITOR
        for(int z=0;z<size;z++)Slab(z);
#else
        System.Threading.Tasks.Parallel.For(0,size,Slab);
#endif
        return o;
    }

    // Four paints a material (main, second, accent, dark), one row for each strength.
    static readonly string[] kinds={"skin","fur","feather","horn","metal","eye","glow","wet","web","cloth"};
    static readonly Dictionary<string,int[]> plain=new Dictionary<string,int[]>{
        {"horn",new[]{0xfff3d8,0xd9b98a,0x8a5a3a,0x2a2030}},
        {"wet",new[]{0x1b1c28,0xffffff,0xc83a55,0x14131d}},
        {"metal",new[]{0xffd06a,0xb8702a,0xfff2c0,0x5a2f12}},
        {"skin",new[]{0x888888,0xffffff,0xff5533,0x181420}},
        {"web",new[]{0x666666,0xffffff,0xffaa44,0x222222}},
        {"cloth",new[]{0x333366,0xffffff,0xdd3344,0x111122}},
        {"feather",new[]{0x7a4a2a,0xfff6e6,0xffc24a,0x2a1812}},
        {"fur",new[]{0x888888,0xffffff,0xff8844,0x222222}},
    };
    static readonly Dictionary<string,int[][]> paints=new Dictionary<string,int[][]>{
        {"wolf fur",new[]{new[]{0x4d6285,0xdfeaf7,0x7fdcff,0x18203a},new[]{0x6e2230,0xe9c4b0,0xffa24a,0x230a16},new[]{0x37318c,0xc4c4f2,0x8ff4ff,0x120e34}}},
        {"wolf metal",new[]{new[]{0xbcd2ee,0x7d95bd},new[]{0xffc062,0xb5622a},new[]{0xe3d4ff,0x9b7cf0}}},
        {"wolf eye",new[]{new[]{0x4fe8ff,0xffb52e,0xc9a0ff}}},
        {"wolf glow",new[]{new[]{0x5cecff,0xff6a2a,0xb98bff}}},
        {"kitsune fur",new[]{new[]{0xf0812a,0xfff1dc,0xd3162f,0x3a1420},new[]{0xf3b57c,0xfff8ec,0xd3162f,0x5a1c26},new[]{0xf4efff,0xffffff,0x7a3bff,0x43308e}}},
        {"kitsune metal",new[]{new[]{0xffc64a,0xc77a1c},new[]{0xffd15a,0xc7701c},new[]{0xffe6a0,0xc79a4c}}},
        {"kitsune eye",new[]{new[]{0xffb52e,0xff5a3a,0x7ff0ff}}},
        {"kitsune glow",new[]{new[]{0x74e2ff,0xff8a4a,0xb98bff}}},
        {"kitsune cloth",new[]{new[]{0xc21d35,0xffe9d0,0xd8283f,0x5c0d1e},new[]{0xc21d35,0xffe9d0,0xd8283f,0x5c0d1e},new[]{0x5b2fc4,0xe9e0ff,0x7340e8,0x24104f}}},
        {"dragon skin",new[]{new[]{0x1fa065,0xf6d98a,0xff8a3a,0x07503f},new[]{0xc8202a,0xffcf86,0xffa030,0x5a0618},new[]{0x5a35d6,0xffe6a8,0x7cf0ff,0x1d0c5c}}},
        {"dragon fur",new[]{new[]{0xff8c2e,0xffe08a,0xf0641e,0x7a2410},new[]{0xffb52e,0xfff0a8,0xff8a1c,0x7a1c10},new[]{0x7ce8ff,0xffffff,0x5cb8ff,0x2a2a9a}}},
        {"dragon metal",new[]{new[]{0xffc84a,0xb8702a},new[]{0xffd24a,0xb8602a},new[]{0xffe6a0,0xb08aff}}},
        {"dragon eye",new[]{new[]{0xffc43a,0xffe25a,0x7ff4ff}}},
        {"dragon glow",new[]{new[]{0xffa02a,0xff5a1c,0x7cd8ff}}},
        {"eagle feather",new[]{new[]{0x8a5228,0xfff4df,0xf0b45c,0x35190f},new[]{0xc42a22,0xffe6b8,0xffb02e,0x4a0a14},new[]{0x5a33b8,0xf6ecff,0x7ce8ff,0x1c0e52}}},
        {"eagle fur",new[]{new[]{0x8a5228,0xfff8ea,0xf0b45c,0x9a7a5c},new[]{0xc42a22,0xffe9c0,0xffb02e,0x8a2a1c},new[]{0x5a33b8,0xf8f2ff,0x7ce8ff,0x6a52b0}}},
        {"eagle horn",new[]{new[]{0xfff3d8,0xd9b98a,0xffb424,0x1c1420},new[]{0xfff3d8,0xd9b98a,0xffc83a,0x2a0c14},new[]{0xfff3d8,0xd9b98a,0xffe07a,0x1a1040}}},
        {"eagle skin",new[]{new[]{0x9a6a2a,0xffffff,0xd8901c,0x2a1810},new[]{0x9a2a2a,0xffffff,0xff8a1c,0x2a0810},new[]{0x5a33b8,0xffffff,0xffd25a,0x140a38}}},
        {"eagle eye",new[]{new[]{0xffc12e,0xffe45a,0x8ff6ff}}},
        {"eagle glow",new[]{new[]{0xffd25a,0xff7a2a,0x9adfff}}},
        {"shark wet",new[]{new[]{0x3f7fa6,0xeef6f8,0xc93a55,0x123a5c},new[]{0xa8323c,0xffe4d4,0xff5a3c,0x3c0c1c},new[]{0x3446b8,0xdff2ff,0x52e8ff,0x0d1450}}},
        {"shark eye",new[]{new[]{0xff7a2a,0xffd23a,0x6cf6ff}}},
        {"shark glow",new[]{new[]{0x5cf0ff,0xff7a3a,0x9a8aff}}},
        {"ninja cloth",new[]{new[]{0x2c2f66,0x8d95cf,0xd8213f,0x0f1130},new[]{0x3a1a34,0xc08a8a,0xff7a1c,0x160a18},new[]{0x3a2a8c,0xb8a8f0,0x8f4dff,0x120c38}}},
        {"ninja skin",new[]{new[]{0xf2bf94,0xffffff,0xf0605a,0x2a1a30},new[]{0xeab184,0xffffff,0xff6a4c,0x2a141c},new[]{0xf0c4a8,0xffffff,0xe06ad8,0x221444}}},
        {"ninja metal",new[]{new[]{0xb9c6e6,0xe0b45c},new[]{0xffc25a,0xc0702a},new[]{0xcdbcff,0xffe29a}}},
        {"ninja eye",new[]{new[]{0x5ce8ff,0xffc23a,0xc79aff}}},
        {"ninja glow",new[]{new[]{0x5cf0ff,0xffb52e,0xc58aff}}},
        {"kraken wet",new[]{new[]{0x26c4c0,0xffb8c4,0xb4fff0,0x1f7fc0},new[]{0xf0605c,0xffc9b0,0xffe0a0,0xb02850},new[]{0x9a6cf0,0xffc0ea,0xa8f6ff,0x5a34c0}}},
        {"kraken metal",new[]{new[]{0xffc64a,0xb8702a},new[]{0xffd25a,0xb8602a},new[]{0xffe6a0,0xb08aff}}},
        {"kraken eye",new[]{new[]{0xffb43c,0xffc93c,0x54e6ff}}},
        {"kraken glow",new[]{new[]{0x6cf6e6,0xff8a3a,0xb98bff}}},
    };
    public sealed class Outfit {
        public readonly float[][] paint=new float[40][];
        public float[] eyes,glowing,accent,spot,lid,marks={0,0,0,0};
        public float slit,front,sharkish,scaly;
    }
    static float[] Linear(int hex){
        float One(int v){double c=v/255.0;return (float)(c<.04045?c*.0773993808:Math.Pow(c*.9478672986+.0521327014,2.4));}
        return new[]{One(hex>>16&255),One(hex>>8&255),One(hex&255),1};
    }
    public static Outfit Dress(string style,int tier){
        var o=new Outfit();
        for(int k=0;k<10;k++){
            paints.TryGetValue(style+" "+kinds[k],out var own);plain.TryGetValue(kinds[k],out var usual);
            for(int i=0;i<4;i++)o.paint[k*4+i]=Linear(own!=null&&kinds[k]!="eye"&&kinds[k]!="glow"&&i<own[tier-1].Length?own[tier-1][i]:usual!=null?usual[i]:0xffffff);
        }
        o.eyes=Linear(paints[style+" eye"][0][tier-1]);o.glowing=Linear(paints[style+" glow"][0][tier-1]);
        o.accent=Linear(tier==3?0xbf8bff:tier==2?0xff7735:0x42efff);
        o.spot=o.paint[30];o.lid=o.paint[style switch{"wolf"=>4,"kitsune"=>4,"eagle"=>5,"shark"=>28,"kraken"=>28,_=>0}];
        o.slit=(float)BeastRig.Frame(style).slit;o.front=style=="kraken"?1:0;o.sharkish=style=="shark"?1:0;o.scaly=style=="dragon"?1:0;
        int bars=style=="wolf"?tier==2?0x4a0f1e:0x8ff4ff:style=="shark"?tier==2?0x40101c:0x52e8ff:0;
        if(tier>1&&bars!=0){o.marks=Linear(bars);o.marks[3]=tier-1;}
        return o;
    }
}
