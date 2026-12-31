using System;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    const long PatrolBudget=15000;
    long remaining,until,lastStep,stageStart;
    int door;
    bool walking,concealed,inside,physical,committed,planted;
    void ResetPatrol(){
        walking=concealed=inside=false;
        stageStart=now();remaining=PatrolBudget;lastStep=stageStart-200;
        if(phase=="moves")committed=planted=false;
    }
    string Job(int i){
        bool response=phase=="responses";
        if(!alive[i]||(!response&&phase!="moves"&&phase!="special"))return null;
        var role=roles[i];
        if(Bad(role))return response||moonClosed?null:rotation[0]==i?"attack":"scout";
        if(role=="passenger")return round>1?"scout":null;
        if(role=="speaker"||role=="careful"||role=="trainee")return "scout";
        if(role=="inspector")return currentEvent=="power-cut"||night.moves[i].power=="check"&&i==0?null:"check";
        if(response)return role=="conductor"?"manifest":role=="medic"&&!night.Stopped(i)?"medicine":null;
        return role switch{
            "guard"=>"guard","porter"=>"post","steward"=>"pill",
            "brave" when !spent[i]||i!=0&&night.moves[i].power=="cover"=>"cover",_=>null
        };
    }
    int Offset(int from,int to){
        int d=to-from;
        return Math.Abs(d)>size/2?d-Math.Sign(d)*size:d;
    }
    // The web practice patrol uses one-based seats and eight 1.25 s stages.
    // Derive the current stage from time so UI redraws never advance a scout.
    (int seat,bool visiting,int dir) Location(int i,long time){
        var move=night.moves[i];
        string job=Job(i);
        if(job==null)return (-1,false,0);
        if(!Bad(roles[i])&&(job=="scout"||job=="check")){
            if(phase!="moves")return (-1,false,0);
            long age=time-stageStart-3000-((i+1)*1733%(NightLimit/2));
            if(age<0||age>=10000)return (-1,false,0);
            int stage=(int)(age/1250),dir=i%2==0?1:-1;
            return ((i+dir*stage+2*size)%size,false,stage==0?0:dir);
        }
        int target=Bad(roles[i])?move.attack:move.target;
        long elapsed=time-PatrolStart(i);
        if(target<0||elapsed<0||elapsed>=PatrolBudget)return (-1,false,0);
        int d=Offset(i,target),steps=(int)(elapsed/PatrolStep);
        if(steps>=Math.Abs(d)+3)return (-1,false,0);
        return ((i+Math.Sign(d)*Math.Min(steps,Math.Abs(d))+size)%size,steps>Math.Abs(d),steps==0?0:Math.Sign(d));
    }
    System.Collections.Generic.IEnumerable<(int seat,int dir,int ally)> Nearby(long time){
        if(!walking||inside)yield break;
        var figures=Live.Where(i=>i!=0).Select(i=>(i,pos:Location(i,time)))
            .Where(x=>x.pos.seat>=0&&!x.pos.visiting&&Math.Abs(Offset(door,x.pos.seat))<=3)
            .OrderBy(x=>x.pos.seat).ThenBy(x=>x.pos.dir);
        foreach(var x in figures)
            yield return (x.pos.seat,x.pos.dir,Bad(roles[0])&&Bad(roles[x.i])?x.i:-1);
    }
    void Home(){
        remaining=Math.Max(0,until-now());
        walking=concealed=inside=false;
    }
    void Walk(int dir){
        long t=now();
        if(t-lastStep<200)return;
        door=(door+size+dir)%size;lastStep=t;concealed=false;
    }
    void ChooseDoor(string job){
        Home();
        if(Bad(roles[0])){
            committed=job=="attack";Propose(door);return;
        }
        Commit(0,job,door);
        if(phase=="moves")Settle();else Dawn();
    }
    void Corridor(PartyTable.View v){
        string job=Job(0);
        if(job==null)return;
        long time=now();
        if(!walking){
            if(remaining>0&&readyAt<=time&&arriveAt<=time&&searchEnd<=time)
                Add("Walk corridor",()=>{door=0;walking=true;until=now()+remaining;});
            else if(remaining==0)v.detail+=" Patrol ended.";
            else v.poll=true;
            return;
        }
        actions.Clear();labels.Clear();
        v.poll=true;v.phase="Night "+round+"    /    Corridor";
        bool empty=inside&&(job=="check"||job=="attack");
        v.detail=$"{Title(job)}    /    {(until-time)/1000f:0.0}s    /    Door {door+1}    {Name(door)}";
        v.map=Enumerable.Range(0,size).Select(i=>new PartyTable.MapItem{
            x=10+275*(i%6),y=20+420*(i/6),w=272,h=360,
            label=(door==i?"▶ ":"")+(i+1)+(alive[i]?"":" ×")
        }).ToArray();
        var figures=Nearby(time).Select(x=>(offset:Offset(door,x.seat),x.dir,ally:x.ally<0?null:Name(x.ally))).ToArray();
        v.activity=new TrainPatrol{
            inside=inside,empty=empty,hidden=concealed,door=door,budget=Math.Max(0,until-time)/(float)PatrolBudget,
            bays=Enumerable.Range(0,size).Select(i=>(offset:Offset(door,i),seat:i,open:alive[i]))
                .Where(x=>Math.Abs(x.offset)<=3).ToArray(),figures=figures
        };
        if(inside){
            if(empty){
                v.detail+="\nEmpty cabin";
                Add(job=="check"?"Dust for traces":"Plant bomb",()=>{planted=job=="attack";ChooseDoor(job);});
            }else foreach(var option in Options(0,phase=="responses").Where(o=>o.target==door))
                Add(Title(option.power)+" "+Name(door),()=>ChooseDoor(option.power));
            Add("Leave cabin",()=>inside=false);
        }else{
            var nearby=figures.Select(x=>"Door "+((door+x.offset+size)%size+1)+"  "+
                (x.ally??"Figure")+(x.dir<0?" ←":x.dir>0?" →":""));
            v.detail+="\n"+(concealed?"Hidden":"In the aisle")+"    "+string.Join("  ·  ",nearby.DefaultIfEmpty("Quiet"));
            Add("Step left",()=>Walk(-1));Add("Step right",()=>Walk(1));
            Add(concealed?"Show yourself":"Hide",()=>concealed=!concealed);
            if(door!=0&&alive[door]){
                if(job=="scout"){
                    if(Bad(roles[0])&&!concealed)Add("Mark door",()=>ChooseDoor(job));
                }else if(job=="check"||job=="attack")
                    Add("Enter cabin",()=>{if(Location(door,now()).seat>=0)inside=true;else ChooseDoor(job);});
                else if(Options(0,phase=="responses").Any(o=>o.target==door))Add("Enter cabin",()=>inside=true);
                else v.detail+="\nNo eligible action at this door.";
            }
        }
        Add("Return home",Home);
    }
}
