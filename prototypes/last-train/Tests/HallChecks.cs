using System;
sealed partial class TrainJourney {
    public static void HallChecks(){
        int seams=0;
        void Near(double a,double b){
            if(!(Math.Abs(a-b)<1e-8))throw new Exception($"Hall seam {a} vs {b}");
        }
        for(int size=5;size<=12;size++)for(int door=0;door<size;door++){
            Near(TrainBay.Travel(door,(door+1)%size,size),1);
            Near(TrainBay.Travel(door,(door+size-1)%size,size),-1);
            Near(TrainBay.Travel(door,door,size),0);
            Near(TrainBay.Travel(door,(door+2)%size,size),0);
            for(int k=-3;k<3;k++){
                var a=new TrainBay(size,door,k);
                var b=new TrainBay(size,door,k+1);
                if(a.right-a.left<2.3)throw new Exception("Narrow lounge");
                var outer=a.Point(2.2,0);
                var next=b.Point(-2.2,0);
                Near(outer.x,next.x);Near(outer.z,next.z);
                var inner=a.Point(a.right,3.8);
                var edge=b.Point(b.left,3.8);
                Near(inner.x,edge.x);Near(inner.z,edge.z);
                int seat=((door+k)%size+size)%size;
                bool Bend(int i)=>i==(size+1)/2-1||i==size-1;
                Near(b.yaw-a.yaw,Bend(seat)||Bend((seat+1)%size)?.53:0);
                seams++;
            }
        }
        Console.Error.WriteLine($"Train hall: {seams} inner and outer joints across 5–12 seats");
    }
}
