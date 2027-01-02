// Rasterise the animated table's illustrated hands (src/arena.js
// arHandMarkup / arOppHandMarkup, with the drop shadow arImg bakes in) and
// the CSS card back into Native/Resources/Crown with rsvg-convert.
// Left hands only: the table mirrors them for the right side, as the web's
// scale(-1 1) transform does. Run: node prototypes/crown-clash/export-hands.cjs
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const src=fs.readFileSync(path.join(root,'src/arena.js'),'utf8');
const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');
const grab=(start,stop)=>{const a=src.indexOf(start);assert(a>=0,start);return src.slice(a,src.indexOf(stop,a)+stop.length);};
const ctx={};
vm.createContext(ctx);
vm.runInContext([grab('const AR_CUFFS = [','];'),grab('function arHandMarkup(','\n}'),grab('function arOppHandMarkup(','\n}')]
  .join('\n').replace('const AR_CUFFS','var AR_CUFFS'),ctx);
// arImg: standalone document, then the same feDropShadow around the drawing.
function doc(svg,[dy,sd,op]){
  let d=svg.replace(/ class="[^"]*"/,' xmlns="http://www.w3.org/2000/svg"').replace(/ aria-hidden="true"/,'');
  d=d.replace('</defs>',`<filter id="ds" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${sd}" flood-color="#000" flood-opacity="${op}"/></filter></defs>`)
    .replace(/<g( transform="[^"]*")?>/,(m)=>`<g filter="url(#ds)"><g${m.slice(2,-1)}>`).replace(/<\/g>\s*<\/svg>$/,'</g></g></svg>');
  assert(d.includes('filter="url(#ds)"'));
  return d;
}
// The .card.back rule: navy gradient, a gold diamond lattice, a gold inset rim.
assert(css.includes('repeating-linear-gradient(45deg, rgba(var(--gold-rgb),.28) 0 1px, transparent 1px 8px)'));
assert(css.includes('linear-gradient(160deg, #26345c, #121a33)'));
assert(css.includes('inset 0 0 0 4px #121a33, inset 0 0 0 5px rgba(var(--gold-rgb),.7)'));
const gold=css.match(/--gold-rgb:(\d+,\d+,\d+)/)[1],goldLo=css.match(/--gold-lo:(#[0-9a-f]{6})/)[1];
function back(w,h){
  const r=w*.11,lines=[];
  for(let x=-h;x<w+h;x+=8*Math.SQRT2)lines.push(`M${x.toFixed(2)} 0l${h} ${h}M${x.toFixed(2)} ${h}l${h} ${-h}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0.33" y1="0" x2="0.67" y2="1"><stop offset="0" stop-color="#26345c"/><stop offset="1" stop-color="#121a33"/></linearGradient>
  <clipPath id="c"><rect x=".5" y=".5" width="${w-1}" height="${h-1}" rx="${r}"/></clipPath></defs>
  <g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="url(#g)"/>
  <path d="${lines.join('')}" stroke="rgba(${gold},.28)" stroke-width="1"/>
  <rect x="3" y="3" width="${w-6}" height="${h-6}" rx="${r-2}" fill="none" stroke="#121a33" stroke-width="6"/>
  <rect x="5.5" y="5.5" width="${w-11}" height="${h-11}" rx="${r-4}" fill="none" stroke="rgba(${gold},.7)" stroke-width="1"/></g>
  <rect x=".5" y=".5" width="${w-1}" height="${h-1}" rx="${r}" fill="none" stroke="${goldLo}"/></svg>`;
}
const out=path.join(__dirname,'Native/Resources/Crown');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hands-'));
function render(name,svg,w,h){
  const file=path.join(tmp,name+'.svg');
  fs.writeFileSync(file,svg);
  execFileSync('rsvg-convert',['-w',String(w),'-h',String(h),'-o',path.join(out,name+'.png'),file]);
}
const shadowMine=[6,5,.5],shadowOpp=[2.5,2.5,.45];
render('hand-back',doc(ctx.arHandMarkup('l','back',ctx.AR_CUFFS[0]),shadowMine),240,260);
render('hand-front',doc(ctx.arHandMarkup('l','front',ctx.AR_CUFFS[0]),shadowMine),240,260);
render('opp-front',doc(ctx.arOppHandMarkup('l','front',ctx.AR_CUFFS[1]),shadowOpp),100,120);
ctx.AR_CUFFS.forEach((cuff,i)=>render('opp-back-'+i,doc(ctx.arOppHandMarkup('l','back',cuff),shadowOpp),100,120));
render('card-back',back(116,168),116,168);
fs.rmSync(tmp,{recursive:true});
console.log('hands and card back written to',path.relative(root,out));
