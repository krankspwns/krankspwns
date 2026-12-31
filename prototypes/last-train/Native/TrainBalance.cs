using System;

sealed class TrainBalance {
    readonly Random soundRandom;
    public float needle=.2f,speed,progress;
    public TrainBalance(Random random){soundRandom=random;}
    public (float,float) Step(float dt,bool lean){
        if(progress<8){
            dt=Math.Min(.05f,Math.Max(0,dt));
            speed+=((lean?-1.1f:.9f)+((float)soundRandom.NextDouble()-.5f)*2.4f)*dt;
            speed*=.96f;
            needle=Math.Min(1,Math.Max(0,needle+speed*dt*1.6f));
            if(needle<=0||needle>=1)speed*=-.3f;
            progress=Math.Max(0,progress+(needle>=.38f&&needle<=.62f?dt:-dt*.35f));
        }
        return (needle,Math.Min(1,progress/8));
    }
}
