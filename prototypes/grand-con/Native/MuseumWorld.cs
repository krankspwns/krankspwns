using System;
using System.Collections.Generic;
using System.Linq;

partial class MuseumWorld {
    public readonly struct Point {
        public readonly double x,y;
        public Point(double x,double y){this.x=x;this.y=y;}
        public Point Offset(double dx,double dy)=>new Point(x+dx,y+dy);
        public double Distance(Point b)=>Math.Sqrt((x-b.x)*(x-b.x)+(y-b.y)*(y-b.y));
        public Point Towards(Point b,double t)=>Offset((b.x-x)*t,(b.y-y)*t);
    }
    public class Spot {
        public readonly Point at;
        public readonly int w,h,kind;
        public readonly string name;
        public Spot(int x,int y,int w,int h,string name,int kind){
            at=new Point(x,y);this.w=w;this.h=h;this.name=name;this.kind=kind;
        }
        public bool Has(Point p)=>p.x>=at.x&&p.y>=at.y&&p.x<at.x+w&&p.y<at.y+h;
    }
    public static string Room(Point p)=>Rooms.FirstOrDefault(r=>r.Has(p))?.name??"Hallway";
    public Spot closed;
    const int Cols=Width/Cell,Rows=Height/Cell;
    readonly int[] previous=new int[Cols*Rows],queue=new int[Cols*Rows];
    static Point Center(int i)=>new Point((i%Cols)*Cell+Cell/2,(i/Cols)*Cell+Cell/2);
    static bool Inside(Point p){
        foreach(var o in Obstacles)if(o.Has(p))return false;
        foreach(var r in Rooms)if(r.Has(p))return true;
        foreach(var d in Doors)if(d.Has(p))return true;
        return false;
    }
    static readonly bool[] grid=Enumerable.Range(0,Cols*Rows).Select(i=>Inside(Center(i))).ToArray();
    bool Open(int i)=>grid[i]&&closed?.Has(Center(i))!=true;
    public bool Line(Point a,Point b){
        int n=(int)Math.Ceiling(a.Distance(b)/8);
        for(int i=0;i<=n;i++){
            var p=a.Towards(b,n==0?0:(double)i/n);
            if(!Inside(p)||closed?.Has(p)==true)return false;
        }
        return true;
    }
    bool Fits(Point p){
        bool Free(Point q)=>Inside(q)&&closed?.Has(q)!=true;
        return Free(p)&&Free(p.Offset(7,0))&&Free(p.Offset(-7,0))&&Free(p.Offset(0,7))&&Free(p.Offset(0,-7));
    }
    public Point ManualStep(Point from,double dx,double dy){
        // Short substeps also let a visitor recover from a map destination
        // closer to the wall than the first-person shoulder clearance.
        int count=Math.Max(1,(int)Math.Ceiling(Math.Sqrt(dx*dx+dy*dy)/4));
        dx/=count;dy/=count;
        for(int i=0;i<count;i++){
            bool clipped=!Fits(from);
            bool Can(Point p){
                if(!Line(from,p))return false;
                if(Fits(p))return true;
                if(!clipped)return false;
                double d=from.Distance(p);
                return d>0&&Fits(from.Towards(p,1+7/d));
            }
            var end=from.Offset(dx,dy);
            if(Can(end))from=end;
            else if(dx!=0&&Can(from.Offset(dx,0)))from=from.Offset(dx,0);
            else if(dy!=0&&Can(from.Offset(0,dy)))from=from.Offset(0,dy);
            else break;
        }
        return from;
    }
    bool Clear(Point a,Point b)=>Line(a,b)&&Line(a.Offset(5,0),b.Offset(5,0))&&Line(a.Offset(-5,0),b.Offset(-5,0))
        &&Line(a.Offset(0,5),b.Offset(0,5))&&Line(a.Offset(0,-5),b.Offset(0,-5));
    int Snap(Point p){
        int best=-1,c=(int)p.x/Cell,r=(int)p.y/Cell;
        double min=double.MaxValue;
        for(int y=Math.Max(0,r-2);y<=Math.Min(Rows-1,r+2);y++)
            for(int x=Math.Max(0,c-2);x<=Math.Min(Cols-1,c+2);x++){
                int i=y*Cols+x;
                double d=Center(i).Distance(p);
                if(d<min&&Open(i)){min=d;best=i;}
            }
        return best;
    }
    public Point Nearest(Point p){int i=Snap(p);return i<0?p:Center(i);}
    public Queue<Point> Route(Point from,Point to){
        int start=Snap(from),end=Snap(to);
        if(start<0||end<0||Center(end).Distance(to)>35)return null;
        Array.Fill(previous,-1);
        previous[start]=start;
        queue[0]=start;
        int count=1;
        void Visit(int i,int parent){
            if(previous[i]!=-1||!Open(i))return;
            previous[i]=parent;queue[count++]=i;
        }
        for(int i=0;i<count&&previous[end]<0;i++){
            int k=queue[i];
            if(k%Cols<Cols-1)Visit(k+1,k);
            if(k%Cols>0)Visit(k-1,k);
            if(k+Cols<queue.Length)Visit(k+Cols,k);
            if(k>=Cols)Visit(k-Cols,k);
        }
        if(previous[end]<0)return null;
        var pts=new List<Point>();
        for(int k=end;k!=start;k=previous[k])pts.Add(Center(k));
        pts.Add(Center(start));pts.Add(from);pts.Reverse();
        if(Inside(to)&&closed?.Has(to)!=true)pts.Add(to);
        var path=new Queue<Point>();
        for(int i=0;i<pts.Count-1;){
            int j=pts.Count-1;
            while(j>i+1&&!Clear(pts[i],pts[j]))j--;
            path.Enqueue(pts[j]);i=j;
        }
        return path;
    }
}
