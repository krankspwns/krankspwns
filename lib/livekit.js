// Called only after the game has validated the seat and committed a voice join.
// No room name, grant, participant identity or role comes from the browser.
async function voiceGrant(scope, entry, id, session) {
  const {LIVEKIT_URL:url, LIVEKIT_API_KEY:key, LIVEKIT_API_SECRET:secret}=process.env;
  if(!url&&!key&&!secret)return undefined;
  if(!entry?.channel||entry.session!==session)return undefined;
  if(!/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(url)||!key||!secret){
    throw Object.assign(Error('Voice is not configured.'),{status:503});
  }
  const {AccessToken,TrackSource}=require('livekit-server-sdk');
  const token=new AccessToken(key,secret,{identity:id+':'+session,ttl:90});
  token.addGrant({
    room:scope+'-'+entry.channel,roomJoin:true,
    canSubscribe:true,canPublish:true,canPublishData:false,
    canPublishSources:[TrackSource.MICROPHONE],
  });
  return {url,token:await token.toJwt()};
}
module.exports={voiceGrant};
