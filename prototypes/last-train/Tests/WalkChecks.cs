using System;
sealed partial class TrainJourney {
    public static void WalkChecks(){
        int crossings=0,rays=0;
        void Check(bool ok,string why){if(!ok)throw new Exception(why);}
        for(int n=5;n<=12;n++)foreach(int dir in new[]{1,-1})foreach(int fps in new[]{30,60,120}){
            var w=new TrainWalk();
            int at=0;
            w.Sync(n,at);
            double dt=1d/fps;
            for(int i=0;i<2*n;i++){
                int request=0;
                for(int j=0;j<fps*2&&request==0;j++){
                    request=w.Move(dt,dir,i%2==0?.65:-.65,false);
                    var p=w.Position;
                    Check(w.Open(p.x,p.z),"Traveller left the corridor");
                    if(j%6==0)for(int k=-110;k<=110;k+=11){
                        double yaw=new TrainBay(n,at,w.Bay).yaw+k*Math.PI/180;
                        double room=w.Clearance(p.x,p.z,yaw);
                        Check(room>=.1&&room<=3.31,"Camera reach");
                        Check(w.Open(p.x-room*Math.Sin(yaw),p.z-room*Math.Cos(yaw)),"Camera beyond wall");
                        if(room<3.29)Check(!w.Open(p.x-(room+.1)*Math.Sin(yaw),p.z-(room+.1)*Math.Cos(yaw)),"Unnecessary camera clipping");
                        rays++;
                    }
                }
                Check(request==dir&&w.Bay==dir,"Wrong door");
                var old=w.Position;
                for(int j=0;j<10;j++)Check(w.Move(dt,dir,0,false)==0&&old==w.Position,"Duplicate pending step");
                double x=w.along,z=w.depth;
                at=(at+n+dir)%n;
                Check(w.Sync(n,at)&&w.Bay==0&&w.along==x&&w.depth==z,"Jump on acknowledgement");
                crossings++;
            }
            Check(at==0,"Wrap");
        }
        var walk=new TrainWalk();
        walk.Sync(12,2);
        for(int i=0;i<600&&walk.Bay==0;i++)walk.Move(1d/120,1,0,false);
        Check(walk.Bay==1&&walk.Request==0,"Early request");
        for(int i=0;i<60;i++)Check(walk.Move(1d/120,-1,0,false)==0,"Spurious reversal step");
        Check(walk.Bay==0,"Return across seam");
        walk.Reject();
        Check(walk.Move(.016,1,0,true)==1,"Hidden exit");
        Check(!walk.Sync(12,3)&&walk.Bay==0&&walk.Move(.016,0,0,false)==0,"Reversed confirmed hidden exit");
        Check(walk.Move(.016,-1,0,true)==-1,"Second hidden exit");
        walk.Reject();
        Check(walk.Request==0&&walk.Bay==0&&walk.along==0,"Rejected request");
        for(int i=0;i<60;i++)walk.Move(.016,0,1,false);
        Check(walk.depth==3.3&&walk.Clearance(0,-3.3,0)<=.2,"Lounge collision");
        for(int i=0;i<100;i++)walk.Move(.016,0,-1,false);
        Check(walk.depth==.62,"Door collision");
        Console.Error.WriteLine($"Train walk: {crossings} confirmed crossings and {rays} camera rays");
    }
}
