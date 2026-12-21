// Derive the shared renderer from Crown Clash's canonical artwork.
// The source game keeps its existing initialization and interaction code.
const fs = require('node:fs');
const path = require('node:path');
// Guest portrait for the shared 32px profile button. The renderer scopes the gradient IDs.
const guestProfile = `<defs>
  <radialGradient id="pearl" cx=".36" cy=".24" r=".76">
    <stop stop-color="#fff"/><stop offset=".4" stop-color="#d5fcff"/>
    <stop offset=".82" stop-color="#7bd7ff"/><stop offset="1" stop-color="#5481ef"/>
  </radialGradient>
  <linearGradient id="mantle" x2=".2" y2="1">
    <stop stop-color="#deafff"/><stop offset=".4" stop-color="#9462ff"/><stop offset="1" stop-color="#4732cb"/>
  </linearGradient>
  <linearGradient id="royal" x2=".18" y2="1">
    <stop stop-color="#fff9b2"/><stop offset=".46" stop-color="#ffdf58"/>
    <stop offset=".78" stop-color="#ffa320"/><stop offset="1" stop-color="#e36920"/>
  </linearGradient>
</defs>
<path d="M4 28Q5 20 16 20T28 28Q16 35 4 28Z" fill="url(#mantle)" stroke="#b39aff" stroke-width=".8"/>
<path d="M8 23Q16 30 24 23" fill="none" stroke="#ffdb67" stroke-width="1.6"/>
<path d="M16 23l3 3-3 4-3-4Z" fill="#41efff" stroke="#fff2a6" stroke-width="1.1"/>
<path d="M6.8 15.4C6.8 9.7 10.4 6.5 16 6.5S25.2 9.7 25.2 15.4C25.2 21 21 23.7 16 23.7S6.8 21 6.8 15.4Z" fill="url(#pearl)" stroke="#d3f7ff" stroke-width=".75"/>
<g fill="#211b50"><ellipse cx="12.2" cy="15.8" rx="1.45" ry="2.05"/><ellipse cx="19.8" cy="15.8" rx="1.45" ry="2.05"/></g>
<g fill="white"><circle cx="11.9" cy="15.1" r=".56"/><circle cx="19.5" cy="15.1" r=".56"/></g>
<path d="M14.4 18.5q1.6 2.1 3.2 0" stroke="#35255f" stroke-width="1.05" fill="none" stroke-linecap="round"/>
<g fill="#ff89ae"><ellipse cx="10" cy="18.5" rx="1.55" ry=".95"/><ellipse cx="22" cy="18.5" rx="1.55" ry=".95"/></g>
<g transform="rotate(-9 16 9)">
  <path d="M9 11 7.5 3.2 12.7 6 16 1l3.3 5 5.2-2.8L23 11Q16 9 9 11Z" fill="url(#royal)" stroke="#fff5ae" stroke-width=".85" stroke-linejoin="round"/>
  <path d="M9.4 10.4Q16 8.8 22.6 10.4" fill="none" stroke="#e47818" stroke-width="1.5" stroke-linecap="round"/>
  <path d="m16 5 2.2 2.5L16 10l-2.2-2.5Z" fill="#ff3578" stroke="#fff8c9" stroke-width=".8"/>
</g>
<path d="m3.6 11 .9 3 2 .9-2 .8-.9 3-.9-3-2-.8 2-.9Z" fill="#7efaff"/>
<path d="m28 7 1.1 3.5 2.8 1.1-2.8 1L28 16l-1.1-3.4-2.8-1 2.8-1.1Z" fill="#fff1a8"/>`;

