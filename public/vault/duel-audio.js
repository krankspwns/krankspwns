// Short, synthesized one-shots. Trigger each cue from the displayed frame so
// slow motion and delayed frames cannot leave a scheduled impact behind.
export function duelSound(){
  let ctx,bus,noise,stage=0;
  function stop(){
    if(bus){bus.disconnect();bus=null}
    stage=0;
  }
  function arm(){
    stop();
    try {
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      ctx.resume().catch(()=>{});
      bus=ctx.createGain();bus.gain.value=.52;bus.connect(ctx.destination);
    } catch {stop()}
  }
  function sweep(type,a,b,duration,volume,rise=.012){
    const now=ctx.currentTime,level=ctx.createGain();
    const source=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
    let output=source;
    if(type==='noise'){
      source.buffer=noise;source.loop=true;
      output=ctx.createBiquadFilter();output.type='bandpass';source.connect(output);
    }else source.type=type;
    output.frequency.setValueAtTime(a,now);
    output.frequency.exponentialRampToValueAtTime(b,now+duration);
    level.gain.setValueAtTime(0,now);
    level.gain.linearRampToValueAtTime(volume,now+rise);
    level.gain.exponentialRampToValueAtTime(.0001,now+duration);
    output.connect(level);level.connect(bus);
    source.start();source.stop(now+duration);
  }
  function play({name,beam,t,hit,skill},speed){
    if(!bus)return;
    if(!stage&&t<0){
      const d=skill.wind/speed;
      sweep('noise',180,3500,d,.25,d*.88);
      if(name==='rift'){
        sweep('triangle',257,1620,d,.12,d*.72);
        sweep('sine',340,97,d,.19,d*.85);
      }else if(name==='meteor'){
        sweep('noise',4300,120,d,.46,d*.79);
        sweep('triangle',630,57,d,.21,d*.82);
      }else sweep('sine',beam?145:52,beam?810:184,d,.16,d*.82);
      stage=1;
    }
    if(stage<2&&t>=0){
      if(beam){
        sweep('sawtooth',420,76,1.16/speed,.12);
        sweep('noise',4700,610,1.17/speed,.34,.24/speed);
        sweep('triangle',188,59,1.14/speed,.28,.62/speed);
      }else if(name==='rift'){
        sweep('noise',6900,1240,.71,.43);
        sweep('triangle',1860,840,.54,.16);
        sweep('sine',84,210,.58,.3);
      }else if(name==='meteor'){
        sweep('noise',1500,64,1.8,.86);
        sweep('sine',125,29,1.4,.78);
      }else if(name==='slam'){
        sweep('triangle',92,36,.63,.74);
        sweep('noise',470,78,1.12,.79);
        sweep('noise',3100,870,.59,.46,.16);
      }else{
        sweep('sine',174,31,1,.87);
        sweep('noise',3200,68,1.31,.75);
        sweep('triangle',89,34,.8,.32);
      }
      stage=2;
    }
    if(stage<3&&hit>=0){
      sweep('noise',1800,230,.48,.32);
      sweep('sine',230,52,.32,.45);
      if(name==='rift'){
        sweep('sine',148,32,.74,.74);
        sweep('noise',5300,267,.81,.53);
      }
      stage=3;
    }
    if(name==='rift'&&stage===3&&hit>=.41){
      sweep('noise',7900,2200,.57,.27);
      sweep('triangle',1540,376,.36,.12);
      stage=4;
    }
    if(name==='rift'&&stage===4&&hit>=.64){
      sweep('sine',119,34,.46,.62);
      sweep('noise',540,80,.45,.3);
      stage=5;
    }
  }
  function breakArmor({final,t},speed){
    if(!bus)return;
    if(!stage&&t<0){
      const d=(final?.82:.46)/speed;
      sweep('noise',480,5100,d,.37,d*.75);
      sweep('triangle',final?65:175,final?720:460,d,.19,d*.82);
      stage=1;
    }
    if(stage<2&&t>=0){
      sweep('noise',5800,460,.53,.77);
      sweep('sine',195,final?27:54,.58,.74);
      sweep('triangle',1320,752,.39,.15);
      stage=2;
    }
    if(stage===2&&t>.23){
      sweep('noise',4200,860,.47,.26);
      sweep('sine',804,510,.25,.12);
      if(final)sweep('sine',155,640,.91/speed,.25,.68/speed);
      stage=3;
    }
    if(stage===3&&t>1.14){
      sweep('noise',final?2400:930,130,final?.8:.23,final?.68:.32);
      sweep('sine',final?135:230,final?28:60,final?.89:.21,final?.8:.27);
      stage=4;
    }
    if(final&&stage===4&&t>1.76){
      sweep('sine',150,630,.6,.19,.29);
      stage=5;
    }
  }
  return {arm,stop,play,breakArmor};
}
