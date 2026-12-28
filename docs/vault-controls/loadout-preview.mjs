const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const grad=(id,...colors)=>'<linearGradient id="'+id+'" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const defs=grad('mint','#bbffe9','#34f9bc','#0ccd9e','#00a893')+grad('gold','#fff8aa','#ffce42','#ff9e18','#ed6a12')+grad('ice','#cbffff','#60edff','#159bff','#2561df')+grad('rose','#ffb0cc','#ff5185','#f71b56','#c31a55')+grad('ocean','#30c7ec','#265599','#163052')+
'<radialGradient id="glass"><stop stop-color="#102145" stop-opacity=".18"/><stop offset="1" stop-color="#082340" stop-opacity=".64"/></radialGradient>';
const heart='<path fill="url(#rose)" d="M0 10C-1 8-12 2-11-5Q-9-14 0-8Q9-14 11-5C12 2 1 8 0 10Z"/><path fill="none" stroke="white" stroke-width="1.7" stroke-linejoin="round" d="M-10 0H-4L-2-4L1 4L4 0H10"/><path fill="#ffe1ea" d="M-9-4Q-9-10-3-8Z"/>';
const coin='<circle r="10.4" fill="url(#gold)"/><circle r="7.6" fill="#e37a14" stroke="#fff69e" stroke-width="1.1"/><path fill="#fff18b" d="M-6-3L-2 0L0-5L2 0L6-3L4 3H-4ZM-4 4H4V5H-4Z"/><path fill="white" d="M6-7L7-12L8-7L12-6L8-5L7-1L6-5L2-6Z"/>';
const star='<path fill="#fff" d="M0-15L4-4L14 0L4 4L0 15L-4 4L-14 0L-4-4Z"/><path fill="#85faff" d="M0 0V15L-4 4L-14 0ZM0 0V-15L4-4L14 0Z"/>';
const circ=(r,f,s='none',w=1,a='')=>'<circle r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" '+a+'/>';
import {moves} from '../../public/vault/action-icons.js';
const cyan='#7df5ff',yellow='#ffcf60',green='#68ffce',navy='#0c203ec9',dark='#0b1d38ec';
const g=(x,y,s,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const text=(x,y,t,size=10,color='white',letter=0)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" letter-spacing="${letter}">${t}</text>`;
const box=(x,y,w,h,r,f,stroke='none',sw=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${stroke}" stroke-width="${sw}"/>`;
const ring=(r,c,width=3)=>circ(r,'none',c,width,'pathLength="100" stroke-dasharray="27 3 2 18" transform="rotate(-64)"');
const progress=(r,f,c,width=3)=>circ(r,'none',c,width,`pathLength="100" stroke-dasharray="${f*100} 100" transform="rotate(-90)" stroke-linecap="round"`);
const clock='<circle r="5.5" stroke="#89ffff" stroke-width="1.5" fill="none"/><path d="M0-3V0L3 1M-2-8H2" stroke="white" fill="none" stroke-linecap="round" stroke-width="1.5"/>';
const ticks=times(24,i=>`<path transform="rotate(${i*15})" d="M0-21v${i%3?2:4}" stroke="${i%3?'#b3eaff':'#ffda8c'}" stroke-width="${i%3?.75:1.7}"/>`);
const dial=circ(25,dark,'url(#gold)',2.5)+circ(22,'url(#ocean)','#92ebff77')+ticks+
  '<path fill="#ffa038" d="M-6 0H6L0 16Z"/><path fill="#fff" d="M0-17L10 7L0 3L-10 7Z"/><path fill="#28f2ec" d="M0-17V3L10 7Z"/>'+circ(3,'#213358',yellow,1.5);
const compass=[
 box(-101,-18,202,36,18,dark,'#ffdfa4',1.4)+text(-62,-4,'BANK',8,yellow,1.5)+text(-62,11,'10 m',15)+
 text(60,-4,'N 0°',9,cyan,1)+text(67,11,'3:39',16)+g(39,5,clock,.82)+dial,
 box(-116,-19,232,38,19,dark,'#98efffc9',1.6)+g(-95,0,dial,.9)+text(-45,-4,'BANK',8,yellow,1.4)+text(-45,11,'10 m',15)+
 times(9,i=>box(-16+i*6,-13,1,i===4?7:i%2?3:5,.5,i===4?yellow:'#9fc0d8'))+text(8,10,'N 0°',12)+
 box(44,-15,68,30,15,'#12648b88','#71e8ff88')+g(56,0,clock,.85)+text(85,6,'3:39',17,cyan),
 box(-90,-15,180,30,13,navy,'#ffe29b',1.25)+text(-58,-2,'BANK',8,yellow,1)+text(-58,11,'10 m',13)+text(57,5,'N 0°',13)+
 circ(26,dark,'#ffdb93',1)+circ(23,'none','#436180',3)+progress(23,219/240,cyan)+
 '<path d="M0-20L7-8L0-11L-7-8Z" fill="#ffe481"/><path d="M0-20V-11L7-8Z" fill="#fb9528"/>'+text(0,7,'3:39',15)+
 '<path d="M-4 11H4L0 17Z" fill="#ffbd50"/>'
];
const spear='<g transform="rotate(38)"><path fill="#cc542d" d="M-3-5H3V21H-3Z"/><path fill="#ffca54" d="M-3-5H0V21H-3ZM-5 15H5V18H-5Z"/><path fill="#f53c4c" d="M0-4Q12 1 15 12L7 8L8 13Z"/><path fill="#65edff" d="M0-25L10-4L0 2L-10-4Z"/><path fill="white" d="M0-25V2L-10-4Z"/><path fill="#127dff" d="M0-20L5-4L0 1Z"/><path fill="url(#gold)" d="M-11-6L0-1L11-6L5 4H-5Z"/></g>';
const art=(name,sz)=>moves[name].replace('<svg ',`<svg width="${sz}" height="${sz}" x="${-sz/2}" y="${-sz/2}" `);
function slot(k,swap){
 const c=swap?cyan:yellow,face=swap?art('magnet',34):spear;
 const base=[
  circ(28,'url(#glass)','#122948',2)+ring(27,c),
  box(-28,-28,56,56,16,navy,c,1.6)+'<path d="M-20-22Q-12-27 5-25" fill="none" stroke="white" stroke-linecap="round" stroke-width="1.5"/>'+box(-9,25,18,3,1.5,c),
  circ(21,'url(#glass)',c,1.3)+ring(19,c,2.5)
 ][k];
 const badge=swap?g(20,-20,circ(8.5,dark,cyan)+art('swap',14)):g(20,-20,circ(8.5,'url(#gold)','#663510')+text(0,4,'7',11,'#191933'));
 if(k===2)return g(swap?531:464,349,base+g(0,0,face,.88)+(swap?'':badge)+text(0,28,swap?'SWAP':'ACTIVE',9,c,.45));
 return g(swap?538:473,352,base+g(0,-6,face,.97)+text(0,18,swap?'SWAP':'ACTIVE',9.5,'white',.15)+badge);
}
function meter(k,j){
 const tint=j?yellow:green,fill=j?'url(#gold)':'url(#mint)',f=j?75/260:.7936,icon=j?coin:heart,n=j?75:80;
 if(k===0)return g(181,336+j*32,box(0,-11,251,22,11,navy,tint,1.25)+
 times(10,i=>g(31+i*17.2,-6,box(0,0,15.3,12,3,'#bfdfff38')+box(0,0,15.3*Math.max(0,Math.min(1,10*f-i)),12,3,fill)))+
 text(227,5,n,15)+g(12,0,circ(14,dark)+ring(13,tint,2)+icon));
 if(k===1)return g(182+j*130,352,box(0,-20,118,40,20,navy,'#e3faff77')+g(22,0,circ(25,dark,tint,1)+circ(20,'none','#52718a',4)+progress(20,f,tint,4)+g(0,0,icon,1.28))+
 text(80,-4,j?'GOLD':'HP',8.5,tint,1.5)+text(80,14,n,19));
 return g(186,339+j*26,g(7,0,circ(11,'#0b284b',tint)+g(0,0,icon,.88))+box(25,-5,163,10,5,'#061a30bd','#a4c5db77')+box(25,-5,163*f,10,5,fill)+g(25+163*f-3,0,circ(3.5,'white',tint))+text(211,5,n,15,tint));
}
export function overlay(k){
 const dock=k===2?box(172,323,399,59,29,navy,'#ffdc93',1.4)+box(422,331,1,42,0,'#ffe4a57f')+g(497,349,art('swap',19)):'';
 return `<svg xmlns="http://www.w3.org/2000/svg" width="852" height="394" viewBox="0 0 852 394"><defs>${defs}</defs><g style="filter:drop-shadow(0 1.5px 1.4px #001736bb);font:900 16px system-ui;text-anchor:middle">${g(426,32,compass[k])+dock+meter(k,0)+meter(k,1)+slot(k,false)+slot(k,true)}</g></svg>`;
}
