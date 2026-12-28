const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const grad=(id,...colors)=>'<linearGradient id="'+id+'" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const defs=grad('mint','#bbffe9','#34f9bc','#0ccd9e','#00a893')+grad('gold','#fff8aa','#ffce42','#ff9e18','#ed6a12')+grad('ice','#cbffff','#60edff','#159bff','#2561df')+grad('rose','#ffb0cc','#ff5185','#f71b56','#c31a55')+grad('ocean','#30c7ec','#265599','#163052')+
'<radialGradient id="glass"><stop stop-color="#102145" stop-opacity=".18"/><stop offset="1" stop-color="#082340" stop-opacity=".64"/></radialGradient>';
const coin='<circle r="10.4" fill="url(#gold)"/><circle r="7.6" fill="#e37a14" stroke="#fff69e" stroke-width="1.1"/><path fill="#fff18b" d="M-6-3L-2 0L0-5L2 0L6-3L4 3H-4ZM-4 4H4V5H-4Z"/><path fill="white" d="M6-7L7-12L8-7L12-6L8-5L7-1L6-5L2-6Z"/>';
const circ=(r,f,s='none',w=1,a='')=>'<circle r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" '+a+'/>';
import {moves} from '../../public/vault/action-icons.js';
const cyan='#7df5ff',yellow='#ffcf60',green='#68ffce',navy='#0c203ec9',dark='#0b1d38ec';
const g=(x,y,s,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const text=(x,y,t,size=10,color='white',letter=0)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" letter-spacing="${letter}">${t}</text>`;
const box=(x,y,w,h,r,f,stroke='none',sw=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${stroke}" stroke-width="${sw}"/>`;
const ring=(r,c,width=3)=>circ(r,'none',c,width,'pathLength="100" stroke-dasharray="27 3 2 18" transform="rotate(-64)"');
const art=(name,sz)=>moves[name].replace('<svg ',`<svg width="${sz}" height="${sz}" x="${-sz/2}" y="${-sz/2}" `);
const coral='#ff9685';
const cup='<path d="M-7-6H-11Q-11 2-5 2M7-6H11Q11 2 5 2" stroke="#9dfaff" stroke-width="2" fill="none"/><path fill="url(#ice)" d="M-8-9H8Q8 2 2 4V7H6V10H-6V7H-2V4Q-8 2-8-9Z"/><path fill="white" d="M-6-8H-3L-2 1Q-6-1-6-8ZM-8-10H8V-8H-8Z"/><path fill="#fff8bd" d="M1-7L2-4L5-3L2-2L1 1L0-2L-3-3L0-4Z"/>';
const icons=[cup,coin,art('punch',23)],tone=[cyan,yellow,coral],values=['2nd','425','2'],labels=['RANK','SCORE','KO'];
function menu(k){
 const tint=[yellow,cyan,yellow][k];
 const base=k===1?box(-21,-21,42,42,14,dark,tint,1.5):circ(22,navy,'#163454',1.6)+ring(21,tint,2.6);
 const mark=k===2?times(4,i=>box((i%2)*11-10,Math.floor(i/2)*11-10,9,9,2.5,i===1?tint:'white')):
   times(3,i=>box(-10,i*6-7.5,k?20:20-i*3,3,1.5,i===1?tint:'white'));
 return g(815,32,base+mark);
}
function stack(){
 return times(3,i=>g(676,22+i*29,
  box(0,-11,107,22,11,navy,tone[i],1.1)+g(11,0,circ(13,dark)+ring(12,tone[i],1.9)+g(0,0,icons[i],.82))+
  text(48,3,labels[i],9,tone[i],.3)+text(84,5,values[i],14)));
}
function sprint(){
 return g(676,32,box(-109,-21,218,42,17,dark,'#a4f2ffb0',1.4)+
 times(3,i=>g(-73+i*73,0,(i?box(-36,-12,1,24,.5,'#a4e3ff55'):'')+
 g(-18,0,icons[i],1.05)+text(12,-5,labels[i],8,tone[i],.6)+text(12,12,values[i],16))));
}
function crest(){
 return g(701,43,box(-78,-27,161,54,22,navy,'#ffe4a4',1.4)+
 box(-21,2,94,1,.5,'#ffffff42')+
 g(-48,0,circ(30,dark,'#123050',1.4)+ring(28,cyan,3)+g(0,-10,cup,.97)+text(0,14,'2nd',16))+
 g(-7,-12,coin,.85)+text(20,-9,'SCORE',8.7,yellow,.2)+text(55,-6,'425',16)+
 g(-7,14,icons[2],.92)+text(20,17,'KO',9,coral,.6)+text(55,19,'2',15));
}
export const scorePreview=k=>`<svg xmlns="http://www.w3.org/2000/svg" width="852" height="394" viewBox="0 0 852 394"><defs>${defs}</defs><g style="filter:drop-shadow(0 1.5px 1.4px #001736aa);font:900 16px system-ui;text-anchor:middle">${[stack,sprint,crest][k]()+menu(k)}</g></svg>`;
