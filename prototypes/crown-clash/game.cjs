// Local single-round practice. Scoring stays in the web game's pure evaluator.
const {evaluateRow}=require('../../api/game');
const bot=require('../../lib/crown-clash-bot');
const actors=['fox','panda','ninja','rabbit'],names=['You','Mochi','Kira','Pip'];
const seats=names.map((name,i)=>({id:String(i),name}));
const titles=['High card','Low card','Closest to 10.5','Three-card pattern'];
const sizes=[1,1,2,3];
function deal(){
 const deck=[...'SHDC'].flatMap(s=>'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ').map(r=>r+s)).concat('JK');
 for(let i=deck.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [deck[i],deck[j]]=[deck[j],deck[i]];
 }
 return seats.map((p,i)=>{
   const cards=deck.splice(0,7);
   return {...p,cards:i?bot.arrange(cards):cards,calls:i?bot.calls(seats,p.id):[],score:0,hits:0};
 });
}
const card=c=>c==='JK'?'Joker':c.slice(0,-1)+' '+({S:'Spades',D:'Diamonds',H:'Hearts',C:'Clubs'})[c.at(-1)];
function session(){
 let hands,selected,row;
 return function step(choice){
   if(!hands||row===4){hands=deal();selected=-1;row=-1;}
   else if(row<0){
     if(choice===7)selected=-1;
     else if(choice===8)hands[0].cards=bot.arrange(hands[0].cards);
     else if(selected<0)selected=choice;
     else {
       const c=hands[0].cards;
       [c[choice],c[selected]]=[c[selected],c[choice]];
       selected=-1;
     }
     if(choice===7)row=0;
     if(choice===8)selected=-1;
   }else if(hands[0].calls.length<4)hands[0].calls.push(choice===3?null:String(choice+1));
   else row++;
   const view={game:'crown-clash',title:'CROWN CLASH',actors,names,active:0};
   const layout=()=>titles.map((s,i)=>s+'   '+slice(hands[0],i).map(card).join('  /  ')).join('\n');
   if(row<0)return {...view,phase:'Arrange seven cards   /   Tap two to swap',
     cards:hands[0].cards.slice(),selected,detail:'1   High card        2   Low card        3 – 4   Closest to 10.5        5 – 7   Strongest pattern',
     options:[...hands[0].cards.map((c,i)=>(i===selected?'[ '+card(c)+' ]':card(c))),'Lock hand','Auto arrange']};
   if(hands[0].calls.length<4)return {...view,phase:'Call the loser   /   '+titles[hands[0].calls.length],
     detail:layout(),options:[...names.slice(1),'Skip call']};
   if(row===4){
     const ranked=hands.slice().sort((a,b)=>a.score-b.score);
     const tied=ranked.filter(p=>p.score===ranked[0].score);
     return {...view,phase:tied.length===4?'Draw':'Winner  /  '+tied.map(p=>p.name).join(' + '),
       active:tied.length===1?+ranked[0].id:-1,
       detail:ranked.map(p=>p.name+'     '+p.score+' penalty points     '+p.hits+' correct calls').join('\n'),
       options:['Deal again']};
   }
   const result=evaluateRow(row,hands.map(({id,name,cards})=>({id,name,cards:slice({cards},row)})));
   for(const p of hands){
     if(result.losers.includes(p.id))p.score+=result.penalty;
     if(result.losers.includes(p.calls[row]))p.hits++;
   }
   return {...view,hits:result.losers.map(Number),active:result.tie?-1:+result.losers[0],phase:titles[row]+'   /   '+(result.tie?'Tie':result.losers.map(i=>names[i]).join(' + ')+'  +'+result.penalty),
     detail:result.entries.map(e=>e.name+'    '+e.cards.map(card).join(' / ')+'    '+(e.hand??e.total??'')+'     Call: '+(names[hands[e.id].calls[row]]||'skip')).join('\n'),
     options:[row===3?'Standings':'Reveal next row']};
 };
}
function slice(p,i){const start=[0,1,2,4][i];return p.cards.slice(start,start+sizes[i]);}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
