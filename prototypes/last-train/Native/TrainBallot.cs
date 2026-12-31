using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// A sealed view must not carry even the order, weight or number of votes.
sealed class TrainBallot {
    public readonly (string voter,string target,int weight)[] rows;
    public readonly string title,alignment;
    public readonly TrainDeparture departure;
    public TrainBallot(string title,(string voter,string target,int weight)[] rows,string alignment,TrainDeparture departure=null){
        this.departure=departure;
        this.title=title;this.rows=rows;this.alignment=alignment;
    }
}

sealed partial class TrainJourney {
    (string voter,string target,int weight)[] publicVotes;
    string ballotText,outcome;
    long revealAt;

    void PresentBallot(PartyTable.View v){
        bool result=phase=="result";
        string alignment=null;
        if(result&&removedSeat>=0){
            if(now()>=revealAt)alignment=TrainNight.Bad(roles[removedSeat])?"Saboteur":"Good";
            else v.poll=true;
        }
        string title=result?(removedSeat<0?"Nobody removed":Name(removedSeat)+" removed"):"Tied ballot";
        v.activity=new TrainBallot(title,publicVotes,alignment,result&&removedSeat>=0?
            new TrainDeparture(removedSeat,now,revealAt-7000):null);
        // Preserve appended last words and the usual event, reaction and clock banners.
        v.detail=outcome??"";
        if(result&&removedSeat>=0&&alignment==null)v.detail+="\nAlignment pending";
        if(ballotText!=null&&ledger.StartsWith(ballotText,StringComparison.Ordinal))
            v.detail+=ledger.Substring(ballotText.Length);
        else if(ballotText==null)v.detail+="\n"+ledger;
    }
}
#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    static readonly string[] honoursLabels={"Sharpest Eye","Best Liar","Guardian"};
    static readonly string[] honoursRules={"Most votes on Saboteurs","Best hidden Saboteur","Most attacks stopped"};
    partial void DrawTrainBallot(ref float inset){
        if(state.activity is TrainAwards awards){
            inset=504;
            for(int i=0;i<3;i++){
                float y=369+62*i;
                Box(new Rect(55,y,490,59),new Color(.09f,.18f,.22f));
                Box(new Rect(55,y,4,59),Gold);
                Label(new Rect(63,y,205,32),honoursLabels[i],19,Gold);
                Label(new Rect(63,y+27,205,30),honoursRules[i],14,Color.white);
                Label(new Rect(270,y,270,59),awards.recipients[i],16,Color.white);
            }
            return;
        }
        if(!(state.activity is TrainBallot ballot))return;
        inset=728;
        Color brass=new Color(.91f,.71f,.37f);
        Box(new Rect(54,370,704,183),new Color(.28f,.17f,.13f));
        Box(new Rect(57,373,698,177),new Color(.055f,.135f,.16f));
        Label(new Rect(63,374,686,34),ballot.title+(ballot.alignment==null?"":"    /    "+ballot.alignment),20,brass);
        if(ballot.rows==null){
            Label(new Rect(68,425,676,45),"SEALED BALLOTS",22,Gold);
            Label(new Rect(68,474,676,45),"Votes open in the final journey log.",18,Color.white);
            return;
        }
        for(int i=0;i<ballot.rows.Length;i++){
            var row=ballot.rows[i];
            float x=64+230*(i/4),y=410+34*(i%4);
            Box(new Rect(x,y,225,31),row.weight==2?new Color(.36f,.19f,.12f):Ink);
            Label(new Rect(x,y,91,31),row.voter,16,Color.white);
            Label(new Rect(x+91,y,34,31),row.weight==2?"×2":">",16,brass);
            Label(new Rect(x+125,y,100,31),row.target,16,Gold);
        }
    }
}
#endif
