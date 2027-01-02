using System;
using System.Collections.Generic;
using System.Linq;
using static System.Math;

// Integer cell reservations and random draws follow the legacy five-section course.
sealed partial class TrainCourse {
    public sealed class Block {
        public string kind;
        public int x,y,z,ax,az;
        public double hx=.5,hz=.5,cx,cy,cz,period,phase,bx,bz;
        public bool wide;
        public bool Moving=>period>0;
        public void Reset(){cx=x;cy=y;cz=z;}
    }
    public readonly List<Block> blocks=new();
    public readonly Block[] route;
    public readonly string theme;
    public readonly uint seed;
    uint state;
    int x=1,y,z,heading;
    bool bad;
    readonly HashSet<(int,int,int)> taken=new();
    static readonly (int,int)[] Directions={(1,0),(0,1),(-1,0),(0,-1)};
    double Draw(){
        unchecked{
            uint a=state+=0x6d2b79f5;
            uint t=(a^(a>>15))*(1|a);
            t=(t+(t^(t>>7))*(61|t))^t;
            return (t^(t>>14))/4294967296.0;
        }
    }
    Block Put((int x,int y,int z) p,string kind,bool wide=false){
        var b=new Block{x=p.x,y=p.y,z=p.z,kind=kind,wide=wide};
        b.Reset();blocks.Add(b);taken.Add(p);return b;
    }
    public TrainCourse(uint seed){
        this.seed=state=seed;
        theme=new[]{"Midnight Station","Snowline Pass","Desert Express","Furnace Line"}[(int)(Draw()*4)];
        for(int i=-6;i<=1;i++)for(int j=-1;j<=1;j++)Put((i,0,j),"roof");
        var kinds=new List<string>{"hops","lift","slime","belt","elevator","beam","ice"};
        string first=kinds[(int)(Draw()*3)];kinds.Remove(first);
        for(int i=kinds.Count-1;i>0;i--){
            int j=(int)(Draw()*(i+1));(kinds[i],kinds[j])=(kinds[j],kinds[i]);
        }
        kinds.Insert(0,first);
        for(int level=0;level<5;level++){
            string k=kinds[level];
            int count=k=="hops"||k=="ice"?4:2;
            for(int i=0;i<count;i++)Piece(k,level,i);
            Piece("gold",level,0);
        }
        foreach(var b in blocks.Where(b=>b.kind=="gold").Reverse().Take(2))b.kind="peak";
        route=blocks.Where(b=>!b.wide&&b.kind!="roof").ToArray();
    }
    void Piece(string k,int level,int index){
        for(int attempt=0;attempt<16;attempt++){
            if(attempt>0||Draw()<.35)heading=(heading+(Draw()<.5?1:3))%4;
            var (dx,dz)=Directions[heading];
            int px=Abs(dz),pz=Abs(dx);
            (int,int,int) Cell(int n,int h=0,int side=0)=>(x+dx*n+px*side,y+h,z+dz*n+pz*side);
            var need=new List<(int,int,int)>();
            void Line(int a,int b,int h=0){for(int i=a;i<=b;i++)need.Add(Cell(i,h));}
            int len=0,up=0,push=0;
            bool wide=true,side=true;
            switch(k){
                case "lift": len=6;Line(1,6);side=wide=false;break;
                case "slime": len=4;up=3;Line(1,4);Line(1,4,3);wide=level<3;break;
                case "belt": len=5;push=Draw()<.7?(Draw()<.5?1:-1):0;Line(1,5);break;
                case "elevator":
                    len=4;up=3;need.Add(Cell(1));need.Add(Cell(1,3));
                    for(int h=0;h<6;h++)need.Add(Cell(2,h));
                    Line(3,4,3);break;
                case "beam": len=4+index;Line(1,len);break;
                case "gold": len=2;up=1;Line(1,2);Line(1,2,1);break;
                default:
                    bool ice=k=="ice";
                    up=!ice&&Draw()<.5?1:0;
                    len=up>0||Draw()<(ice?.8:.7-level*.1)?2:3;
                    wide=!ice&&Draw()>level*.2;
                    Line(1,len-1);Line(1,len,up);break;
            }
            if(side)need.Add(Cell(len,up,1));
            if(need.Any(p=>Occupied(p)))continue;
            if(k=="lift"){
                for(int i=1;i<6;i++)taken.Add(Cell(i));
                var b=Put(Cell(3),k);b.ax=dx;b.az=dz;b.period=4.2+Draw()-level*.25;b.phase=Draw()*6.28;
            }else if(k=="slime"){
                for(int i=1;i<=4;i++){taken.Add(Cell(i,1));taken.Add(Cell(i,2));}
                Put(Cell(2),k);
            }else if(k=="belt"){
                double speed=1.5+level*.15;
                for(int i=1;i<=3;i++){
                    var b=Put(Cell(i),k);
                    b.bx=push!=0?pz*push*speed:-dx*speed*.7;
                    b.bz=push!=0?px*push*speed:-dz*speed*.7;
                }
            }else if(k=="elevator"){
                for(int h=0;h<6;h++)taken.Add(Cell(2,h));
                var b=Put(Cell(2),k);b.period=5.2-level*.2;b.phase=Draw()*6.28;
            }else if(k=="beam"){
                for(int i=1;i<=3;i++)taken.Add(Cell(i+index));
                var b=Put(Cell(2+index),k);b.hx=dx!=0?1.5:.17;b.hz=dz!=0?1.5:.17;
            }
            var end=Cell(len,up);
            string surface=k=="gold"||k=="ice"?k:"stone";
            Put(end,surface);
            if(wide)Put(Cell(len,up,1),surface,true);
            else if(side)taken.Add(Cell(len,up,1));
            (x,y,z)=end;
            return;
        }
        bad=true;
    }
    bool Occupied((int x,int y,int z) p){
        for(int h=-1;h<=2;h++)if(taken.Contains((p.x,p.y+h,p.z)))return true;
        return false;
    }
}
