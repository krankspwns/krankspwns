using System.Linq;
using static MuseumWorld;

partial class MuseumMatch {
    string Statement(Player p){
        string room=Room(p.pos);
        if(room=="Hallway")room="hall";
        if(p.thief)return "I was checking an exhibit in the "+room+".";
        if(p.suspect>=0)return "I saw "+names[p.suspect]+" knock someone out.";
        return "I was working in the "+room+". Did anyone see someone leave?";
    }
    T PickBot<T>(T[] choices)=>choices[(int)(random.NextDouble()*choices.Length)];
    int Ballot(Player p){
        // An eyewitness remembers only their own observation, even after a meeting.
        if(p.suspect>=0&&players[p.suspect].alive)return p.suspect;
        if(!p.thief&&random.NextDouble()>=.35)return -1;
        var choices=Living.Where(q=>q!=p&&!(p.thief&&q.thief)).ToArray();
        return choices.Length==0?-1:PickBot(choices).id;
    }
    bool Investigate(Player p){
        if(!p.alive||p.thief)return false;
        var visible=bodies.Where(b=>Sees(p,b.at));
        if(p.role=="medic"&&!p.rescued){
            var fresh=visible.FirstOrDefault(b=>now-b.time<18000);
            if(fresh!=null){
                if(p.pos.Distance(fresh.at)<45)Revive(p,fresh);
                else Go(p,fresh.at);
                return true;
            }
        }
        var body=visible.FirstOrDefault();
        if(body==null)return false;
        if(p.pos.Distance(body.at)<52)Meeting(p,body);
        else Go(p,body.at);
        return true;
    }
    bool ThiefAction(Player p){
        if(p.bag==null&&now>=System.Math.Max(p.attack,attack)){
            var nearby=Living.Where(q=>q!=p&&Sees(p,q.pos)).ToArray();
            var victim=nearby.FirstOrDefault(q=>!q.thief);
            if(victim!=null&&(nearby.Length<3||random.NextDouble()<.1)){
                if(p.pos.Distance(victim.pos)<38)Knock(p,victim);
                else Go(p,victim.pos);
                return true;
            }
        }
        if(p.bag==null&&thefts<2){
            var crate=Crates.Skip(1).Take(2).FirstOrDefault(s=>p.pos.Distance(s.at)<40&&world.Line(p.pos,s.at));
            if(crate!=null&&random.NextDouble()<.18){
                thefts++;p.bag=new Job(crate,Crates[5]);return true;
            }
        }
        if(now>=sabotageReady&&random.NextDouble()<.12){Sabotage(null);return true;}
        return false;
    }
    readonly Job[] jointPlans=Statues.Select(s=>new Job(s)).ToArray();
    bool Pending(Job j){
        int joint=System.Array.IndexOf(jointPlans,j);
        return joint>=0?pulls[joint]<6000:!j.done;
    }
    static bool AtRouteEnd(Player p)=>p.path==null||p.path.Count==0||p.pos.Distance(p.path.Last())<6;
    // The web rules count the destination as standing when at most 40
    // units of the actual path remain, even on the last turn around a wall.
    bool CanStart(Player p,Point station){
        Point here=p.pos;
        if(p.path!=null){
            double left=0;
            foreach(var point in p.path){
                left+=here.Distance(point);
                if(left>40)return Near(p,station);
                here=point;
            }
        }
        return here.Distance(station)<=48&&world.Line(here,station);
    }
    void Think(Player p){
        if(p.think>now||!p.alive&&p.thief)return;
        p.think=now+650;
        if(Investigate(p)||p.thief&&ThiefAction(p))return;
        if(p.working!=null){
            if(now>=p.finishAt){
                var task=p.working;
                p.working=null;
                long age=now-p.finishAt+MuseumTasks.BotDuration(task.site.kind);
                if(age<=MuseumTasks.ChallengeLimit&&!task.done&&Near(p,task.site.at))task.done=true;
                else{
                    // Expired or displaced challenges must be opened again at the station.
                    p.plan=null;
                    Go(p,task.site.at);
                }
            }
            return;
        }
        if(p.bag!=null){
            if(p.pos.Distance(p.bag.dest.at)<42&&CanStart(p,p.bag.dest.at))Deliver(p);
            else if(AtRouteEnd(p))Go(p,p.bag.dest.at);
            return;
        }
        if(p.plan==null||!Pending(p.plan)){
            var options=p.jobs.Concat(recovery).Concat(jointPlans).Where(Pending).ToArray();
            if(options.Length==0){Go(p,PickBot(Rooms).at.Offset(120,110));return;}
            p.plan=PickBot(options);
        }
        var job=p.plan;
        if(p.pos.Distance(job.site.at)>=40||!CanStart(p,job.site.at)){
            if(AtRouteEnd(p))Go(p,job.site.at);
            return;
        }
        if(job.dest==null)p.path=null;
        int joint=System.Array.IndexOf(jointPlans,job);
        if(joint>=0)Pull(p,joint);
        else if(job.dest!=null)p.bag=job;
        else{p.working=job;p.finishAt=now+MuseumTasks.BotDuration(job.site.kind);}
    }
}
