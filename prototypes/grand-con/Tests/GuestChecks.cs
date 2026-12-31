using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void GuestChecks(){
        var hands=new MuseumHands();
        var at=new Point(240,240);
        var nearby=new MuseumFloor.Guest(at,"Guest",4,true,moving:true);
        var floor=new MuseumFloor{guests=new[]{nearby}};
        hands.Sample(floor,1,false);
        Require(!hands.visible&&!hands.carrying,"Borrowed another guest's hands");
        for(int look=0;look<12;look++){
            floor.guests=new[]{nearby,new MuseumFloor.Guest(at,"You",look,false,own:true,moving:true)};
            hands.Sample(floor,Math.PI/18,false);
            Require(hands.visible&&hands.look==look&&!hands.carrying&&hands.Bob==.06&&
                hands.Spread==.36&&hands.Reach==.7&&hands.Angle(-1)>hands.Angle(1),"First person stride");
            floor.guests[1]=new MuseumFloor.Guest(at,"You",look,true,own:true,moving:true);
            hands.Sample(floor,1,true);
            Require(hands.carrying&&hands.Bob==0&&hands.Angle(1)==.25&&hands.Angle(-1)==.25&&
                hands.Spread==.24&&hands.Reach==.8&&Math.Abs(hands.Height+.57)<.0001,"Still carry");
            floor.feed=new[]{nearby};hands.Sample(floor,0,false);
            Require(!hands.visible&&!hands.carrying,"CCTV carry leak");
            floor.feed=null;
        }
        floor.guests[1]=new MuseumFloor.Guest(at,"You",0,true,own:true,ghost:true);
        hands.Sample(floor,1,false);
        Require(!hands.visible&&!hands.carrying,"Ghost carry leak");
        var stride=new MuseumStride();
        var left=new MuseumFloor.Guest(new Point(20,10),"Walk",2,true,moving:true);
        var right=new MuseumFloor.Guest(new Point(30,10),"Walk",2,false,moving:true);
        stride.Sample(left,Math.PI/22,false);
        Require(stride.carrying&&stride.bob==.1&&stride.swing==.7,"Full stride");
        stride.Sample(right,.1,false);
        Require(!stride.carrying&&stride.yaw==-Math.PI/2,"East facing");
        stride.Sample(left,.1,true);
        Require(stride.swing==0&&stride.bob==0&&stride.yaw==Math.PI/2,"Calm walk");
        stride=default;
        stride.Sample(right,0,false);
        Require(stride.yaw==0&&stride.swing==0,"Reappearance");
        stride.Sample(new MuseumFloor.Guest(left.pos,"Body",2,true,down:true,moving:true),.1,false);
        Require(!stride.carrying&&stride.swing==0&&stride.bob==0,"Rest pose");
        long time=81000;
        var m=new MuseumMatch("cat",()=>time,new Random(52)){size=12};
        m.Start();
        var v=m.Step(-1);
        m.Step(Array.IndexOf(v.options,"Enter museum"));
        var players=m.players;
        var looks=players.Select(p=>p.look).OrderBy(i=>i);
        Require(looks.SequenceEqual(Enumerable.Range(0,12)),"Guest looks must be unique");
        var local=players[0];
        local.pos=new Point(240,240);
        players[1].pos=new Point(260,240);
        players[1].bag=new Job(Crates[0]);
        players[2].pos=new Point(690,210);
        players[2].bag=new Job(Crates[1]);
        MuseumFloor Read()=>(MuseumFloor)m.Render().activity;
        var f=Read();
        Require(f.guests.Single(g=>g.own).look==local.look,"Local identity");
        Require(f.guests.Single(g=>g.look==players[1].look).bag,"Visible bag");
        Require(!f.guests.Any(g=>g.look==players[2].look),"Remote guest on floor");
        ((MuseumFloor)m.Render().activity).dx=1;
        time+=100;
        Require(((MuseumFloor)m.Step(-2).activity).guests.Single(g=>g.own).moving,"Keyboard stride");
        Require(!((MuseumFloor)m.Step(-2).activity).guests.Single(g=>g.own).moving,"Stopped stride");
        players[1].alive=false;
        m.bodies.Add(new Body{victim=players[1],at=players[1].pos,time=time});
        var body=Read().guests.First();
        Require(body.down&&!body.bag&&!body.ghost&&!body.own&&body.Row(0,false)==12,"Body pose");
        local.alive=false;
        f=Read();
        Require(f.guests.All(g=>g.ghost)&&f.guests.Single(g=>g.own).look==local.look,"Ghost visibility");
        foreach(bool own in new[]{false,true})foreach(bool bag in new[]{false,true}){
            var g=new MuseumFloor.Guest(local.pos,"Sample",0,bag,own,moving:true);
            int first=(own?6:0)+(bag?3:0);
            Require(g.Row(0,false)==first&&g.Row(.16f,false)==first+1&&g.Row(.49f,false)==first+2,"Stride");
            Require(g.Row(.16f,true)==first&&g.Row(.49f,true)==first,"Reduced motion");
        }
    }
}
