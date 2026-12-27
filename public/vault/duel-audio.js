// Short, synthesized one-shots. Trigger each cue from the displayed frame so
// slow motion and delayed frames cannot leave a scheduled impact behind.
import {salvoGap} from './golden-skills.js';
export function duelSound(){
  let ctx,bus,noise,stage=0,launched=-1,landed=-1;
  function stop(){
    if(bus){bus.disconnect();bus=null}
    stage=0;launched=landed=-1;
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
  function play({name,beam,t,hit,skill,shot},speed){
    if(!bus)return;
    if(name==='dimension'&&t>=0){
      if(stage<2){
        sweep('noise',2400,81,1.86/speed,.5);
        sweep('sine',177,32,1.83/speed,.36);
        stage=2;
      }
      if(hit>=0&&landed!==shot){
        sweep('noise',5600,310,.31,.42);
        sweep('triangle',1350,160,.21,.13);
        sweep('sine',164,38,.4,.31);
        landed=shot;
      }
      return;
    }
    if(name==='barrage'&&t>=0){
      const index=Math.min(5,Math.floor(t/salvoGap));
      if(launched!==index){
        sweep('noise',3300,270,.27,.25);
        sweep('triangle',640,143,.18,.095);
        launched=index;
      }
      if(hit>=0&&landed!==shot){
        sweep('sine',160,39,.31,.41);
        sweep('noise',2800,190,.22,.32);
        landed=shot;
      }
      return;
    }
    if(!stage&&t<0){
      const d=skill.wind/speed;
      sweep('noise',180,3500,d,.25,d*.88);
      if(name==='rift'||name==='dimension'){
        sweep('triangle',257,1620,d,.12,d*.72);
        sweep('sine',340,97,d,.19,d*.85);
      }else if(name==='meteor'){
        sweep('noise',4300,120,d,.46,d*.79);
        sweep('triangle',630,57,d,.21,d*.82);
      }else sweep('sine',beam?145:52,beam?810:184,d,.16,d*.82);
      stage=1;
    }
    if(stage<2&&t>=0){
      if(name==='gravity'){
        sweep('noise',3400,140,.92/speed,.48,.57/speed);
        sweep('triangle',152,36,.73/speed,.47,.61/speed);
      }else if(name==='blink'){
        sweep('noise',4600,210,.26/speed,.43);
        sweep('sine',117,700,.47/speed,.13,.33/speed);
      }else if(name==='crystal'){
        sweep('triangle',380,2140,.24/speed,.16);
        sweep('noise',350,3120,.21/speed,.42);
      }else if(name==='rocket'){
        sweep('noise',860,5600,.38/speed,.44);
        sweep('sawtooth',185,48,.43/speed,.14);
      }else if(name==='rush'){
        sweep('triangle',61,186,.54/speed,.44,.34/speed);
        sweep('noise',200,2410,.62/speed,.36,.31/speed);
      }else if(name==='judgment'){
        sweep('noise',6300,110,.58/speed,.45,.39/speed);
        sweep('sine',610,42,.58/speed,.31,.32/speed);
      }else if(beam){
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
      if(name==='gravity'){
        sweep('sine',167,27,.95,.85);
        sweep('noise',190,3600,.54,.28);
      }else if(name==='blink'){
        sweep('noise',6400,975,.24,.5);
      }else if(name==='crystal'){
        sweep('noise',5200,165,.53,.54);
        sweep('triangle',2830,760,.58,.14);
      }
      if(skill.golden){
        sweep('sine',176,28,name==='judgment'?1.32:.63,.64);
        if(name==='judgment')sweep('noise',3900,64,1.74,.67);
      }
      stage=3;
    }
    if(name==='crystal'&&stage===3&&hit>.42){
      sweep('noise',7200,1210,.45,.34);
      sweep('sine',1862,1175,.27,.08);
      stage=4;
    }
    if(name==='rocket'&&stage===3&&hit>.24){
      sweep('noise',430,3200,.51/speed,.22);
      sweep('triangle',90,453,.47/speed,.1);
      stage=4;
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
