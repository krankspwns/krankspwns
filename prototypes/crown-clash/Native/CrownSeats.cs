using System;

// Where each seat's cards sit, in the attacks' own 1280-wide space. The detailed view uses a grid of
// four columns. The green table supplies its own places while it builds or draws an attack.
static class CrownSeats {
    public struct Spot {public float x,y,width;}
    public const float Scale=1280f/844;
    [ThreadStatic] public static Spot[] table;
    static float Left(int seat,int columns)=>48+seat%columns*(1188f/columns);
    public static float X(int seat,int columns,int cards)=>table!=null?table[seat].x:Left(seat,columns)+29+22*(cards-1);
    public static float Y(int seat,int columns)=>table!=null?table[seat].y:342+seat/columns*112;
    // The middle of the seat's whole panel.
    public static float MidX(int seat,int columns)=>table!=null?table[seat].x:Left(seat,columns)+(1188f/columns-9)/2;
    public static float MidY(int seat,int columns)=>table!=null?table[seat].y:356+seat/columns*112;
    public static float PanelLeft(int seat,int columns)=>table!=null?table[seat].x-table[seat].width/2:Left(seat,columns);
    public static float PanelTop(int seat,int columns)=>table!=null?table[seat].y-38:304+seat/columns*112;
    public static float PanelWidth(int seat,int columns)=>table!=null?table[seat].width:1188f/columns-9;
    public static int Side(int seat,int columns)=>table!=null?(table[seat].x<=640?1:-1):seat%columns<(columns+1)/2?1:-1;

    // ---- the green table, in its 844 by 390 layout ----
    public struct Place {public float x,top,panel,tall,card,cardY,lean;public bool two;}
    // The k-th opponent from the left. One arc up to six opponents, then two lines.
    public static Place Opponent(int k,int others,int row){
        int n=CrownArena.Rows[row];
        bool two=others>6;
        int line=two?(others+1)/2:others,tier=two?k/line:0,col=two?k%line:k,count=two?Math.Min(line,others-tier*line):others;
        var p=new Place{two=two,panel=Math.Min(182,(730f-(line-1)*4)/Math.Max(1,line))};
        p.card=two?Math.Min(24,(p.panel-16)/(1+.86f*(n-1))):Math.Min(new float[]{46,46,38,32}[row],(p.panel-26)/(1+.86f*(n-1)));
        p.tall=two?89:103+p.card*1.41f;
        p.lean=count>1?(col-(count-1)*.5f)/((count-1)*.5f):0;
        p.x=421+(col-(count-1)*.5f)*(p.panel+4);
        p.top=(two?50+tier*92:55)-(1-p.lean*p.lean)*(two?2:6);
        p.cardY=two?p.top+34+p.card*.705f:p.top+88+p.card*.705f;
        return p;
    }
    public static (float x,float y,float card) Own(int row){
        int n=CrownArena.Rows[row];
        float w=CrownArena.HandWidth(row,838,384,true,true);
        return (421.5f,331-w*1.43f/2-(n==3?4:0),w);
    }
    // Attack targets for everyone on the table. Seat 0 is you.
    public static Spot[] Spots(int[] seats,int names,int row){
        var spots=new Spot[names];
        for(int i=0;i<names;i++)spots[i]=new Spot{x=640,y=230,width=150};
        int others=0,k=0;
        foreach(int s in seats)if(s!=0)others++;
        foreach(int s in seats){
            if(s==0){var o=Own(row);spots[0]=new Spot{x=o.x*Scale,y=o.y*Scale,width=170*Scale};continue;}
            var p=Opponent(k++,others,row);
            spots[s]=new Spot{x=p.x*Scale,y=p.cardY*Scale,width=p.panel*Scale};
        }
        return spots;
    }
}
