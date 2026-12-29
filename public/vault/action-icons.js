// Each symbol occupies a 100 x 100 view box.
import {spearIcons} from './spear-icons.js';
const ink='#0a1029',white='#fff',ice='#92fbff',blue='#1387fc',navy='#244495',gold='#ffb323',lemon='#fff598',orange='#ff6024',red='#f72a49',ruby='#a20945',mint='#15deaa',pine='#02728b';
const p=(fill,d,w=0,stroke='none')=>`<path fill="${fill}" d="${d}" stroke="${stroke}" stroke-width="${w}"/>`;
const edge=(d,c=white,w=4)=>p('none',d,w,c);
const c=(x,y,r,fill,w=0,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const g=(t,s)=>`<g transform="${t}">${s}</g>`;
const flip=s=>s+g('translate(100) scale(-1 1)',s);
const svg=s=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round">${s}</svg>`;
const glint=(x,y,z=1)=>g(`translate(${x} ${y}) scale(${z})`,p(white,'M0 -15Q2 -2 12 0Q2 2 0 15Q-2 2 -12 0Q-2 -2 0 -15',1.5,blue));
const wind=p(ice,'M2 42Q15 35 41 37L38 43ZM4 55L37 48V55ZM10 66L40 59V65Z',2);
const bang=p(orange,'M50 1L60 23L88 9L79 34L99 44L80 54L92 79L66 71L54 94L40 75L7 86L21 59L1 46L24 35L12 14L39 24Z',4)+p(lemon,'M51 14L55 36L79 23L67 43L89 46L67 52L79 67L55 60L50 80L41 56L23 72L31 53L13 46L36 42L25 26L46 37Z');
const up=p(blue,'M50 5L85 41H65V79L50 91L35 79V41H15Z',5)+p(ice,'M50 11L77 38H60V70L50 79L39 70V38H23Z')+p(white,'M50 11L50 70L40 64V36H26Z')+p(navy,'M50 80L64 69V78L50 88L36 78V69Z');
const chevron=p(blue,'M11 50L50 18L89 50L81 71L50 49L19 71Z',5)+p(ice,'M15 50L50 22L85 50L81 59L50 37L19 59Z')+p(white,'M17 49L50 22V32Z');
const fist=p(gold,'M17 59L12 35Q10 22 22 21L32 21Q34 11 48 15L53 20Q64 14 72 25Q88 22 89 38L88 54Q86 68 73 75L70 88H31L29 78Q16 71 17 59Z',5)+p(orange,'M23 68L47 62L56 51L86 47Q88 62 71 73L68 85H34L32 76Z')+p(gold,'M14 52Q21 41 50 45Q62 44 59 56Q56 63 40 62L37 74L25 73Q15 68 14 52Z',4)+edge('M32 22L34 41M53 20L54 41Q62 50 72 43L72 26M72 43Q79 50 87 45','#d95a13',4)+p(lemon,'M17 32Q17 22 28 25L29 35ZM38 23Q43 17 49 24L49 30L38 33ZM58 25Q65 22 68 29L67 33L58 33ZM76 31L84 34V39H76ZM20 54Q31 46 51 49L52 53L23 59Z')+edge('M32 78H70','#d95a13',4)+edge('M40 82H62',lemon,3);
const boot=p(red,'M27 15L56 17L54 44L78 55Q94 56 93 73L86 80H18L15 55L26 45Z',5)+p(ruby,'M20 53L36 47L52 59L86 67L88 75H21Z')+p(white,'M16 65Q59 74 93 64L91 78Q67 86 17 78Z',4)+p(white,'M25 41L39 50L56 36L59 46L40 61L20 49Z',3)+p(gold,'M23 14L59 14L57 28L23 27Z',4)+edge('M33 20L46 20M54 47L61 41M62 53L69 47',white,4);
const jump=flip(p(white,'M40 44Q13 44 4 28Q2 45 17 50L8 51Q13 63 26 63L19 67Q26 78 43 67Z',4)+p(ice,'M13 42L32 51L36 65L20 55L28 55Z'))+g('translate(8 2) scale(.84 1)',up);
const slide=g('translate(0 13)',wind)+g('translate(10 3) rotate(-13 50 50) scale(.88)',boot)+p(lemon,'M3 95L68 79L48 87L96 83L82 92Z',2.5,orange);
const peek=p(blue,'M4 44L37 12L37 29Q78 19 92 51Q78 39 37 47V63Z',5)+p(ice,'M10 44L33 21V34Q63 26 80 40Q57 33 31 44V52Z')+p(white,'M21 67Q58 23 96 66Q60 107 21 67Z',5)+c(59,66,17,ice,4)+c(59,66,9,navy)+c(65,60,5,white);
const jump2=g('translate(4 -7) scale(.92)',chevron)+g('translate(4 25) scale(.92)',chevron)+glint(85,19,.7);
const dash=wind+g('rotate(90 50 50)',jump2);
const punch=bang+g('translate(6 1) scale(.88) rotate(-13 50 50)',fist);
const counter=p(mint,'M51 6L90 22Q95 74 51 95Q8 75 11 22Z',5)+p(pine,'M51 11L85 25Q90 69 51 89Z')+g('translate(19 15) scale(.63)',fist)+glint(85,24,.8);
const uppercut=p(orange,'M24 90L7 48L32 63L20 20L62 66L94 37L77 89Z',4)+g('translate(18 -2) scale(.74) rotate(16 50 50)',fist)+p(lemon,'M14 85L26 46L34 74L54 56L46 85Z',2,orange);
const hop=g('translate(14 0) scale(.73)',up)+p(gold,'M6 84L22 65H41L33 75H80L88 68L95 78L85 90H20Z',4)+edge('M26 81H71');

const mallet=p('#83352e','M43 30H58V91H43Z',5)+edge('M49 51V85',orange,4)+p(gold,'M37 87H63V97H37Z',4)+p(orange,'M9 11H91V49H9Z',5)+p(gold,'M13 16H87V36H13Z')+p(lemon,'M12 15H89V23H12Z')+flip(p(gold,'M8 7H23V53H8L3 42V17Z',4)+p(lemon,'M7 16L12 10H19V22H7Z'))+p(ink,'M33 23L43 30L50 17L57 30L67 23L63 41H37Z')+edge('M42 37H58',lemon,3);
const swing=p(ice,'M6 63Q17 10 77 5L28 24L38 26Q17 37 6 63Z',3)+g('translate(7 15) scale(.81) rotate(37 50 50)',mallet)+glint(88,58);
const smash=g('translate(0 23) scale(1 .78)',bang)+g('translate(86 82) rotate(180) scale(.72 .83)',mallet)+edge('M12 11V41M26 26V37M84 16V42',lemon,5);
const bomb=g('translate(48 -3) scale(.52)',bang)+edge('M51 32Q46 8 73 22',gold,4)+p('#6677a8','M33 24H61V46H33Z',4)+c(45,61,33,navy,5)+c(42,56,25,'#5d72ae')+p('#15173e','M15 61Q51 87 75 48Q85 82 51 92Q21 93 15 61Z')+edge('M24 54Q27 42 39 41',white,6)+p(orange,'M47 52L63 50L52 64L60 63L39 83L45 69H36Z',3)+p(lemon,'M49 55L57 53L43 66Z');
const rocket=g('rotate(38 50 50)',p(orange,'M37 63L39 89L45 84L50 98L58 83L62 89L65 63Z',4)+p(lemon,'M44 65L50 86L57 66Z')+flip(p(red,'M35 38L17 60L16 83L39 68Z',4))+p(white,'M50 4Q77 21 65 69H35Q24 22 50 4Z',5)+p(ice,'M61 23L63 65H47Q63 49 61 23Z')+p(red,'M50 4Q64 15 65 26H35Q36 15 50 4Z',4)+c(50,43,11,blue,4)+c(47,40,4,white)+p(gold,'M31 62H69V73H31Z',4));
const boost=wind+g('translate(21 0) scale(.8)',rocket)+p(ice,'M5 97L27 66L31 75Z',2);
const cross=p(white,'M43 37H57V48H69V62H57V74H43V62H31V48H43Z',3,pine);
const med=p(mint,'M4 80Q50 57 96 80Q58 104 4 80Z',3)+edge('M15 81Q44 95 85 81',ice,3)+p(navy,'M31 32V12H69V32H57V23H43V32Z',4)+p(mint,'M18 26H82L90 35V72L82 81H18L10 72V35Z',5)+p(pine,'M13 56H88V71L80 78H20L13 70Z')+edge('M18 39V36L23 32H74',ice,5)+cross;
const revive=p(red,'M50 91L10 51C-8 18 31 4 50 28C70 3 105 22 91 50Z',5)+p(ruby,'M14 49Q50 71 88 49L50 86Z')+edge('M7 52H30L42 35L54 68L65 47L72 52H93',white,6)+glint(77,18,.95);
const shield=p(blue,'M50 23L73 34Q72 63 50 76Q28 64 27 34Z',4)+p(white,'M50 28L68 37Q65 59 50 70L42 62L59 45L31 51L31 37Z')+p(ice,'M50 28V68Q35 54 31 37Z');
const bubble=c(50,50,42,'#1a5cc6',5)+c(50,47,36,'#36bbfb')+c(50,50,30,navy)+shield+edge('M18 36Q24 21 38 17M65 79Q79 72 81 61',white,5)+glint(82,18);
const mine=p(navy,'M8 58L17 38L48 29L82 37L94 59L91 75L68 87H31L8 75Z')+
  p(gold,'M7 57L22 68L32 83L17 80L6 70ZM93 57L78 68L68 83L83 80L94 70ZM42 71H58V87H42Z')+
  g('translate(50 48) scale(1 .56)',c(0,0,41,blue)+c(0,0,34,navy)+c(0,0,26,lemon))+
  p(red,'M29 48Q30 23 50 23Q70 23 71 48Q52 63 29 48Z')+edge('M38 40Q40 32 49 32',white,5)+
  edge('M18 25L11 16M50 13V5M82 25L89 16',lemon,6);
const banana=p(gold,'M51 26L57 7L67 12L61 31C59 59 86 66 94 57Q93 82 60 76Q56 90 29 93L45 65Q22 84 5 62Q38 63 51 26Z',5)+p(lemon,'M53 32Q45 66 15 65Q32 78 52 55L36 87Q56 80 55 67L54 42Q72 77 88 65Q61 65 58 33Z')+p('#754526','M55 16L58 6L69 10L64 20Z',3)+edge('M20 45L9 29M29 31L26 15M82 37L92 24',lemon,5);
const magnet=p(red,'M9 17H35V55C35 75 65 75 65 55V17H91V55C91 107 9 107 9 55Z',5)+p(ruby,'M25 41H33V56C33 76 66 76 68 56V41H72V57Q67 91 34 74Q26 68 25 53Z')+edge('M16 41V55Q17 71 29 77','#ffa191',5)+flip(p(ice,'M8 13H36V35H8Z',4)+p(white,'M12 16H29L14 31H12Z'))+p(lemon,'M49 3H66L54 23H64L40 55L46 32H36Z',3);
const hook=edge('M32 57Q9 45 10 26Q14 7 29 7Q51 5 58 19',gold,5)+g('rotate(27 50 50)',p('#72aeed','M41 28H58V65Q57 78 69 71L60 55L91 40Q98 95 59 94Q36 91 41 65Z',5)+p(white,'M46 36H53L51 71Q62 91 81 65L68 55L88 45Q84 96 53 84L45 75Z')+c(50,23,16,gold,5)+c(50,23,6,ink)+p(orange,'M34 38H66V51H34Z',4)+edge('M41 43H55',lemon,3));
const mesh=g('rotate(12 50 50)',p(pine,'M13 13L86 9L90 85L13 89Z',5)+edge('M14 36L40 12M14 63L65 11M14 88L86 13M41 88L88 39M65 88L88 65M13 62L41 87M13 36L66 88M13 13L89 86M39 12L88 62M65 12L89 36',ice,4)+edge('M13 13L86 9L90 85L13 89Z',gold,4)+[13,85].map(x=>[13,85].map(y=>c(x,y,9,gold,4)+c(x-2,y-2,3,lemon)).join('')).join(''));
const trap=p(navy,'M8 65L31 54H71L92 65V87H8Z',5)+p(blue,'M13 69H88V81H13Z')+edge('M25 74H46',ice,5)+edge('M50 61L74 23',white,7)+c(74,22,16,red,5)+c(70,17,5,white)+edge('M32 45L15 27M43 32L37 12',gold,6);
const crown=g('translate(13 -2) rotate(14 50 50) scale(.85)',p(gold,'M7 26L32 44L50 13L68 44L93 26L83 81H17Z',5)+p(orange,'M17 48L33 59L50 32L69 59L84 48L80 74H21Z')+p(lemon,'M13 61H88V78H13Z',4)+p(mint,'M50 46L62 65L50 81L38 65Z',4)+[8,50,92].map(x=>c(x,x===50?13:26,7,lemon,3)).join(''));
const turn=p(ice,'M5 50Q13 19 55 19V6L92 31L55 55V40Q20 35 5 50Z',5)+p(white,'M17 37Q32 21 59 23L60 15L75 26Q30 28 17 37');
const swap=turn+g('rotate(180 50 50)',turn);
const replace=g('rotate(-40 50 50)',swap)+c(50,50,18,ink)+edge('M40 50H60M50 40V60',lemon,6);
// Inventory portraits are independent of action art. Charging changes the
// caption, but leaves the animated spear trail mounted.
const pilot=p(blue,'M10 33L31 13H69L90 33V68L69 87H31L10 68Z')+
  p(ice,'M15 33L33 17H67L85 33V66L68 80H32L15 66Z')+
  p(navy,'M22 36H78V55L62 68H38L22 55Z')+
  flip(p(lemon,'M27 42L46 48V57L30 54Z')+p(gold,'M4 35L14 43V63L4 59Z'))+edge('M36 25H64',white,5);
const vortex=c(50,50,33,'#521da6',5,'#c18aff')+g('rotate(-22 50 50)',
  edge('M9 50C-3 81 102 36 91 50C85 75 21 85 9 50','#faafff',6))+
  c(50,50,21,'#190e46',4,'#ffdaff')+glint(68,29,.9);
const quake=flip(p(mint,'M3 75L31 43L25 64L46 55L34 79Z')+edge('M11 88L40 84',lemon,5))+
  g('translate(17 1) scale(.66)',fist)+p(white,'M50 95L37 70L50 75L63 70Z');
export const moves={
  thorns:svg(flip(p(mint,'M46 86L20 74L6 30L36 50Z')+p('#179374','M46 86L6 30L36 50Z'))+
    p(lemon,'M50 4L70 61L50 94L30 61Z')+p(mint,'M50 4L50 91L32 61Z')+glint(74,30,.65)),
  plasma:svg(g('rotate(-34 50 50)',p('#ab69ff','M2 48L61 25L97 50L61 75Z')+c(65,50,25,'#ef88ff',3,ice)+
    p(white,'M3 50L60 40L66 31L73 43L90 50L73 57L66 69L60 60Z'))+glint(41,20,.55)),
  board:svg(pilot),gravity:svg(vortex),quake:svg(quake),
  jump:svg(jump),double:svg(jump2),dash:svg(dash),slide:svg(slide),peek:svg(peek),hop:svg(hop),
  punch:svg(punch),upper:svg(uppercut),counter:svg(counter),spear:spearIcons.grab,stab:spearIcons.punch,
  hammer:svg(swing),smash:svg(smash),bomb:svg(wind+g('translate(8 0) scale(.94)',bomb)),net:svg(mesh),
  rocket:svg(rocket),hook:svg(hook),medkit:svg(med),bubble:svg(bubble),magnet:svg(magnet),mine:svg(mine),banana:svg(banana),
  revive:svg(revive),trap:svg(trap),throw:svg(wind+crown),swap:svg(swap),replace:svg(replace),boost:svg(boost)
};
// Show the held item without the speed streaks of the Throw action.
export const portraits={
  ...moves,
  spear:svg(g('translate(50 50) scale(2)','<g transform="rotate(38)"><path fill="#cc542d" d="M-3-5H3V21H-3Z"/><path fill="#ffca54" d="M-3-5H0V21H-3ZM-5 15H5V18H-5Z"/><path fill="#f53c4c" d="M0-4Q12 1 15 12L7 8L8 13Z"/><path fill="#65edff" d="M0-25L10-4L0 2L-10-4Z"/><path fill="white" d="M0-25V2L-10-4Z"/><path fill="#127dff" d="M0-20L5-4L0 1Z"/><path fill="#ffbf35" d="M-11-6L0-1L11-6L5 4H-5Z"/></g>')),
  hammer:svg(g('translate(7 15) scale(.81) rotate(37 50 50)',mallet)),
  bomb:svg(bomb)
};

// Broadcast capsule with a gold yoke. The plus and slash remain legible
// without relying on the state colour, including on the small lobby control.
function capsule(base,shade,tint){
  return edge('M50 72V86M34 89H66',orange,10)+edge('M50 72V85M34 87H66',lemon,7)
    +edge('M20 42V46a30 30 0 0 0 60 0V42',orange,10)
    +edge('M20 39V43a30 30 0 0 0 60 0V39',gold,9)
    +edge('M18 39Q17 61 37 68M78 39V48',lemon,4)
    +p(shade,'M31 25a19 19 0 0 1 38 0V44a19 19 0 0 1-38 0Z')
    +p(base,'M31 25a18 18 0 0 1 36 0V40a18 18 0 0 1-36 0Z')
    +p(tint,'M31 25Q31 6 50 6V57Q31 55 31 40Z')
    +edge('M37 24Q38 13 49 13',white,5)
    +edge('M34 32H43M34 42H43M57 32H66M57 42H66',shade,5);
}
const openMic=capsule(blue,navy,ice);
export const voiceIcons={
  off:svg(openMic+c(78,72,18,orange)+c(78,70,17,gold)+edge('M68 70H88M78 60V80',white,7)),
  joining:svg(openMic),
  live:svg(capsule(mint,pine,'#b3fff1')+g('translate(0 -4)',flip(edge('M16 15L22 23M5 28L13 31',ice,5)))),
  muted:svg(capsule('#abbddd','#5766a8','#f6fcff')+edge('M16 17L84 85',ruby,15)+edge('M16 14L84 82','#ff525b',13)+edge('M18 11L85 78','#ffbbb2',4)),
  leave:svg(p(ruby,'M5 59C5 17 95 17 95 59L90 74Q87 80 81 78L65 72Q61 70 62 63L64 54Q50 48 36 54L38 63Q39 70 35 72L19 78Q13 80 10 74Z')
    +p('#ff4756','M5 56C5 13 95 13 95 56L90 68Q87 74 81 72L65 66Q61 64 62 57L64 48Q50 42 36 48L38 57Q39 64 35 66L19 72Q13 74 10 68Z')
    +edge('M14 46Q23 30 50 30Q72 30 81 40','#ffcec1',6)+flip(edge('M15 63L29 58','#ff9083',5)))
};
