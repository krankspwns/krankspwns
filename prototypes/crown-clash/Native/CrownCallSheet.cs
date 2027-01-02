using System;

// A public snapshot after the call window. No cards or future results.
sealed class CrownCallSheet {
    public enum Outcome { Skip, Pending, Tie, Hit, Miss }
    readonly int[,] targets;
    readonly Outcome[,] outcomes;
    readonly int[] points,previous;
    public readonly CrownBoard board;
    public readonly int rows;
    public readonly int[] roomSeats;
    public int Seat(int i)=>roomSeats==null?i:roomSeats[i];
    public int Count=>points.Length;
    public CrownCallSheet(int count,int[,] calls,int[][] losses,int[] penalties,int late,int revealed,CrownBoard board=null,
        int[] roomSeats=null,int[] latePoints=null){
        this.roomSeats=roomSeats;
        this.board=board;
        rows=revealed;
        targets=new int[count,4];outcomes=new Outcome[count,4];
        points=new int[count];previous=new int[count];
        for(int i=0;i<count;i++){
            points[i]=latePoints!=null?latePoints[i]:i==late?1:0;
            for(int r=0;r<4;r++){
                int target=targets[i,r]=calls[i,r];
                outcomes[i,r]=target<0?Outcome.Skip:r>=rows?Outcome.Pending:
                    losses[r].Length==0?Outcome.Tie:Array.IndexOf(losses[r],target)>=0?Outcome.Hit:Outcome.Miss;
                if(r==rows-1)previous[i]=points[i];
                if(r<rows&&Array.IndexOf(losses[r],i)>=0)points[i]+=penalties[r];
            }
        }
    }
    public int Target(int seat,int row)=>targets[seat,row];
    public int Points(int seat,bool settled)=>settled?points[seat]:previous[seat];
    public Outcome Result(int seat,int row,bool settled){
        var result=outcomes[seat,row];
        return !settled&&row==rows-1&&result!=Outcome.Skip?Outcome.Pending:result;
    }
}

sealed partial class CrownMatch {
    readonly int[][] losses=new int[4][];
    readonly int[] penalties=new int[4];
    CrownCallSheet PublicCalls()=>new CrownCallSheet(count,calls,losses,penalties,late,Math.Min(row+1,4),row==4?Board():null);
}
