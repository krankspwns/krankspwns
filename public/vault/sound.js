// Every sound is synthesised here, so the match loads no audio files. Sounds
// from the world are placed around the listener with a panner.
let ctx,master,musicBus,noise,wind,windGain,creak=0;
const prefs=()=>window.GameAudio?.prefs?.()||{sfx:true,music:true};
function start(){
  if(ctx)return ctx;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return null;
  ctx=new AC();
  const limit=ctx.createDynamicsCompressor();limit.threshold.value=-16;limit.connect(ctx.destination);
  master=ctx.createGain();master.gain.value=.8;master.connect(limit);
  musicBus=ctx.createGain();musicBus.gain.value=0;musicBus.connect(limit);
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),low=ctx.createBiquadFilter();
  src.buffer=noise;src.loop=true;low.type='bandpass';low.frequency.value=420;low.Q.value=.5;
  windGain=ctx.createGain();windGain.gain.value=0;wind=low;
  src.connect(low).connect(windGain).connect(master);src.start();
  return ctx;
}
export function wake(){try{start()?.state==='suspended'&&ctx.resume()}catch{}}
const ok=()=>ctx?.state==='running'&&prefs().sfx;
// pan is −1 left to 1 right; behind dulls the sound a little.
function out(level,place){
  const g=ctx.createGain();g.gain.value=level*(place?.gain??1);
  let node=g;
  if(place){
    const pan=ctx.createStereoPanner?.();
    if(place.behind){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1300;node.connect(f);node=f}
    if(pan){pan.pan.value=place.pan;node.connect(pan);node=pan}
  }
  node.connect(master);return g;
}
function note(freq,length,{type='sine',level=.12,to=freq,delay=0,place}={}){
  if(!ok())return;
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+length);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+length);
  o.connect(g).connect(out(1,place));o.start(t);o.stop(t+length+.03);
}
function hiss(length,{from=1200,to=from,level=.12,q=.8,type='bandpass',delay=0,place}={}){
  if(!ok())return;
  const t=ctx.currentTime+delay,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  s.buffer=noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,to),t+length);
  g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);
  s.connect(f).connect(g).connect(out(1,place));s.start(t,Math.random());s.stop(t+length+.03);
}
export const play={
  suit(part,astral){
    if(!part){
      hiss(1.2,{from:4200,to:160,level:.17});
      note(astral?980:590,.91,{to:56,level:.1,type:'triangle'});
      return;
    }
    // Crossing pistons, a short metal catch and the final reactor ignition.
    const core=part===4;
    hiss(.15,{from:3200,to:660,level:.22});
    note(core?190:290,.26,{to:core?35:68,level:core?.26:.15});
    note(astral?2080:1180,.14,{delay:.035,to:520,type:'triangle',level:.06});
    if(core)hiss(.87,{from:155,to:1650,level:.21,q:2});
  },
  step(place,heavy){hiss(.07,{from:heavy?260:520,to:180,level:place?.13:.045,place});note(heavy?78:105,.06,{level:place?.07:.025,to:55,place})},
  jingle(place,amount=.05){for(let i=0;i<3;i++)note(2300+i*430+Math.random()*250,.07,{type:'triangle',level:amount,delay:i*.028,place})},
  coin(chain=0){const f=660*2**(Math.min(chain,14)/12);note(f,.09,{type:'triangle',level:.1});note(f*1.5,.2,{type:'triangle',level:.09,delay:.055})},
  crown(){[523,659,784,1047].forEach((f,i)=>note(f,.32,{type:'triangle',level:.1,delay:i*.07}))},
  pour(i=0){note(1100+i*70,.06,{type:'triangle',level:.05});note(2300,.04,{level:.03})},
  bank(){[392,523,659,784,1047].forEach((f,i)=>note(f,.42,{type:'triangle',level:.1,delay:i*.055}));hiss(.5,{from:5000,to:9000,level:.03})},
  jump(){hiss(.14,{from:500,to:1500,level:.05});note(210,.12,{level:.05,to:330})},
  slide(){hiss(.5,{from:1500,to:260,level:.13});note(120,.3,{level:.05,to:70})},
  heal(){[523,659,880].forEach((f,i)=>note(f,.25,{level:.09,delay:i*.07}))},
  boom(place){note(70,.6,{level:.5,to:26,place});hiss(.55,{from:1600,to:70,level:.5,type:'lowpass',place});hiss(.25,{from:4200,to:900,level:.13,place})},
  dash(place){hiss(.24,{from:700,to:3600,level:.13,place})},
  land(){hiss(.09,{from:300,to:120,level:.09});note(95,.09,{level:.09,to:52})},
  swing(place){hiss(.15,{from:1900,to:500,level:.1,place})},
  hit(place,heavy){note(heavy?120:160,.2,{type:'square',level:.09,to:45,place});hiss(.12,{from:1700,to:260,level:heavy?.34:.24,place});if(heavy)note(58,.4,{level:.3,to:32,place})},
  hurt(){note(90,.3,{level:.32,to:38});hiss(.2,{from:900,to:150,level:.3});note(1500,.35,{type:'triangle',level:.04,to:900,delay:.05})},
  spill(){for(let i=0;i<6;i++)note(1500+Math.random()*1500,.08,{type:'triangle',level:.05,delay:.05+i*.045})},
  ko(at){hiss(.5,{from:900,to:120,level:.24*(at?.gain??1)});note(210,.5,{level:.2*(at?.gain??1),to:48});note(1250,.5,{level:.05*(at?.gain??1),to:900,delay:.16})},
  bounce(place){note(150,.3,{level:.17,to:620,place});note(300,.24,{type:'triangle',level:.07,to:1100,place})},
  boost(){hiss(.45,{from:600,to:4200,level:.12});note(220,.4,{type:'sawtooth',level:.03,to:880})},
  slip(place){note(1100,.42,{level:.1,to:260,place})},
  item(){note(740,.1,{type:'square',level:.035});note(1110,.16,{type:'square',level:.035,delay:.08})},
  charge(){note(130,.45,{type:'sawtooth',level:.045,to:420})},
  throw(place){hiss(.22,{from:900,to:2600,level:.1,place});note(500,.2,{type:'triangle',level:.06,to:900,place})},
  stomp(place){note(62,.24,{level:.4,to:34,place});hiss(.16,{from:240,to:90,level:.22,place})},
  windup(place,skill,seconds){
    const d=Math.max(.08,seconds||.9),dark=vaultSimulation.rotations.obsidian.includes(skill);
    note(dark?160:70,d,{type:dark?'triangle':'sawtooth',level:.09,to:dark?710:190,place});
    hiss(d,{from:200,to:dark?3100:900,level:.09,place});
  },
  slam(place,skill){
    if(skill==='dimension'||skill==='barrage'){
      for(let i=0;i<4;i++)hiss(.21,{from:4300,to:270,level:.14,delay:i*.14,place});
    }
    if(skill==='beam'||skill==='blink')note(1420,.39,{level:.11,to:92,place});
    if(skill==='crystal'||skill==='gravity')note(540,.62,{type:'triangle',level:.19,to:37,place});
    note(52,.75,{level:.55,to:24,place});hiss(.5,{from:900,to:60,level:.5,type:'lowpass',place});hiss(.9,{from:3000,to:700,level:.06,delay:.1,place})},
  roar(){note(74,1.5,{type:'sawtooth',level:.13,to:46});note(111,1.4,{type:'sawtooth',level:.08,to:60});hiss(1.5,{from:420,to:120,level:.24,type:'lowpass'})},
  horn(){for(const [f,d] of [[146,0],[146,.62],[196,1.24]]){note(f,.55,{type:'sawtooth',level:.09,delay:d,to:f*1.01});note(f*1.5,.55,{type:'sawtooth',level:.05,delay:d,to:f*1.51})}},
  crack(place){hiss(.35,{from:1800,to:180,level:.24,place});note(90,.3,{level:.14,to:40,place})},
  tick(){note(1250,.05,{type:'square',level:.03})},
  click(){note(520,.05,{type:'triangle',level:.05})}
};
// A small score that adds parts as the match turns: pads and harp for the
// sneak, drums when the vault wakes, and a driving run for the escape.
const chords=[[0,7,12,16],[-4,3,8,12],[-7,0,5,9],[-2,5,10,14]];
let beat=0,due=0,section=-1;
function synth(freq,t,length,type,level,cut=1800){
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=cut;
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+Math.min(.12,length*.2));g.gain.exponentialRampToValueAtTime(.0001,t+length);
  o.connect(f).connect(g).connect(musicBus);o.start(t);o.stop(t+length+.05);
}
function drum(t,kind){
  const g=ctx.createGain();g.connect(musicBus);
  if(kind==='kick'){const o=ctx.createOscillator();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(38,t+.16);g.gain.setValueAtTime(.55,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g);o.start(t);o.stop(t+.26);return}
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();s.buffer=noise;f.type='highpass';f.frequency.value=kind==='hat'?7000:1700;
  g.gain.setValueAtTime(kind==='hat'?.07:.2,t);g.gain.exponentialRampToValueAtTime(.001,t+(kind==='hat'?.05:.16));s.connect(f).connect(g);s.start(t,Math.random());s.stop(t+.2);
}
export function score(act){
  if(!ctx||ctx.state!=='running')return;
  const on=act>=0&&prefs().music&&!window.GameAudio?.game;
  musicBus.gain.setTargetAtTime(on?.34:0,ctx.currentTime,.5);
  if(!on){due=0;return}
  if(act!==section){section=act}
  const gap=60/[92,112,138][act]/4;
  if(due<ctx.currentTime-.3){due=ctx.currentTime+.05}
  while(due<ctx.currentTime+.32){
    const s=beat%16,chord=chords[Math.floor(beat/16)%4],root=act===2?146.83:130.81,hz=n=>root*2**(n/12);
    if(s===0){for(const n of chord.slice(0,3))synth(hz(n),due,gap*15,'triangle',.055,900);synth(hz(chord[0]-12),due,gap*(act?3:12),'sine',.2)}
    if(act===0&&[0,3,6,10,12].includes(s))synth(hz(chord[(s*3+beat/16|0)%4]+12),due,.5,'triangle',.06,3200);
    if(act>=1){
      if(s%4===0&&(act===2||s%8===0||s===14))drum(due,'kick');if(s%8===4)drum(due,'snare');if(s%2===0||act===2)drum(due,'hat');
      if([0,3,6,8,11,14].includes(s))synth(hz(chord[0]-12),due,gap*1.6,'sawtooth',.09,420);
      if(s%2===0)synth(hz(chord[(s/2)%4]+12),due,.2,'square',act===2?.032:.022,2400);
    }
    due+=gap;beat++;
  }
}
export function air(level){if(ctx)windGain.gain.setTargetAtTime(ok()?.02+.10*level:0,ctx.currentTime,.25),wind.frequency.setTargetAtTime(340+500*level,ctx.currentTime,.3)}
