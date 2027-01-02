using System;

partial class TrainMatch {
    static void SketchChecks(){
        var s=new TrainSketch();
        void Check(bool ok){if(!ok)throw new Exception("Notebook sketch mismatch");}
        for(int ink=1;ink<=6;ink++){
            s.Pen(ink);s.Begin(1,12,35);s.End(1);
            Check(s.At(12,35)==ink);s.Undo();
        }
        s=new TrainSketch();
        s.Begin(1,-2,20);Check(!s.Drawing&&!s.CanUndo);
        s.Begin(1,10,20);
        s.Move(1,10.3f,20);s.Move(2,100,80);s.End(2);
        Check(s.Drawing&&s.Version==1&&s.At(10,20)==1&&s.At(100,80)==0);
        s.Move(1,400,20);s.End(1);
        for(int x=10;x<=400;x++)Check(s.At(x,20)==1);
        s.Pen(2);s.Begin(1,200,0);s.Move(1,200,500);s.End(1);
        Check(s.At(200,20)==2&&s.At(200,449)==2);
        s.Pen(0);s.Begin(5,200,20);s.End(5);
        Check(s.At(200,20)==0&&s.At(229,20)==0&&s.At(231,20)==1);
        s.Undo();Check(s.At(200,20)==2&&s.At(229,20)==1);
        s.Clear();s.Clear();Check(s.Count==0&&s.CanUndo&&s.At(200,20)==0);
        s.Undo();Check(s.At(200,20)==2&&s.Count==2);
        s.Undo();Check(s.At(200,20)==1);
        s.Clear();s.Pen(6);s.Begin(3,20,20);s.Finish();
        s.Move(3,75,20);Check(s.At(20,20)==6&&s.At(75,20)==0&&!s.eraser);
        s.Undo();Check(s.Count==0&&!s.CanUndo);
        s.Begin(1,0,0);
        for(int i=1;i<=6050;i++)s.Move(1,i%2*2,0);
        int version=s.Version;s.Move(1,90,90);
        Check(s.Version==version&&s.At(90,90)==0);
    }
    static void NotebookChecks(){
        SketchChecks();
        const string literal="Medic is GOOD <b>👻</b>";
        string Read(string kind,int lang,params string[] facts)=>new TrainNotebook.Report(1,kind,"fallback",facts).Text(lang);
        foreach(int lang in new[]{1,2}){
            foreach(var roles in new[]{TrainNight.Crew,TrainNight.Passengers,TrainNight.Special,new[]{"passenger","saboteur"}})
                foreach(string key in roles){
                    var title=TrainManifest.Describe(key,lang).name;
                    if(Read("clue",lang,literal,key)!=literal+" 不可能是"+title+"。"||
                       Read("ghostReveal",lang,literal,key)!=literal+" 是"+title+"。")throw new Exception("Role disclosure");
                }
            if(!Read("check",lang,literal,"bad","dust").StartsWith(literal)||
               !Read("check",lang,literal,"bad","dust").Contains(lang==1?"灰尘":"灰塵")||
               Read("check",lang,literal,"unknown","")!="fallback"||
               Read("promotion",lang,"unknown","backup")!="fallback"||
               new TrainNotebook.Report(1,"sleep","legacy").Text(lang)!="legacy"||
               Read("blocked",lang,"check").Contains(literal)||!Read("blocked",lang,"check").Contains("未知")||
               Read("ghostWhisper",lang,literal,"Watch","A").IndexOf("Watch",StringComparison.Ordinal)<0)
                throw new Exception("Translated report");
        }
        var local=new TrainNotebook(12);
        int[] order={0,5,1,11};
        if(!local.SetCabins(order))throw new Exception("Local notebook seats");
        local.Person(1).Write("Check this claim");
        order[1]=2;
        if(local.Person(1).text==""||!local.SetCabins(new[]{0,1,5})||local.Person(2).text!="Check this claim"||
            local.Person(1).text!=""||local.Person(3)!=null)throw new Exception("Notebook reassignment");
        foreach(var invalid in new[]{new[]{0},new[]{1,0},new[]{0,0},new[]{0,-1},new[]{0,12},new[]{0,1,1}})
            if(local.SetCabins(invalid)||local.Person(2).text=="")throw new Exception("Invalid notebook order");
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
        b.Sketch.Begin(1,200,100);b.FinishSketch();
        m.Night("check",1);
        m.Step(-2);m.Step(-2);
        if(b.Reports.Count!=1||b.Reports[0].kind!="check"||b.Reports[0].night!=1||
            !b.Reports[0].Text(2).Contains("查驗")||!b.Reports[0].message.Contains(m.Name(1)))throw new Exception("Private check history");
        if(!m.LocalCard(1,0,"").Contains("查验")||!m.LocalCard(2,0,"").Contains(m.Name(1)))
            throw new Exception("Sequential private card");
        for(int i=0;i<TrainMatch.Roles.Length;i++){
            m.roles[0]=i;
            if(!m.LocalCard(2,0,"").StartsWith(TrainManifest.Describe(Roles[i].ToLowerInvariant(),2).name))
                throw new Exception("Sequential role");
        }
        m.Start(0);
        if(m.book.Reports.Count!=0)throw new Exception("Reports survived replay");
        if(m.book.Sketch.CanUndo||m.book.Sketch.At(200,100)!=0)throw new Exception("Sketch replay leak");
        if(m.book==b||m.book.text!=""||m.book.Person(5).text!="")throw new Exception("Sequential replay");
        TrainJourney.CheckNotebook();
    }
}
partial class TrainJourney {
    internal static void CheckNotebook(){
        long t=5000;
        var m=new TrainJourney("fox",new Random(300)){now=()=>t};
        foreach(bool heal in new[]{false,true})foreach(bool poison in new[]{false,true}){
            m.size=5;m.Start("passenger");m.round=1;
            m.healed=heal;m.poisoned=poison;
            m.Promote(0,"medic",true);
            string report=m.book.Reports[0].message;
            string card=m.LocalCard(2,"","Public");
            if(!card.StartsWith("醫生")||!card.Contains("支線任務")||!card.Contains("五人局替補")||
               !card.EndsWith("Public")||!card.Contains(heal?"治療已用":"治療可用"))
                throw new Exception("Shared private card");
            if(!m.book.Reports[0].Text(2).Contains(heal?"治療已用":"治療可用")||
               !m.book.Reports[0].Text(1).Contains(poison?"毒药已用":"毒药可用")||
               !report.Contains("Five-player backup")||!report.Contains("next night")||
               !report.Contains(heal?"Heal used":"Heal available")||!report.Contains(poison?"Poison used":"Poison available"))
                throw new Exception("Incomplete backup information");
            m.Start("passenger");
            m.Promote(1,"inspector");
            if(m.book.Reports.Count!=0||m.reports.Count!=0)throw new Exception("Another seat's promotion leaked");
            m.Promote(0,"inspector");
            if(!m.book.Reports[0].message.Contains("Trainee promotion")||m.book.Reports[0].message.Contains("Heal"))
                throw new Exception("Wrong promotion type");
        }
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
