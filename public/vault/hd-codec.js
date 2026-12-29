// Lossless packing for the HD map's geometry. The same walk writes and reads: each number is
// guessed from its neighbours and only the miss is stored. Only + - * / sqrt are used, so every
// browser makes the same guesses. tools/vault/hd/pack.mjs writes the files.
const STREAMS=['ref','spot','px','py','pz','u','v','lu','lv','side','n','c'],RECENT=250;
export function walk(meshes,streams,writing){
  const at=Object.fromEntries(STREAMS.map(k=>[k,0]));
  const byte=(k,x)=>{const s=streams[k];if(writing){s.push(x);return x}return s[at[k]++]};
  // A 16-bit miss, folded so small misses either way stay small.
  const word=(k,x,guess)=>{
    let d;
    if(writing){d=(x-guess)<<16>>16;d=(d<<1^d>>31)&65535;const s=streams[k];s[0].push(d&255);s[1].push(d>>8);return x}
    const s=streams[k],i=at[k]++;d=s[0][i]|s[1][i]<<8;d=d>>>1^-(d&1);return (guess+d)<<16>>16;
  };
  const cx=new Int32Array(RECENT),cy=new Int32Array(RECENT),cz=new Int32Array(RECENT),cv=new Int32Array(RECENT);
  const round=Math.round,clamp=x=>x<-32768?-32768:x>32767?32767:x||0;
  for(const m of meshes){
    const {n,wide:W,narrow:N,ids:I}=m,plain=m.name==='turf'||m.name==='gold'||m.name==='crystal',baked=m.name!=='cliff'&&m.name!=='crystal';
    let next=0,seen=0,last=0,pa=0,pb=0,pc=0;
    for(let t=0;t<I.length;t+=3){
      const first=next;
      for(let k=0;k<3;k++){
        // 0 is a new corner, otherwise how far back an old one is.
        let back=writing?(I[t+k]===next?0:next-I[t+k]):0;
        if(writing){if(back<255)byte('ref',back);else{byte('ref',255);byte('ref',back&255);byte('ref',back>>8&255);byte('ref',back>>16)}}
        else{back=byte('ref');if(back===255){back=byte('ref');back|=byte('ref')<<8;back|=byte('ref')<<16}I[t+k]=next-back}
        if(back)continue;
        const v=next++,o=v*8;
        // Known corners of this triangle, and the far corner of the one before it.
        let known=k,a=k?I[t]:-1,b=k>1?I[t+1]:-1,far=-1;
        if(known===2){
          const inA=a===pa||a===pb||a===pc,inB=b===pa||b===pb||b===pc;
          if(inA&&inB&&a!==b)far=pa!==a&&pa!==b?pa:pb!==a&&pb!==b?pb:pc;
        }
        const ao=a*8,bo=b*8,fo=far*8;
        let gx,gy,gz;
        if(far>=0){gx=clamp(W[ao]+W[bo]-W[fo]);gy=clamp(W[ao+1]+W[bo+1]-W[fo+1]);gz=clamp(W[ao+2]+W[bo+2]-W[fo+2])}
        else{const p=known?(b>=0?bo:ao):last*8;gx=v?W[p]:0;gy=v?W[p+1]:0;gz=v?W[p+2]:0}
        let spot=0;
        if(writing){
          if(W[o]===gx&&W[o+1]===gy&&W[o+2]===gz&&far>=0)spot=1;
          else for(let j=1;j<=Math.min(seen,RECENT);j++){const c=(seen-j)%RECENT;if(cx[c]===W[o]&&cy[c]===W[o+1]&&cz[c]===W[o+2]){spot=j+1;break}}
          byte('spot',spot);
        }else spot=byte('spot');
        let twin=-1;
        if(spot>1){const c=(seen-spot+1)%RECENT;twin=cv[c];W[o]=cx[c];W[o+1]=cy[c];W[o+2]=cz[c]}
        else if(spot===1){W[o]=gx;W[o+1]=gy;W[o+2]=gz}
        else{W[o]=word('px',W[o],gx);W[o+1]=word('py',W[o+1],gy);W[o+2]=word('pz',W[o+2],gz)}
        if(spot<2){const c=seen++%RECENT;cx[c]=W[o];cy[c]=W[o+1];cz[c]=W[o+2];cv[c]=v}
        // Where this corner sits against the known edge, for both sets of texture coordinates.
        let r=0,q=0,s=0,flat=false;
        if(known===2){
          const ex=W[bo]-W[ao],ey=W[bo+1]-W[ao+1],ez=W[bo+2]-W[ao+2],dx=W[o]-W[ao],dy=W[o+1]-W[ao+1],dz=W[o+2]-W[ao+2],ee=ex*ex+ey*ey+ez*ez;
          if(ee>0){
            r=(dx*ex+dy*ey+dz*ez)/ee;const hx=dx-r*ex,hy=dy-r*ey,hz=dz-r*ez;q=Math.sqrt((hx*hx+hy*hy+hz*hz)/ee);
            if(far>=0){
              const fx=W[fo]-W[ao],fy=W[fo+1]-W[ao+1],fz=W[fo+2]-W[ao+2],rf=(fx*ex+fy*ey+fz*ez)/ee,kx=fx-rf*ex,ky=fy-rf*ey,kz=fz-rf*ez,kk=kx*kx+ky*ky+kz*kz;
              if(kk>0){flat=true;s=(hx*kx+hy*ky+hz*kz)/kk;r-=s*rf}
            }
          }
        }
        for(let pair=0;pair<2;pair++){
          const c=3+pair*2;if(pair?!baked&&m.name==='crystal':plain){if(!writing){W[o+c]=0;W[o+c+1]=0}continue}
          let gu,gv;
          if(known===2){
            const ux=W[bo+c]-W[ao+c],uy=W[bo+c+1]-W[ao+c+1];
            if(flat){gu=W[ao+c]+r*ux+s*(W[fo+c]-W[ao+c]);gv=W[ao+c+1]+r*uy+s*(W[fo+c+1]-W[ao+c+1])}
            else{
              gu=W[ao+c]+r*ux-q*uy;gv=W[ao+c+1]+r*uy+q*ux;
              const hu=W[ao+c]+r*ux+q*uy,hv=W[ao+c+1]+r*uy-q*ux;let other=0;
              if(writing)other=Math.abs(W[o+c]-hu)+Math.abs(W[o+c+1]-hv)<Math.abs(W[o+c]-gu)+Math.abs(W[o+c+1]-gv)?1:0;
              other=byte('side',other);if(other){gu=hu;gv=hv}
            }
          }else{const p=known?ao:twin>=0&&!pair?twin*8:last*8;gu=v?W[p+c]:0;gv=v?W[p+c+1]:0}
          gu=clamp(round(gu));gv=clamp(round(gv));
          W[o+c]=word(pair?'lu':'u',W[o+c],gu);W[o+c+1]=word(pair?'lv':'v',W[o+c+1],gv);
        }
        const p=(known?(b>=0?b:a):last)*8;
        for(let c=3;c<6;c++){const g=v?N[p+c]:0;N[o+c]=writing?(byte('c',N[o+c]-g&255),N[o+c]):byte('c')+g&255}
        last=v;
      }
      pa=I[t];pb=I[t+1];pc=I[t+2];
      // Flat faces point where their corners say they do.
      if(next>first){
        const A=pa*8,B=pb*8,C=pc*8,ex=W[B]-W[A],ey=W[B+1]-W[A+1],ez=W[B+2]-W[A+2],fx=W[C]-W[A],fy=W[C+1]-W[A+1],fz=W[C+2]-W[A+2];
        const x=ey*fz-ez*fy,y=ez*fx-ex*fz,z=ex*fy-ey*fx,l=Math.sqrt(x*x+y*y+z*z)||1,g=[round(x/l*127)+128,round(y/l*127)+128,round(z/l*127)+128];
        for(let v=first;v<next;v++)for(let c=0;c<3;c++){
          // A corner that joins an earlier face usually shares its direction.
          const guess=m.soft&&v>0&&next-first<3?N[(v-1)*8+c]:g[c];N[v*8+c]=writing?(byte('n',N[v*8+c]-guess&255),N[v*8+c]):byte('n')+guess&255;
        }
      }
    }
  }
}
export const WORDS=new Set(['px','py','pz','u','v','lu','lv']);
const running=(data,from,n,parts,Type,stride)=>{
  const out=new Type(n*stride),w=Type.BYTES_PER_ELEMENT,all=n*parts;
  for(let c=0;c<parts;c++){let v=0;for(let i=0;i<n;i++){const j=from+c*n+i;let d=data[j];for(let k=1;k<w;k++)d|=data[j+all*k]<<(8*k);v=v+d|0;out[i*stride+c]=v}}
  return out;
};
// Everything the map needs, as arrays ready for the graphics chip.
export function unpack(buf){
  const size=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,size))),data=new Uint8Array(buf,4+size);
  const streams={};let from=0;
  for(const k of STREAMS){const n=head.streams[k];if(WORDS.has(k)){streams[k]=[data.subarray(from,from+n),data.subarray(from+n,from+2*n)];from+=2*n}else{streams[k]=data.subarray(from,from+n);from+=n}}
  const meshes=head.meshes.map(([name,n,m,soft])=>({name,n,soft,wide:new Int16Array(n*8),narrow:new Uint8Array(n*8),ids:n<65536?new Uint16Array(m):new Uint32Array(m)}));
  walk(meshes,streams,false);
  const plants={};for(const [kind,[n,q,b]] of Object.entries(head.plants))plants[kind]={n,q:running(data,from+q,n,6,Int16Array,6),b:running(data,from+b,n,8,Uint8Array,8)};
  for(const m of meshes){
    // Each piece sits at its own middle, so the nearest is drawn first and hides the rest.
    const {n,wide:w,narrow:s}=m;m.mid=[0,1,2].map(c=>{let a=1e6,b=-1e6;for(let k=c;k<w.length;k+=8){if(w[k]<a)a=w[k];if(w[k]>b)b=w[k]}return Math.round((a+b)/2)});
    for(let k=0;k<w.length;k+=8)for(let c=0;c<3;c++)w[k+c]-=m.mid[c];
    m.turned=new Int8Array(n*4);m.tint=new Uint8Array(n*4);for(let k=0;k<n;k++){for(let c=0;c<3;c++){m.turned[k*4+c]=s[k*8+c]-128;m.tint[k*4+c]=s[k*8+3+c]}m.tint[k*4+3]=255}
    delete m.narrow;
  }
  return {meshes,plants};
}
export {STREAMS,running};
export const fetchPack=async url=>unpack(await fetchRaw(url));
export async function fetchRaw(url){
  const res=await fetch(url);if(!res.ok)throw new Error(url+' '+res.status);
  // Some hosts undo the gzip on the way.
  let buf=await res.arrayBuffer();const b=new Uint8Array(buf,0,2);
  if(b[0]===31&&b[1]===139)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return buf;
}
