using System;
using System.Collections.Generic;
using System.Linq;

// Museum Hide and Seek bots. They see only what their side would see: a guard
// bot needs its torch, a laser or a creeping exhibit, and otherwise guesses.
// Keep every step and random draw in the same order as lib/museum-hide-rules.js.
public sealed partial class HuntMatch {
    // The way to a point, through the next door if it is in another area.
    (double x,double z) Toward(HuntPlayer p,double tx,double tz){
        int a=museum.AreaOf(p.x,p.z),b=museum.AreaOf(tx,tz);
        if(a==b)return (tx-p.x,tz-p.z);
        var d=museum.doors[museum.nextDoor[a][b]];
        int s=d.a==a?1:-1;
        double along=d.v?p.z-d.z:p.x-d.x;
        double step=along>-.7&&along<.7?s*1.2:-s*.9;
        return d.v?(d.x+step-p.x,d.z-p.z):(d.x-p.x,d.z+step-p.z);
    }
    double WayLength(double x,double z,double tx,double tz){
        double sum=0;
        for(int hop=0;hop<8;hop++){
            int a=museum.AreaOf(x,z),b=museum.AreaOf(tx,tz);
            if(a==b)break;
            var d=museum.doors[museum.nextDoor[a][b]];
            double s=d.a==a?.2:-.2;
            double nx=d.v?d.x+s:d.x,nz=d.v?d.z:d.z+s;
            sum+=HuntRules.Dist(x,z,nx,nz);x=nx;z=nz;
        }
        return sum+HuntRules.Dist(x,z,tx,tz);
    }
    // Walk towards a point, leaning around exhibits and plinths in the way.
    (double x,double z) SteerTo(HuntPlayer p,double tx,double tz,long t){
        if(t<p.sideUntil)return (p.sx,p.sz);
        var way=Toward(p,tx,tz);
        var (dx,dz)=HuntRules.Unit(way.x,way.z);
        if(dx==0&&dz==0)return (0,0);
        double px=0,pz=0,worst=1.7;
        void Dodge(double x,double z){
            if(HuntRules.Dist(x,z,tx,tz)<.3)return;
            double ox=x-p.x,oz=z-p.z,ahead=ox*dx+oz*dz;
            if(ahead<=0||ahead>=worst)return;
            double side=ox*dz-oz*dx;
            if(side<=-1.0||side>=1.0)return;
            worst=ahead;
            double push=(1.7-ahead)*1.1+.25;
            if(side>=0){px=-dz*push;pz=dx*push;}else{px=dz*push;pz=-dx*push;}
        }
        for(int i=0;i<museum.rooms;i++)Dodge(museum.areas[i].x,museum.areas[i].z);
        foreach(var o in props)if(o.seat!=p.seat)Dodge(o.x,o.z);
        return HuntRules.Unit(dx+px,dz+pz);
    }
    void Unstick(HuntPlayer p,double ox,double oz,long t){
        bool tried=p.vx*p.vx+p.vz*p.vz>1;
        double got=HuntRules.Dist(ox,oz,p.x,p.z);
        if(tried&&got<.05)p.stuck++;else if(p.stuck>0)p.stuck--;
        if(p.stuck<8)return;
        p.stuck=0;
        double side=rng.Next()<.5?1:-1,l=Math.Sqrt(p.vx*p.vx+p.vz*p.vz);
        p.sx=-p.vz/l*side;p.sz=p.vx/l*side;p.sideUntil=t+450;
    }
    static (double,double) Face(HuntPlayer p,(double x,double z) d){
        if(d.x!=0||d.z!=0){p.fx=d.x;p.fz=d.z;}
        return d;
    }
    bool SettleIn(HuntPlayer me,long t){
        if(!Disguise(me.seat,t))return false;
        me.calmAt=(phase=="hide"?deadline:t)+1500+rng.Int(4000);
        return true;
    }
    (double,double) ThiefBot(int seat,long t){
        var me=players[seat];
        // The nearest guard who is close or looking this way.
        HuntPlayer g=null;double dg=9;
        foreach(var o in players){
            if(o.thief||t<o.frozenUntil-1500||t<o.caughtUntil)continue;
            double d=HuntRules.Dist(me.x,me.z,o.x,o.z);
            if(d>=dg||!museum.Clear(me.x,me.z,o.x,o.z))continue;
            if(d>4&&(o.fx*(me.x-o.x)+o.fz*(me.z-o.z))/d<.3)continue;
            dg=d;g=o;
        }
        if(phase=="hide")g=null;
        if(me.prop!=0){
            if(g!=null&&me.calmAt<t+1500)me.calmAt=t+1500;
            if(t<me.calmAt||phase=="hide")return (0,0);
            // The map shows thieves every torch, so wait for this room to empty.
            int a=museum.AreaOf(me.x,me.z);
            if(players.Any(o=>!o.thief&&t>=o.frozenUntil&&museum.AreaOf(o.x,o.z)==a)){me.calmAt=t+800;return (0,0);}
            Reveal(seat,t);
        }
        if(g!=null){
            if(me.grab>0&&(HuntRules.GrabTime-me.grab)/1000.0*HuntRules.GuardRun<dg-1.3)return (0,0);
            if(dg>3&&SettleIn(me,t))return (0,0);
            me.spookedUntil=t+4000;me.goal=0;
            // Pick a door this player reaches well before the guard, and stick with it.
            int a=museum.AreaOf(me.x,me.z);
            if(t>=me.fleeUntil||HuntRules.Dist(me.x,me.z,me.px,me.pz)<1.0){
                HuntMuseum.Door best=null;double lead=-1.5;
                foreach(var d in museum.doors){
                    if(d.a!=a&&d.b!=a)continue;
                    int to=d.a==a?d.b:d.a;
                    double l=HuntRules.Dist(g.x,g.z,d.x,d.z)-HuntRules.Dist(me.x,me.z,d.x,d.z);
                    foreach(var o in players)if(!o.thief&&museum.AreaOf(o.x,o.z)==to)l-=3;
                    if(l>lead){lead=l;best=d;}
                }
                if(best!=null){
                    // Aim for the far side of the next area, off to one side of its plinth.
                    var to=museum.areas[best.a==a?best.b:best.a];
                    if(best.v){me.px=to.x+(to.x-best.x)*.55;me.pz=to.z+(me.z<to.z?-2:2);}
                    else{me.px=to.x+(to.x-best.x)*.3+(me.x<to.x?-2:2);me.pz=to.z+(to.z-best.z)*.55;}
                    me.fleeUntil=t+3000;
                }
            }
            if(t<me.fleeUntil)return Face(me,SteerTo(me,me.px,me.pz,t));
            return Face(me,HuntRules.Unit(me.x-g.x,me.z-g.z));
        }
        // Out of sight: keep going until the door is well behind.
        if(t<me.fleeUntil&&phase=="live"&&HuntRules.Dist(me.x,me.z,me.px,me.pz)>=1.0&&museum.NearDoor(me.x,me.z,2.2))return Face(me,SteerTo(me,me.px,me.pz,t));
        bool hiding=phase=="hide",late=hiding&&deadline-t<2500;
        if(t<me.spookedUntil||late||hiding&&museum.AreaOf(me.x,me.z)==museum.AreaOf(me.px,me.pz)){
            int a=museum.AreaOf(me.x,me.z);
            HuntProp like=null;double near=1e9;
            foreach(var o in props){
                if(o.seat>=0||museum.AreaOf(o.x,o.z)!=a)continue;
                double d=HuntRules.Dist(me.x,me.z,o.x,o.z);
                if(d<near){near=d;like=o;}
            }
            if(like!=null){
                if(near<1.5&&SettleIn(me,t))return (0,0);
                if(near<1.0){me.spookedUntil=0;return (0,0);}
                return Face(me,SteerTo(me,like.x,like.z,t));
            }
        }
        if(hiding)return Face(me,SteerTo(me,me.px,me.pz+1.4,t));
        var want=loot.Find(o=>o.id==me.goal);
        if(want==null){
            if(loot.Count==0){me.spookedUntil=t+1000;return (0,0);}
            // Short walks beat long ones, and rooms with a guard in them can wait.
            double near=1e9;
            foreach(var o in loot){
                var a=museum.areas[o.room];
                double d=WayLength(me.x,me.z,a.x,a.z)+rng.Next()*8;
                foreach(var g2 in players)if(!g2.thief&&museum.AreaOf(g2.x,g2.z)==o.room)d+=12;
                if(d<near){near=d;want=o;}
            }
            me.goal=want.id;
        }
        var room=museum.areas[want.room];
        if(HuntRules.Dist(me.x,me.z,room.x,room.z)<1.25)return (0,0);
        return Face(me,SteerTo(me,room.x,room.z,t));
    }
    (double,double) GuardBot(int seat,long t){
        var me=players[seat];
        // Chase the nearest thief this torch shows, or one a laser has lit up.
        HuntPlayer prey=null;double near=1e9;
        foreach(var p in players){
            if(!p.thief||p.prop!=0)continue;
            double d=HuntRules.Dist(me.x,me.z,p.x,p.z);
            if(d<near&&(t<p.litUntil&&d<15||Sees(me,p.x,p.z))){near=d;prey=p;}
        }
        if(prey!=null){
            me.cx=prey.x;me.cz=prey.z;me.clueUntil=t+5000;me.check=0;
            return Face(me,SteerTo(me,prey.x+prey.vx*.2,prey.z+prey.vz*.2,t));
        }
        // An exhibit that creeps in the torchlight is no exhibit.
        foreach(var o in props){
            if(o.seat<0)continue;
            var p=players[o.seat];
            if(p.vx*p.vx+p.vz*p.vz>.1&&Sees(me,o.x,o.z))me.check=o.id;
        }
        if(me.check!=0){
            var o=props.Find(q=>q.id==me.check);
            if(o==null)me.check=0;
            else if(HuntRules.Dist(me.x,me.z,o.x,o.z)<HuntRules.Touch-.15){
                int id=me.check;
                double ox=o.x,oz=o.z;
                if(Touch(seat,id,t))me.check=0;
                Face(me,HuntRules.Unit(ox-me.x,oz-me.z));
                return (0,0);
            }else return Face(me,SteerTo(me,o.x,o.z,t));
        }
        if(t<me.clueUntil){
            // Go where the thief was last seen, then try something close to it.
            if(HuntRules.Dist(me.x,me.z,me.cx,me.cz)>2.2)return Face(me,SteerTo(me,me.cx,me.cz,t));
            me.clueUntil=0;
            // Nobody is sure which one it was: the closest three are all suspects.
            int a=museum.AreaOf(me.cx,me.cz),pick=-1,tries=rng.Int(5);
            double d0=0;
            for(int k=0;k<=tries&&k<3;k++){
                int best=-1;double d1=5;
                foreach(var o in props){
                    if(museum.AreaOf(o.x,o.z)!=a)continue;
                    double d=HuntRules.Dist(me.cx,me.cz,o.x,o.z);
                    if(d>d0&&d<d1){d1=d;best=o.id;}
                }
                if(best<0)break;
                pick=best;d0=d1;
            }
            if(pick>=0&&tries<3){me.check=pick;return (0,0);}
        }
        if(HuntRules.Dist(me.x,me.z,me.px,me.pz)<1.2){
            // Patrol reached: sometimes check something here, then pick another room.
            if(rng.Next()<.15){
                int a=museum.AreaOf(me.x,me.z);
                var here=props.Where(o=>museum.AreaOf(o.x,o.z)==a).ToList();
                if(here.Count>0)me.check=here[rng.Int(here.Count)].id;
            }
            var next=museum.areas[rng.Int(museum.areas.Length)];
            me.px=next.x+(rng.Next()-.5)*(next.x1-next.x0)*.5;me.pz=next.z+(rng.Next()<.5?-1:1)*1.6;
        }
        return Face(me,SteerTo(me,me.px,me.pz,t));
    }
}