module.exports = function buildSharedArt(root) {
  const read = file => fs.readFileSync(path.join(root,file),'utf8');
  const source = read('src/avatars.js');
  const start = source.indexOf('const AVATAR_KEYS ='), end = source.indexOf('const GIFT_ART =');
  const giftStart=source.indexOf('const GIFT_SVG ='),giftEnd=source.indexOf('const giftEl =');
  if(giftStart<0 || giftEnd<=giftStart)throw Error('Missing canonical gift artwork.');
  const settings = read('src/settings.js');
  const settingsArt = settings.match(/const SET_ICON = ('[^\n]*');/)?.[1];
  const guide = settings.match(/const GUIDE_ICON = ('[^\n]*');/)?.[1];
  const icons = read('src/icons.js').split('const COLOR_ICONS =')[0];
  const lineIcons = ['volume-x','volume-2','music','caret','link','copy','qr','logout','lock'].map(key=>{
    const row=icons.split('\n').find(line=>line.startsWith("  '"+key+"':") || line.startsWith('  '+key+':'));
    if(!row)throw Error('Missing header icon: '+key);
    return JSON.stringify(key)+':'+row.slice(row.indexOf(':')+1).trim().replace(/,$/,'');
  }).join(',');
  const shop = settings.match(/const SHOP_ICON = ('[^\n]*');/)?.[1];
  const gift = settings.match(/GIFT_ICON = ('[^\n]*');/)?.[1];
  const colorIcons=read('src/icons.js').split('const COLOR_ICONS =')[1];
  const soundIcons=['volume-x','volume-2','music'].map(key=>{
    const row=colorIcons.split('\n').find(line=>line.startsWith("  '"+key+"':") || line.startsWith('  '+key+':'));
    if(!row)throw Error('Missing canonical sound icon: '+key);
    return JSON.stringify(key)+':'+row.slice(row.indexOf(':')+1).trim().replace(/,$/,'');
  }).join(',');
  const roomIcons=Object.fromEntries(['link','copy','qr','users'].map(key=>[key,colorIcons.match(new RegExp('  '+key+": ('[^\\n]*'),"))?.[1]]));
  const users = read('src/icons.js').split('const COLOR_ICONS =')[1].match(/  users: ('[^\n]*'),/)?.[1];
  if (start < 0 || end <= start || !shop || !gift || !users || !guide || !settingsArt || Object.values(roomIcons).some(value=>!value)) throw Error('Shared artwork sources changed; update build-shared-art.js.');
  const out = `// Generated from src/avatars.js, src/icons.js and src/settings.js. Do not edit.\n(() => {\n'use strict';\n${source.slice(start,end)}\n${source.slice(giftStart,giftEnd)}\nconst LINE_ICONS = {${lineIcons}};
const SOUND_ICONS = {${soundIcons}};
const TOOLS = {${Object.entries(roomIcons).map(([key,value])=>JSON.stringify(key)+':'+value).join(',')},settings:${settingsArt},guide:${guide},shop:${shop}, gift:${gift}, players:${users}, profile:${JSON.stringify(guestProfile)}};
let uid=0;
function unique(html) {
  const suffix='shared-av-'+(++uid);
  for(const [,id] of [...html.matchAll(/\\bid="([^"]+)"/g)]) html=html.split('id="'+id+'"').join('id="'+id+'-'+suffix+'"').split('url(#'+id+')').join('url(#'+id+'-'+suffix+')').split('href="#'+id+'"').join('href="#'+id+'-'+suffix+'"');
  return html;
}
function svg(body,box=48) {
  const n=document.createElement('span'); n.className='pf-art'; n.setAttribute('aria-hidden','true');
  n.innerHTML=unique('<svg viewBox="0 0 '+box+' '+box+'" width="100%" height="100%" aria-hidden="true">'+body+'</svg>'); return n;
}
function avatar(key,acc='') {
  return svg(portraitArt(key, acc));
}
function icon(key,size=17) {
  const n=SOUND_ICONS[key] ? svg(SOUND_ICONS[key],32) : svg('<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+LINE_ICONS[key]+'</g>',24);
  n.classList.add('pf-line-icon');n.style.width=n.style.height=size+'px';return n;
}
function gift(key,size=40) {
  const n=svg(GIFT_SVG[key]||'');n.classList.add('pf-gift');n.style.width=n.style.height=size+'px';return n;
}
window.AvatarArt={gift,icon,el:avatar,free:AVATAR_KEYS,has:key=>AVATARS.has(key),keys:[...AVATARS],tool:key=>svg(TOOLS[key]||TOOLS.profile,32)};
})();\n`;
  fs.writeFileSync(path.join(root,'public/avatar-art.js'),out);
};
