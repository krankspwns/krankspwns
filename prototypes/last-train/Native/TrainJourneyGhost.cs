using System;
using System.Collections.Generic;
using System.Linq;
using static TrainNight;

sealed partial class TrainJourney {
    static readonly string[] PowerOrder={"careful","brave","witness","speaker","inspector","medic","trainee","conductor","porter","guard","steward","signalman"};
    readonly List<int> guesses=new();
    string[] jobs,original;
    bool guessing,locked;
    void ResetGuess(){
        original=roles.ToArray();guesses.Clear();jobs=null;guessing=locked=false;
    }
    void OpenGuess(){
        guessing=true;guesses.Clear();
        jobs=Bad(roles[0])?Live.Select(i=>roles[i]).Where(PowerOrder.Contains).OrderBy(r=>Array.IndexOf(PowerOrder,r)).ToArray():
            Live.Where(i=>Bad(roles[i])).Select(_=>"saboteur").ToArray();
    }
    void GuessOptions(PartyTable.View view){
        labels.Clear();actions.Clear();
        view.phase="Ghost carriage";
        view.detail="Privately match each remaining "+(Bad(roles[0])?"power":"Saboteur")+" to a different traveller. Results appear at the end.";
        view.secret+="\n"+string.Join("\n",guesses.Select((id,k)=>Title(jobs[k])+"    "+Name(id)));
        if(guesses.Count<jobs.Length){
            view.detail+="\nChoose "+Title(jobs[guesses.Count])+"    /    "+(guesses.Count+1)+" of "+jobs.Length;
            foreach(int i in Live.Where(i=>!guesses.Contains(i)&&(!Bad(roles[0])||!Bad(roles[i]))))
                Add(Name(i),()=>guesses.Add(i));
        }else Add("Lock guess",()=>{
            guessing=false;locked=true;
            reports.Add("Ghost guess    "+string.Join(", ",guesses.Select((id,k)=>Title(jobs[k])+" — "+Name(id))));
        });
        if(guesses.Count>0)Add("Undo",()=>guesses.RemoveAt(guesses.Count-1));
        Add("Cancel",()=>{guessing=false;guesses.Clear();});
    }
    string GuessResult(){
        int right=guesses.Where((i,k)=>jobs[k]=="saboteur"?Bad(roles[i]):roles[i]==jobs[k]||original[i]==jobs[k]).Count();
        return "Ghost guess    "+right+" of "+guesses.Count+" correct";
    }
}
