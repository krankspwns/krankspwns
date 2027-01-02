using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void InteriorChecks(){
        var walls=MuseumFloor.Walls().ToArray();
        bool Wall(double x,double y)=>walls.Any(w=>x>=w.x&&x<w.x+w.w&&y>=w.y&&y<w.y+w.h);
        Require(walls.Length==52,"Museum wall segments");
        int checks=0;
        foreach(var d in Doors){
            for(int i=0;i<d.w;i++)for(int j=0;j<d.h;j++){
                Require(!Wall(d.at.x+i+.5,d.at.y+j+.5),"Door obstructed");
                checks++;
            }
            var center=d.at.Offset(d.w/2,d.h/2);
            var map=new MuseumWorld();
            Require(map.Line(center,center),"Passage sealed");
            map.closed=d;
            Require(!map.Line(center,center),"Closed passage open");
        }
        foreach(var r in Rooms){
            void Border(Point p){
                Require(Wall(p.x,p.y)!=Doors.Any(d=>d.Has(p)),"Gap in museum perimeter");
                checks++;
            }
            for(int i=0;i<r.w;i++){Border(r.at.Offset(i+.5,-.5));Border(r.at.Offset(i+.5,r.h+.5));}
            for(int i=0;i<r.h;i++){Border(r.at.Offset(-.5,i+.5));Border(r.at.Offset(r.w+.5,i+.5));}
            var start=r.at.Offset(72,155);
            var target=r.at.Offset(r.w/2,r.h/2);
            var v=MuseumFloor.Relative(0,-1,MuseumFloor.Heading(start));
            Require(start.Offset(v.x,v.y).Distance(target)<start.Distance(target),"Initial look");
        }
        var world=new MuseumWorld();
        var slide=world.ManualStep(new Point(48,155),-10,10);
        Require(slide.x>=47&&slide.y>164,"Wall slide");
        Require(world.ManualStep(new Point(41,155),12,0).x>=52,"Wall recovery");
        var door=new Point(510,260);
        Require(world.ManualStep(door,15,0).x>520,"Cannot enter passage");
        world.closed=Doors[0];
        Require(world.ManualStep(door,15,0).x<514,"Crossed shutter");
        var f=new MuseumFloor{center=new Point(200,200)};
        var g=new MuseumFloor.Guest(new Point(320,200),"Guest",1,false);
        Require(f.ShowVisitor(g)&&!f.ShowVisitor(new MuseumFloor.Guest(g.pos,"You",1,false,true)),"Visitor projection");
        MuseumFloor.Guest At(double d,bool down=false)=>new MuseumFloor.Guest(f.center.Offset(d,0),"Walk",2,false,down:down);
        Require(f.Opacity(At(7))==0&&f.Opacity(At(8))==.12&&f.Opacity(At(25))==.5&&f.Opacity(At(37))==1,"Visitor fade");
        Require(!f.Named(At(30))&&f.Named(At(31))&&!f.Named(At(40,true))&&f.Opacity(At(12,true))==1,"Visitor labels");
        Require(MuseumFloor.Tag(.5,.5,9,out float x,out float y)&&x==640&&y==161.5,"Label anchor");
        Require(!MuseumFloor.Tag(.5,.5,-1,out _,out _)&&!MuseumFloor.Tag(.5,.1,1,out _,out _)&&!MuseumFloor.Tag(-.1,.6,1,out _,out _),"Offscreen label");
        f.vision=110;
        Require(!f.ShowVisitor(g),"Blackout leaked guest");
        Require(f.Opacity(g)==0&&!f.Named(g),"Blackout label");
        Console.Error.WriteLine($"Museum interior: {checks} boundary samples, {walls.Length} walls, {Doors.Length} closures");
    }
}
