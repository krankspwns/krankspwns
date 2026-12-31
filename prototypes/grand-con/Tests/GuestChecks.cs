using System;
using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    static void GuestChecks(){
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
