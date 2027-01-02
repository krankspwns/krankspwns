// node score.cjs <dir> [sheetdir]: line up both recordings of each attack in time, then score how alike and how sharp they are.
const fs=require('fs'),{execFileSync:x}=require('child_process');const d=process.argv[2],sheet=process.argv[3],W=422,H=195;
const raw=f=>{const b=x('ffmpeg',['-v','error','-i',d+'/'+f,'-vf',`scale=${W}:${H}:flags=area`,'-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1e8});return b;};
const sharp=f=>{const b=x('ffmpeg',['-v','error','-i',d+'/'+f,'-vf','scale=1688:780,format=gray','-f','rawvideo','-'],{maxBuffer:1e8});let s=0;for(let y=60;y<700;y+=2)for(let i=60;i<1500;i++)s+=Math.abs(b[y*1688+i]-b[y*1688+i+1]);return s/(320*1440);};
// mean colour distance of 8x8 blocks: position and tone matter, single sparks do not
const small=b=>{const w=52,h=24,o=new Float32Array(w*h*3);for(let y=0;y<h;y++)for(let i=0;i<w;i++)for(let c=0;c<3;c++){let s=0;for(let v=0;v<8;v++)for(let u=0;u<8;u++)s+=b[((y*8+v)*W+i*8+u)*3+c];o[(y*w+i)*3+c]=s/64;}return o;};
const diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length;};
const all=fs.readdirSync(d).filter(f=>/-(web|unity)-\d+\.jpg$/.test(f)),keys=[...new Set(all.map(f=>f.split('-')[0]))];
for(const k of keys){const get=s=>all.filter(f=>f.startsWith(k+'-'+s+'-')).sort().map(f=>({f,t:+f.slice(-9,-4),v:small(raw(f))}));const w=get('web'),u=get('unity');if(!w.length||!u.length)continue;
 const near=(l,t)=>l.reduce((a,b)=>Math.abs(b.t-t)<Math.abs(a.t-t)?b:a);let best=[1e9,0];
 for(let o=-2000;o<=2000;o+=50){let s=0,n=0;for(const a of w){if(a.t<4600||a.t>9500)continue;const b=near(u,a.t+o);if(Math.abs(b.t-a.t-o)>130)continue;s+=diff(a.v,b.v);n++;}if(n>10&&s/n<best[0])best=[s/n,o];}
 const o=best[1],ps=w.filter(a=>a.t>4300&&a.t<9500).map(a=>({a,b:near(u,a.t+o)}));const mid=ps.filter((_,i)=>i%Math.ceil(ps.length/10)===0);
 const sw=mid.map(p=>sharp(p.a.f)),su=mid.map(p=>sharp(p.b.f));const avg=l=>l.reduce((a,b)=>a+b,0)/l.length;
 console.log(k.padEnd(11),'tone+place match',(100-best[0]/2.55).toFixed(1)+'%','detail vs web',(100*avg(su)/avg(sw)).toFixed(0)+'%','offset',o,'frames',w.length,u.length);
 if(sheet){fs.mkdirSync(sheet,{recursive:true});const ts=(process.env.T||'5000,5700,6300,6700,7100,7700').split(',').map(Number),pick=[...ts.map(t=>near(w,t).f),...ts.map(t=>near(u,t+o).f)];const n=ts.length;
  x('ffmpeg',['-v','error','-y',...pick.flatMap(f=>['-i',d+'/'+f]),'-filter_complex',pick.map((_,i)=>`[${i}]scale=560:-2[s${i}]`).join(';')+';'+[0,1].map(r=>ts.map((_,i)=>`[s${r*n+i}]`).join('')+`hstack=${n}[h${r}]`).join(';')+';[h0][h1]vstack','-frames:v','1',`${sheet}/${k}.jpg`]);}
}
