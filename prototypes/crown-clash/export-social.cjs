// Rasterize the legacy reaction faces (src/social.js EMOTE_ART), the drawn
// gifts (src/avatars.js GIFT_SVG) and the gift button icon (src/settings.js
// GIFT_ICON) into small PNG textures for the Unity table. The web draws the
// same SVG markup inline, so the art is identical; only the raster size is ours.
// Usage: node prototypes/crown-clash/export-social.cjs   (needs rsvg-convert)
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function slice(src,begin,end){
  const a=src.indexOf(begin),b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a,begin);
  return src.slice(a,b);
}
const social=read('src/social.js');
const EMOTE_ART=new Function(slice(social,'const FACE','const EMOTE_KEYS')+';return EMOTE_ART;')();
const avatars=read('src/avatars.js');
const GIFT_SVG=new Function(slice(avatars,'const GIFT_SVG','const giftEl')+';return GIFT_SVG;')();
const settings=read('src/settings.js');
const icon=/GIFT_ICON = '([^']+)'/.exec(settings);assert.ok(icon);
const out=path.join(__dirname,'Native/Resources/Crown/Social');
fs.mkdirSync(out,{recursive:true});
function raster(name,inner,view,size){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${size}" height="${size}">${inner}</svg>`;
  const png=execFileSync('rsvg-convert',['-w',String(size),'-h',String(size),'-f','png'],{input:svg});
  fs.writeFileSync(path.join(out,name+'.png'),png);
}
const emotes=Object.keys(EMOTE_ART),gifts=Object.keys(GIFT_SVG);
for(const k of emotes)raster('emo-'+k,EMOTE_ART[k],'0 0 48 48',96);
for(const k of gifts)raster('gift-'+k,GIFT_SVG[k],'0 0 48 48',96);
raster('gift-fab',icon[1],'0 0 32 32',64);
console.log(`exported ${emotes.length} reactions, ${gifts.length} gift drawings and the gift button to ${path.relative(root,out)}`);
