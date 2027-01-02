using System;
using System.Collections.Generic;
using System.Text;

// A QR code for a room link: byte mode, level M, versions 1 to 10 (ISO/IEC 18004).
static class RoomQr {
    static readonly int[] Ecc={0,10,16,26,18,24,16,18,22,22,26},Blocks={0,1,1,1,2,2,4,4,4,5,5};
    static int Raw(int v){int n=(16*v+128)*v+64;if(v>=2){int a=v/7+2;n-=(25*a-10)*a-55;if(v>=7)n-=36;}return n/8;}
    static byte Mul(int x,int y){int z=0;for(int i=7;i>=0;i--){z=(z<<1)^((z>>7)*0x11D);z^=((y>>i)&1)*x;}return (byte)z;}
    public static bool[,] Make(string text){
        var data=Encoding.UTF8.GetBytes(text);int v=1;
        int Room(int k)=>Raw(k)-Ecc[k]*Blocks[k];
        while(v<=10&&4+(v<10?8:16)+data.Length*8>Room(v)*8)v++;
        if(v>10)return null;
        var bits=new List<int>();
        void Put(int value,int n){for(int i=n-1;i>=0;i--)bits.Add((value>>i)&1);}
        Put(4,4);Put(data.Length,v<10?8:16);foreach(var b in data)Put(b,8);
        int cap=Room(v)*8;Put(0,Math.Min(4,cap-bits.Count));while(bits.Count%8!=0)bits.Add(0);
        for(int pad=0xEC;bits.Count<cap;pad^=0xEC^0x11)Put(pad,8);
        var words=new byte[bits.Count/8];for(int i=0;i<bits.Count;i++)words[i/8]|=(byte)(bits[i]<<(7-i%8));
        // Split into blocks and add the error correction.
        int count=Blocks[v],ecc=Ecc[v],all=Raw(v),small=count-all%count,shortLen=all/count;
        var div=new byte[ecc];div[ecc-1]=1;int root=1;
        for(int i=0;i<ecc;i++){for(int j=0;j<ecc;j++){div[j]=Mul(div[j],root);if(j+1<ecc)div[j]^=div[j+1];}root=Mul(root,2);}
        var parts=new List<byte[]>();var checks=new List<byte[]>();
        for(int i=0,k=0;i<count;i++){
            var d=new byte[shortLen-ecc+(i<small?0:1)];Array.Copy(words,k,d,0,d.Length);k+=d.Length;
            var rem=new byte[ecc];
            foreach(byte b in d){int f=b^rem[0];Array.Copy(rem,1,rem,0,ecc-1);rem[ecc-1]=0;for(int j=0;j<ecc;j++)rem[j]^=Mul(div[j],f);}
            parts.Add(d);checks.Add(rem);
        }
        var stream=new List<byte>();
        for(int i=0;i<=shortLen-ecc;i++)foreach(var d in parts)if(i<d.Length)stream.Add(d[i]);
        for(int i=0;i<ecc;i++)foreach(var c in checks)stream.Add(c[i]);
        int size=v*4+17;var m=new bool[size,size];var fixedAt=new bool[size,size]; // [x,y]
        void Set(int x,int y,bool on){if(x<0||y<0||x>=size||y>=size)return;m[x,y]=on;fixedAt[x,y]=true;}
        for(int i=0;i<size;i++){Set(6,i,i%2==0);Set(i,6,i%2==0);}
        foreach(var (cx,cy) in new[]{(3,3),(size-4,3),(3,size-4)})for(int dy=-4;dy<=4;dy++)for(int dx=-4;dx<=4;dx++){int far=Math.Max(Math.Abs(dx),Math.Abs(dy));Set(cx+dx,cy+dy,far!=2&&far!=4);}
        if(v>1){
            int n=v/7+2,step=(v*8+n*3+5)/(n*4-4)*2;var at=new int[n];at[0]=6;for(int i=n-1,p=size-7;i>0;i--,p-=step)at[i]=p;
            for(int i=0;i<n;i++)for(int j=0;j<n;j++)if(!(i==0&&j==0||i==0&&j==n-1||i==n-1&&j==0))
                for(int dy=-2;dy<=2;dy++)for(int dx=-2;dx<=2;dx++)Set(at[i]+dx,at[j]+dy,Math.Max(Math.Abs(dx),Math.Abs(dy))!=1);
        }
        void Format(int mask){
            int d=mask,rem=d;for(int i=0;i<10;i++)rem=(rem<<1)^((rem>>9)*0x537); // level M is 00
            int f=(d<<10|rem)^0x5412;bool B(int i)=>((f>>i)&1)!=0;
            for(int i=0;i<=5;i++)Set(8,i,B(i));Set(8,7,B(6));Set(8,8,B(7));Set(7,8,B(8));for(int i=9;i<15;i++)Set(14-i,8,B(i));
            for(int i=0;i<8;i++)Set(size-1-i,8,B(i));for(int i=8;i<15;i++)Set(8,size-15+i,B(i));Set(8,size-8,true);
        }
        Format(0);
        if(v>=7){int rem=v;for(int i=0;i<12;i++)rem=(rem<<1)^((rem>>11)*0x1F25);int f=v<<12|rem;for(int i=0;i<18;i++){bool on=((f>>i)&1)!=0;int a=size-11+i%3,b=i/3;Set(a,b,on);Set(b,a,on);}}
        int bit=0;
        for(int right=size-1;right>=1;right-=2){
            if(right==6)right=5;
            for(int k=0;k<size;k++)for(int j=0;j<2;j++){
                int x=right-j;bool up=((right+1)&2)==0;int y=up?size-1-k:k;
                if(!fixedAt[x,y]&&bit<stream.Count*8){m[x,y]=((stream[bit>>3]>>(7-(bit&7)))&1)!=0;bit++;}
            }
        }
        // Any mask is readable. This one breaks up the padding well.
        Format(2);
        for(int y=0;y<size;y++)for(int x=0;x<size;x++)if(!fixedAt[x,y]&&x%3==0)m[x,y]=!m[x,y];
        return m;
    }
}
