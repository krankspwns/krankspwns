using System;

partial class TrainMatch {
    static void NotebookChecks(){
        var m=new TrainMatch("cat",new Random(10));
        m.Step(-1);var v=m.Step(0);
        var b=m.book;
        if(b.Person(0)!=null||b.Person(6)!=null||b.Person(5).mark!=TrainNotebook.Mark.Unsure)
            throw new Exception("Sequential roster");
        b.Write(new string('x',9999)+"🚂");
        var note=b.Person(5);
        note.Write(new string('x',79)+"🚂");
        if(note.text.Length!=79||b.text.Length!=9999)throw new Exception("Truncated surrogate");
        note.Write("Only\nI know");
        b.Write("Only I know");
        var next=m.Step(-2);
        if(note.text!="Only I know"||next.detail!=v.detail||next.secret!=v.secret||next.draft!=v.draft)
            throw new Exception("Notes leaked");
        m.Start(0);
        if(m.book==b||m.book.text!=""||m.book.Person(5).text!="")throw new Exception("Sequential replay");
        TrainJourney.CheckNotebook();
    }
}
partial class TrainJourney {
    internal static void CheckNotebook(){
        long t=5000;
        var m=new TrainJourney("fox",new Random(300)){now=()=>t};
        for(int count=5;count<=12;count++){
            m.size=count;m.Start("inspector");
            var b=m.book;
            var entry=b.Person(count-1);
            if(entry==null||entry.mark!=TrainNotebook.Mark.Unsure||entry.path||entry.clash||b.Person(count)!=null)
                throw new Exception("Shared notebook roster");
            entry.path=entry.clash=true;entry.mark=TrainNotebook.Mark.Suspect;
            entry.Write("personal-only");b.Write("private\nline");
            m.Board(true);t+=6000;var v=m.Step(-2);
            if(m.book!=b||b.text!="private\nline"||entry.text!="personal-only"||b.Person(1).path||
                v.detail.Contains("personal-only")||v.secret.Contains("personal-only")||m.phase=="boarding")
                throw new Exception("Notes lost, exposed or clock stalled");
            m.Start("inspector");
            if(m.book==b||m.book.text!=""||m.book.Person(count-1).clash)throw new Exception("Shared replay");
        }
    }
}
