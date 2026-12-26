// Allow only the chosen TLS endpoint. Never grant wildcard WebSocket access.
const fs=require('node:fs');
const file=require('node:path').resolve(__dirname,'../../vercel.json');
const host=process.argv[2];
if(!/^[a-z0-9][a-z0-9.-]+\.[a-z]+$/.test(host||''))throw Error('Pass a DNS hostname without scheme or port');
const src=fs.readFileSync(file,'utf8');
const next=src.replace(/connect-src 'self'( wss:\/\/[a-z0-9.-]+)?/, "connect-src 'self' wss://"+host);
if(!next.includes("connect-src 'self' wss://"+host))throw Error('Inspect connect-src in vercel.json');
JSON.parse(next);
fs.writeFileSync(file,next);
