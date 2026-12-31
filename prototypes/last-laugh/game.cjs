const R=require('../../lib/hot-joker-rules');
const {randomInt}=require('node:crypto');
const names=['You','Maple','Pip','Luna','Teddy','Mochi'];
const actors=['cat','fox','rabbit','owl','bear','panda'];
function session(){
 let order,hands,placed,taker,turn,log,actions,losses=names.map(()=>0);
 function place(i){if(!hands[i].length&&!placed.includes(i))placed.push(i);}
 function deal(count){
   order=names.slice(0,count).map((_,i)=>String(i));
   hands=R.deal(order);placed=[];turn=0;log=[];
   for(const i of order){hands[i]=R.layDown(hands[i]).hand;place(i);}
   const alive=R.alive(order,hands);
   taker=alive[randomInt(alive.length)];
 }
 function draw(source,i){
   const [c]=hands[source].splice(i,1);
   const hand=hands[taker];
   hand.splice(randomInt(hand.length+1),0,c);
   const laid=R.layDown(hand);
   hands[taker]=laid.hand;
   log.push(names[taker]+' drew from '+names[source]+(laid.ranks.length?' • paired '+laid.ranks[0]:''));
   place(source);place(taker);
   taker=R.nextTaker(order,hands,taker);turn++;
 }
 return index=>{
   if(actions)actions[index]();
   const v={title:'LAST LAUGH',game:'last-laugh',names:names.slice(0,order?.length),actors:actors.slice(0,order?.length),options:[]};
   actions=[];
   function add(label,fn){v.options.push(label);actions.push(fn);}
   if(!order){
     v.phase='Pass the Joker';
     v.detail='Draw a hidden card from your neighbour. Pairs leave the table. Whoever holds the Joker at the end loses.';
     for(let n=3;n<=6;n++)add(n+' players',()=>deal(n));
   }else if(R.alive(order,hands).length===1){
     const loser=R.jokerHolder(order,hands);
     losses[loser]++;
     v.phase=names[loser]+' held the Joker';v.active=+loser;
     v.detail=[...placed,loser].map((p,i)=>(i+1)+'    '+names[p]+'     Losses '+losses[p]).join('\n');
     add('Seats',()=>{order=null;});add('Deal again',()=>deal(order.length));
   }else{
     const source=R.sourceFor(order,hands,taker);
     v.names=order.map(i=>names[i]+'   '+(hands[i].length||'Out'));
     v.active=+taker;v.phase='Turn '+(turn+1)+'   /   '+names[taker]+' draw from '+names[source];
     v.cards=hands[0].map(c=>c==='JK'?c:c.slice(1)+c[0]);
     v.detail=log.slice(-2).join('   /   ')||'Opening pairs cleared';
     if(taker==='0'){
       hands[source].forEach((_,i)=>add('Card '+(i+1),()=>draw(source,i)));
     }else add('Continue',()=>draw(source,randomInt(hands[source].length)));
     if(source!=='0'&&hands[0].length>1)add('Shuffle mine',()=>R.shuffle(hands[0]));
   }
   return v;
 };
}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
