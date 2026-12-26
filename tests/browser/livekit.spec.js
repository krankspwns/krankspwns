const {test,expect}=require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}});
test('LiveKit adapter publishes a single mic, restricts recipients and tears down on phase change',async({page})=>{
  await page.route('**/voice-test',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<div id="controls"></div>'}));
  await page.goto('/voice-test');
  await page.route('**/vendor/livekit.js',route=>route.fulfill({contentType:'application/javascript',body:`
    import {Room as SDKRoom} from '/vendor/livekit.js?real';
    export {RoomEvent,Track} from '/vendor/livekit.js?real';
    export class Room extends SDKRoom {
      constructor(){
        super();
        this.connect=window.testConnect;
        this.disconnect=async()=>{window.report.closed=true};
      }
    }
  `}));
  await page.addScriptTag({url:'/last-train-call.js'});
  await page.evaluate(async()=>{
    const {Room,RoomEvent,Track}=await import('/vendor/livekit.js');
    const out=window.report={publishes:0,notes:[]};
    // Exercise the shipped SDK surface without needing a production account or making any network calls.
    window.testConnect=async function(url,token){
      if(token!=='fixture'||!url.endsWith('.livekit.cloud'))throw Error('Unexpected connection');
      window.room=this;
      this.localParticipant.setTrackSubscriptionPermissions=(all,list)=>{out.all=all;out.list=list};
      this.localParticipant.publishTrack=async(track,opts)=>{
        out.publishes++;window.mic=track;out.audio=opts.source===Track.Source.Microphone;
        return {mute:async()=>{out.muted=true},unmute:async()=>{out.muted=false}};
      };
    };

    window.call=trainCall(document.querySelector('#controls'),async data=>{
      if(data.op==='join'){
        window.state={meId:'a',calls:{a:data.session,b:'other'},canTalk:true,remainingMs:60000,receivedAt:Date.now()};
        return {...window.state,livekit:{url:'wss://fixture.livekit.cloud',token:'fixture'}};
      }
    },message=>out.notes.push(message));
    window.receive=()=>{
      const remote={mediaStreamTrack:mic,attach:audio=>{audio.srcObject=new MediaStream([mic])},detach:audio=>{audio.srcObject=null}};
      room.remoteParticipants.set('b:other',{getTrackPublication:()=>({track:remote})});
      room.emit(RoomEvent.TrackSubscribed,remote);
    };
  });
  const button=page.locator('button').first();
  await button.click();
  await expect(button).toHaveText('Mute · 0');
  expect(await page.evaluate(()=>report)).toMatchObject({all:false,audio:true,publishes:1,list:[{participantIdentity:'b:other',allowAll:true}]});
  await page.evaluate(()=>receive());
  await expect(button).toHaveText('Mute · 1');
  await button.click();
  expect(await page.evaluate(()=>report.muted&&!mic.enabled)).toBe(true);
  await button.click();
  expect(await page.evaluate(()=>!report.muted&&mic.enabled)).toBe(true);
  await page.evaluate(()=>call.sync({...state,calls:{a:state.calls.a}}));
  await expect(page.locator('audio')).toHaveCount(0);
  expect(await page.evaluate(()=>report.list)).toEqual([]);
  await page.evaluate(()=>call.sync({...state,canTalk:false}));
  expect(await page.evaluate(()=>report.closed&&mic.readyState==='ended')).toBe(true);
});
