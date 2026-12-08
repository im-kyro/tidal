// Keeps db.json in Upstash Redis so it survives restarts on hosts that wipe files.
require('dotenv').config();
const fs=require('fs'),path=require('path'),E=process.env;
const URL_=E.UPSTASH_REDIS_REST_URL,TOKEN=E.UPSTASH_REDIS_REST_TOKEN,FILE=path.join(E.DATA_DIR||__dirname,'db.json');
const redis=async cmd=>{const x=await fetch(URL_,{method:'POST',headers:{Authorization:'Bearer '+TOKEN},body:JSON.stringify(cmd),signal:AbortSignal.timeout(10000)});const j=await x.json();if(!x.ok||j.error)throw new Error(j.error||x.status);return j.result};
(async()=>{
 if(!URL_||!TOKEN){console.warn('WARNING: no Upstash settings, data will NOT survive restarts');return require('./server.js')}
 // if loading fails we crash on purpose, so saved data is never overwritten with an empty file
 let last=await redis(['GET','tidal:db']);if(last)fs.writeFileSync(FILE,last);
 console.log(last?'Loaded saved data':'No saved data yet');require('./server.js');
 let busy=Promise.resolve();
 const push=()=>busy=busy.then(async()=>{if(!fs.existsSync(FILE))return;const now=fs.readFileSync(FILE,'utf8');if(now===last)return;JSON.parse(now);await redis(['SET','tidal:db',now]);last=now}).catch(e=>console.error('Backup failed:',e.message));
 setInterval(push,5000);
 process.on('SIGTERM',()=>push().then(()=>process.exit(0)));
})().catch(e=>{console.error('Could not load saved data:',e.message);process.exit(1)});
