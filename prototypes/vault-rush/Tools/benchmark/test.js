const mode=location.search.slice(1),canvas=document.querySelector('canvas'),now=()=>performance.now(),tick=()=>new Promise(requestAnimationFrame),out=document.querySelector('#report');
async function save(file,data){let r=await fetch('/'+file,{method:'POST',body:data instanceof Blob?data:JSON.stringify(data)});if(!r.ok)throw Error(file)}
const snap=name=>new Promise(r=>canvas.toBlob(r)).then(b=>save('media/'+name+'.png',b));
async function run(){
 if(mode==="gallery"){await (await import("/gallery.js")).gallery(canvas,snap);return}
 if(mode==='replay'){
 let iframe=document.createElement('iframe');iframe.width=1920;iframe.height=960;iframe.src='/vault/guardian-replay.html?skill=titan&loop';document.body.prepend(iframe);
 await new Promise(r=>iframe.onload=r);let doc=iframe.contentDocument;
 while(!doc.getElementById('loading').hidden)await tick();
 let stage=doc.getElementById('stage'),chunks=[],rec=new MediaRecorder(stage.captureStream(30),{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:12500000});
 let done=new Promise(r=>rec.onstop=r);rec.ondataavailable=e=>chunks.push(e.data);rec.start();await new Promise(r=>setTimeout(r,12000));rec.stop();await done;iframe.remove();await save('media/titan.webm',new Blob(chunks));return}
 const full=mode.startsWith('full'),start=now(),game=full?await(await import('/vault/full.js')).full():await(await import('/matched.js')).matched();
 const gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
 if(/swiftshader/i.test(gpu))throw Error(gpu)
 const {gpuTimer}=await import('/vault/gpu-timer.js'),timer=gpuTimer(gl);
 game.resize(1920,1080);game.draw(2800,'C');await tick();game.draw(2800,'C');
 await save('data/'+mode+'.json',{gpu,ms:now()-start,timer:!!timer,ua:navigator.userAgent,w:canvas.width,h:canvas.height,samples:gl.getParameter(gl.SAMPLES)});
 if(mode.startsWith('capture')){for(let i=0;i<10;i++){game.draw([0,0,0,0,0,0,2800,3490,400,3020][i],i<6?'B':'C',i);await snap(mode+i)}}
 if(mode=='full'){game.draw(2800,"C");await snap(mode)}
 if(mode==="captureStill")return;
 if(mode=='full'||mode.startsWith('capture')){
 game.resize(1280,720);let chunks=[],stream=canvas.captureStream(30),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:9500000});rec.ondataavailable=e=>chunks.push(e.data);let done=new Promise(r=>rec.onstop=r);
 rec.start();let since=now();while(now()-since<12000){await tick();game.draw(now()-since,'C')}rec.stop();await done;stream.getTracks().forEach(t=>t.stop());await save('media/'+mode+'.webm',new Blob(chunks));
 if(!full)return}
 const jobs=[];for(let [w,h] of [[1920,1080],[960,480],[2560,1440],[3840,2160]])for(let s of (full?'F':'CABDE'))jobs.push([w,h,s,0]);
 for(let cap of [60,120,0,0])jobs.push([1920,1080,full?'F':'C',cap]);
 if(mode.endsWith('sync'))jobs.splice(0,jobs.length,[1920,1080,full?'F':'C',60],[1920,1080,full?'F':'C',120]);
 if(mode==='fullsync')jobs.push([3840,2160,'F',120]);
 if(mode==='web')jobs.splice(20,2);
 for(let [i,[w,h,s,cap]] of jobs.entries()){
 let id=[mode,s,w,cap,i].join('-');out.textContent=id;game.resize(w,h);
 let frames=[],t0=now(),last=t0,next=t0,measuring=false,base,tabHidden=false;
 for(;;){await tick();let t=now();if(cap&&t<next-.25)continue;if(cap)next=Math.max(next+1000/cap,t);
 if(!measuring&&t-t0>=15000){measuring=true;base=t;last=t}
 if(canvas.width!==w||canvas.height!==h){if(t-t0>2000)throw Error([canvas.width,canvas.height,id])}
 let sample={dt:t-last},draw=()=>game.draw((t-(base??t0))%60000,s),stats=timer?timer.measure(sample,draw):draw();sample.js=now()-t;
 if(measuring&&t>base){frames.push(sample);tabHidden||=document.hidden}
 last=t;if(measuring&&t-base>=60000){
 if(gl.isContextLost()||gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)throw Error('lost');
 await save('data/'+id+'.json',{id,s,w,h,cap,tabHidden,gpu,calls:stats.calls,triangles:stats.triangles,heap:performance.memory?.usedJSHeapSize,frames:frames.map(a=>[a.dt,a.js,a.gpu??null].map(x=>x===null?x:+x.toFixed(4)))});break}
 }}
}
run().then(()=>out.textContent='Complete').catch(async e=>{out.textContent='Failed';await save('data/error-'+Date.now()+'.json',[mode,String(e),e.stack])});
