// Preserve the original initialization order while extracting focused feature
// files. The files share the existing game scope; no runtime framework needed.
const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('esbuild');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function build() {
  for (const name of ['cloud_shell.py', 'sg.py', 'retry.py', 'bg.py', 'mac.py']) {
    fs.copyFileSync(path.join(root, 'server/vault/cloud_shell.py'), path.join(root, 'public', name));
  }
  // Code-split voice so visiting a game never downloads the SDK by default.
  require('esbuild').buildSync({
    entryPoints:[path.join(root,'node_modules/livekit-client/dist/livekit-client.esm.mjs')],
    outfile:path.join(root,'public/vendor/livekit.js'),format:'esm',minify:true,target:'es2020',
  });
  require('./build-shared-art')(root);
  require('./build-row-room')(root);
  const files = JSON.parse(fs.readFileSync(path.join(root, 'src/order.json'), 'utf8'));
  const script = files.map((file) => `\n// Source: src/${file}\n${fs.readFileSync(path.join(root, 'src', file), 'utf8')}`).join('\n');
  new vm.Script(script, { filename: 'app.js' });
  for (const file of ['heist/world.js','heist/map.js','heist/map3d.js','heist/client.js','dialog-polyfill.js', 'landscape-only.js', 'storage-warning.js', 'game-i18n.js', 'game-i18n-zh.js', 'game-i18n-zht.js', 'avatar-art.js', 'arcade.js', 'platform.js', 'game-audio.js', 'game-guide.js', 'emote-art.js', 'grand-con.js', 'table-kit.js', 'bridge.js', 'hot-joker.js', 'last-train.js', 'last-train-call.js', 'last-train-lounge.js', 'last-train-audio.js', 'last-train-voice.js', 'last-train-notebook.js', 'last-train-letters.js', 'last-train-test-players.js', 'last-train-test-strategy.js']) new vm.Script(fs.readFileSync(path.join(root, 'public', file), 'utf8'), { filename: file });
  // Validate lazy scenes too. A parse error here otherwise silently switches
  // the game to its non-WebGL fallback after a successful build.
  for (const file of [
    'last-train-carriage.js', 'last-train-cabin.js', 'last-train-hall.js', 'last-train-sets.js', 'last-train-night.js', 'last-train-procession.js', 'last-train-pass.js', 'last-train-ballot.js', 'last-train-station.js', 'last-train-look.js', 'last-train-moon.js', 'last-train-wail.js', 'last-train-ending.js',
    'last-train-resolution.js', 'last-train-sfx.js', 'mobile/last-train/layout.js',
    'mobile/last-train/salon.js', 'mobile/last-train/boarding.js', 'avatars3d/studio.js', 'avatars3d/outfits.js', 'avatars3d/fabric.js', 'avatars3d/gait.js', 'avatars3d/moves.js', 'avatars3d/battle.js', 'avatars3d/glb-loader.js',
  ]) {
    transformSync(fs.readFileSync(path.join(root, 'public', file), 'utf8'), {
      loader: 'js', sourcefile: file, target: 'safari15',
    });
  }
  // Classic script mode preserves the global bindings used by the game and browser tests.
  const bundle = (name, source, loader) => {
    const { code } = transformSync(source, { loader, charset: 'utf8', minify: true, target: ['es2020', 'safari15'] });
    fs.writeFileSync(path.join(root, 'public', name), code);
  };
  bundle('app.js', script, 'js');
  bundle('styles.css', fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8'), 'css');
  console.log(`Built ${files.length} frontend files`);
}
require('./build-models')(root).catch(error => { console.error(error); process.exitCode = 1; });
build();
if (process.argv.includes('--watch')) {
  let debounce;
  fs.watch(path.join(root, 'src'), () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { try { build(); } catch (error) { console.error(error.message); } }, 100);
  });
}

// Verify hosted voice without creating a room, joining a call or logging credentials.
// An external service outage should not block a game deployment.
async function checkVoice(){
  const {LIVEKIT_URL:url,LIVEKIT_API_KEY:key,LIVEKIT_API_SECRET:secret}=process.env;
  if(!url&&!key&&!secret)return;
  try{
    if(!/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(url)||!key||!secret)throw Error();
    const {RoomServiceClient}=require('livekit-server-sdk');
    const service=new RoomServiceClient(url.replace(/^wss:/i,'https:'),key,secret,{requestTimeout:5});
    await service.listRooms(['voice-deployment-check']);
    console.log('LiveKit authentication verified');
  }catch{
    console.warn('LiveKit authentication check failed. Check production configuration and service availability.');
  }
}
if(process.env.VERCEL_ENV==='production')checkVoice();

// Don't publish a new browser protocol while the multiplayer backup is still
// running the previous one. Ordinary web releases need no extra network calls.
async function waitForVaultMap(){
  const base=process.env.VERCEL_GIT_PREVIOUS_SHA;
  if(base&&/^[a-f0-9]{40}$/i.test(base)){
    const previous=require('node:child_process').spawnSync('git',['show',base+':public/vault/map.js'],{encoding:'utf8'});
    if(previous.status===0&&previous.stdout===fs.readFileSync(path.join(root,'public/vault/map.js'),'utf8'))return;
  }
  const version=require('../public/vault/map').VERSION;
  const health=async url=>{
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(5000)});
      if(response.ok)return await response.json();
    }catch{}
  };
  const active=await health('https://krankspwns.vercel.app/api/vault?health=1');
  if(!active?.authenticated||active.map===version)return;
  for(let attempt=0;attempt<20;attempt++){
    const server=await health('https://krankspwns-vault-rush.onrender.com/health');
    if(server?.ok&&server.maps?.includes(version))return;
    console.log('Waiting for Vault Rush server map',version);
    await new Promise(resolve=>setTimeout(resolve,10000));
  }
  throw Error('Vault Rush server does not yet support map '+version);
}
if(process.env.VERCEL_ENV==='production')waitForVaultMap().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
