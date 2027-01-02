const rules=require('../../api/bridge')._rules;
const R=require('../../lib/bridge-rules');
const names=['You','Jade','Kai','Luna'],actors=['rabbit','dragon','tiger','owl'];
const card=c=>(c[1]==='T'?'10':c[1])+c[0];
const bid=c=>c==='P'?'Pass':c.replace('N','NT');
function session(){
 const room={players:names.map((name,i)=>({name,id:String(i),bot:i!==0}))};
 let actions,limit;
 function menu(){
   room.phase="menu";
   actions=[2,4,6,8].map(n=>()=>{limit=n;rules.start(room);});
   return {title:'HIDDEN ALLIANCE',phase:'Singaporean Bridge',names,actors,
    detail:'Bid for tricks, call a secret partner and follow suit. Most points wins.',
    options:[2,4,6,8].map(n=>n+' deals')};
 }
 return index=>{
  if(!actions||room.phase==='reveal'&&room.board===limit)return menu();
  actions[index]();
  const d=room.d;
  while(room.phase!=='reveal'&&d.turn!==0)rules.botMove(room);
  const view={game:'bridge',actors,names,title:'HIDDEN ALLIANCE   /   '+room.board+' of '+limit,active:d.turn,options:[]};
  actions=[];
  function add(label,fn){view.options.push(label);actions.push(fn);}
  if(room.phase==='reveal'){
    const h=room.history.at(-1);
    view.phase=h.contract?h.contract.name+(h.success?' made':' defeated')+'   /   '+names[d.declarer]+(d.partner===d.declarer?' solo':' + '+names[d.partner]):'All passed';
    view.detail=names.map((n,i)=>n+'    '+d.tricksBy[i]+' tricks     +'+h.delta[i]+'    Total '+room.scores[i]).join('\n');
    add(room.board===limit?'New match':'Next deal',()=>{room.board++;rules.startDeal(room);});
    return view;
  }
  view.cards=d.hands[0].map(card);
  view.detail=d.calls.slice(-5).map(b=>names[b.seat]+' '+bid(b.call)).join('   /   ')||'Choose your opening bid';
  if(room.phase==='bidding'){
    view.phase='Auction   /   '+R.points(d.hands[0])+' points';
    for(const call of ['P',...R.legalCalls(d.calls).bids])add(bid(call),()=>rules.doCall(room,call));
  }else if(room.phase==='calling'){
    view.phase='Call a partner card   /   Your own card means solo';
    for(const c of R.deck())add(card(c),()=>rules.doCallCard(room,c));
  }else{
    const trump=d.contract.denom==='N'?null:d.contract.denom;
    view.phase=R.contractName(d.contract)+'   /   '+names[d.declarer]+' called '+card(d.called)+'   /   '+(d.revealed?names[d.partner]:d.partner===0?'You hold the call':'Partner hidden');
    const summary=t=>t.map(p=>names[p.seat]+' '+card(p.card)).join('   ');
    view.detail=(d.lastTrick?'Last trick   '+summary(d.lastTrick.cards)+'   •   '+names[d.lastTrick.winner]+' won\n':'')+'Trick '+(d.tricks+1)+'   '+summary(d.trick);
    for(const c of R.legalCards(d.hands[0],d.trick[0]?.card[0],{trump,broken:d.trumpBroken}))add(card(c),()=>rules.doPlay(room,c));
  }
  return view;
 };
}
module.exports=session;
if(require.main===module)require('../shared-unity/pipe.cjs')(session());
