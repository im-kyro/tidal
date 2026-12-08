require('dotenv').config();
const express=require('express'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const E=process.env,PORT=E.PORT||3000,BASE=(E.BASE_URL||'').replace(/\/$/,''),SECRET=E.SESSION_SECRET||'change-me';
const CID=E.DISCORD_CLIENT_ID||'1531163613082161213';
const LAUNCH=new Date('2027-01-01T00:00:00-06:00').getTime();
const launched=()=>E.LAUNCHED==='true'||Date.now()>=LAUNCH;
const ADMINS=new Set(['1234613537016643718','1383169013978239111',...(E.ADMIN_IDS||'').split(',').filter(Boolean)]);
const OPEN=E.OPEN_ADMIN_SIGNUPS==='true';
const DBF=path.join(E.DATA_DIR||__dirname,'db.json');
const TERMS=`# Terms of Service

Last updated: December 2026. By using Tidal you agree to these terms.

## The service
Tidal is a moderation and staff-management tool for Emergency Response: Liberty County (ER:LC) communities. It is not affiliated with Roblox, Discord, or Police Roleplay Community.

## Your account
You sign in with Discord. You are responsible for activity on your account and for the staff you invite to your server. Server admins decide who can moderate their server.

## Acceptable use
Do not abuse the service, attempt to access other servers' data, overload the API, or use Tidal to harass people. We may ban servers or accounts that break these rules.

## Premium
Premium costs $3.99 per month per server and unlocks extras such as a custom join code. Premium can also be gifted by Tidal staff. Premium may be removed from banned servers.

## Availability
Tidal is provided as is. We may change the service, schedule maintenance, or be unavailable at times.

## Contact
Questions? Join our Discord server.`;
const PRIV=`# Privacy Policy

Last updated: December 2026.

## What we collect
When you sign in with Discord we store your Discord ID, username, avatar, and the list of servers you can manage. If you link one, we store your Roblox username and ID. Server admins give us an ER:LC server key, which we store encrypted. We store moderation cases that staff create (the player, the staff member, the reason, and the time).

## How we use it
To run the service: sign you in, show your servers, send commands to ER:LC on your behalf, and show moderation history to your server's staff. The public dashboard shows only partly hidden player names and no reasons.

## Sharing
We do not sell your data. We call the Discord, Roblox, and ER:LC APIs to provide features. Data is visible to your server's staff and to Tidal admins for support and safety.

## Deleting data
Ask a Tidal admin in our Discord server to remove your account, or remove your server from Tidal.

## Cookies
We use one sign-in cookie. We do not use advertising cookies.`;
let db={users:{},servers:{},alerts:[],global:null,hist:{},incidents:[],maint:{on:false,message:'',until:0},files:{}};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(DBF)))}catch{}
db.files=Object.assign({terms:TERMS,privacy:PRIV,tagline:'The next era of staff management.'},db.files);
const save=()=>fs.writeFileSync(DBF,JSON.stringify(db));
// ---- crypto
const KEY=crypto.scryptSync(SECRET,'tidal',32);
const enc=t=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY,iv),d=Buffer.concat([c.update(t,'utf8'),c.final()]);return[iv,c.getAuthTag(),d].map(b=>b.toString('base64')).join('.')};
const dec=s=>{if(!s)return'';try{const[iv,tag,d]=s.split('.').map(x=>Buffer.from(x,'base64')),c=crypto.createDecipheriv('aes-256-gcm',KEY,iv);c.setAuthTag(tag);return Buffer.concat([c.update(d),c.final()]).toString('utf8')}catch{return''}};
const sign=v=>v+'.'+crypto.createHmac('sha256',SECRET).update(v).digest('hex');
const unsign=s=>{if(!s)return;const i=s.lastIndexOf('.'),v=s.slice(0,i);return sign(v)===s?v:undefined};
const cookies=q=>Object.fromEntries((q.headers.cookie||'').split(';').filter(Boolean).map(c=>{const i=c.indexOf('=');return[c.slice(0,i).trim(),decodeURIComponent(c.slice(i+1))]}));
const genCode=()=>{let c;do{c=crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(Object.values(db.servers).some(s=>s.code===c));return c};
for(const s of Object.values(db.servers)){if(s.erlcKey){s.keyEnc=enc(s.erlcKey);delete s.erlcKey}s.members=s.members||{[s.ownerId]:{role:'admin',at:s.createdAt}};s.requests=s.requests||[];s.code=s.code||genCode();s.cases=s.cases||[]}
const isAdmin=u=>!!u&&(ADMINS.has(u.id)||OPEN);
const active=s=>s.premiumUntil&&s.premiumUntil>Date.now();
const roleOf=(u,s)=>(s.members[u.id]&&s.members[u.id].role)||(isAdmin(u)?'admin':null);
const censor=n=>{n=String(n||'');const k=Math.ceil(n.length/2);return n.slice(0,k)+'*'.repeat(n.length-k)};
const notify=(uid,title,body,dmToo)=>{db.alerts.push({id:crypto.randomUUID(),to:uid,title,body,at:Date.now()});if(db.alerts.length>3000)db.alerts.splice(0,500);if(dmToo)dm(uid,`**${title}**\n${body}`)};
const dm=async(uid,text)=>{if(!E.DISCORD_BOT_TOKEN)return;try{const H={Authorization:'Bot '+E.DISCORD_BOT_TOKEN,'Content-Type':'application/json'};
 const ch=await(await fetch('https://discord.com/api/v10/users/@me/channels',{method:'POST',headers:H,body:JSON.stringify({recipient_id:uid})})).json();
 await fetch(`https://discord.com/api/v10/channels/${ch.id}/messages`,{method:'POST',headers:H,body:JSON.stringify({content:text})})}catch{}};
// ---- Roblox
const rbc={},avc={};
const rbUser=async n=>{const k=n.toLowerCase();if(rbc[k]&&Date.now()-rbc[k].t<36e5)return rbc[k].v;let v=null;
 try{const j=await(await fetch('https://users.roblox.com/v1/usernames/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usernames:[n],excludeBannedUsers:false}),signal:AbortSignal.timeout(5000)})).json();const u=j.data&&j.data[0];if(u)v={id:u.id,name:u.name}}catch{}
 rbc[k]={t:Date.now(),v};return v};
const avatars=async ids=>{ids=[...new Set(ids.filter(Boolean))];const need=ids.filter(i=>!avc[i]||Date.now()-avc[i].t>36e5);
 if(need.length)try{const j=await(await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${need.join(',')}&size=150x150&format=Png&isCircular=false`,{signal:AbortSignal.timeout(5000)})).json();(j.data||[]).forEach(d=>avc[d.targetId]={t:Date.now(),u:d.imageUrl})}catch{}
 return Object.fromEntries(ids.map(i=>[i,(avc[i]&&avc[i].u)||null]))};
// ---- app + middleware
const app=express();app.set('trust proxy',1);app.use(express.json());
app.use((q,r,n)=>{const o=q.headers.origin;if(o&&/^https:\/\/([a-z]+\.)?tidalz\.xyz$/.test(o))r.set({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,PUT,PATCH,DELETE'});if(q.method==='OPTIONS')return r.sendStatus(204);n()});
app.use((q,r,n)=>{const v=unsign(cookies(q).tid);if(v){const[id,exp]=v.split(':');if(+exp>Date.now())q.user=db.users[id]}n()});
const OPENAPI=/^\/api\/(me|status|files|alerts|stats|feed|ping)/;
app.use((q,r,n)=>{if(db.maint.on&&q.path.startsWith('/api/')&&!OPENAPI.test(q.path)&&!isAdmin(q.user))return r.status(503).json({error:'Tidal is under maintenance',maintenance:true});n()});
const need=(q,r,n)=>q.user?n():r.status(401).json({error:'Sign in required'});
const adm=(q,r,n)=>isAdmin(q.user)?n():r.status(403).json({error:'Admins only'});
const cookieOpts='Path=/; HttpOnly; SameSite=Lax; Max-Age=604800'+(BASE.startsWith('https')?'; Secure':'');
// ---- Discord OAuth
app.get('/auth/login',(q,r)=>{const st=crypto.randomBytes(12).toString('hex');
 r.append('Set-Cookie',`tst=${sign(st)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`+(BASE.startsWith('https')?'; Secure':''));
 r.append('Set-Cookie',`tnext=${encodeURIComponent(q.query.next||'/')}; Path=/; Max-Age=600`);
 r.redirect('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:CID,response_type:'code',redirect_uri:BASE+'/auth/callback',scope:'identify guilds',state:st,prompt:'none'}))});
app.get('/auth/callback',async(q,r)=>{try{
 const c=cookies(q);if(unsign(c.tst)!==q.query.state)return r.status(400).send('Bad state');
 const t=await(await fetch('https://discord.com/api/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID,client_secret:E.DISCORD_CLIENT_SECRET||'',grant_type:'authorization_code',code:q.query.code,redirect_uri:BASE+'/auth/callback'})})).json();
 if(!t.access_token)return r.status(400).send('Discord login failed');
 const H={Authorization:'Bearer '+t.access_token};
 const me=await(await fetch('https://discord.com/api/users/@me',{headers:H})).json();
 const gs=await(await fetch('https://discord.com/api/users/@me/guilds',{headers:H})).json();
 const manage=(Array.isArray(gs)?gs:[]).filter(g=>g.owner||(BigInt(g.permissions)&0x20n)).map(g=>({id:g.id,name:g.name,icon:g.icon}));
 const old=db.users[me.id]||{};db.users[me.id]={...old,id:me.id,username:me.global_name||me.username,avatar:me.avatar,guilds:manage,joined:old.joined||Date.now()};save();
 r.append('Set-Cookie',`tid=${encodeURIComponent(sign(me.id+':'+(Date.now()+6048e5)))}; ${cookieOpts}`);
 r.redirect(decodeURIComponent(c.tnext||'/'))}catch(e){r.status(500).send('Login error')}});
app.get('/auth/logout',(q,r)=>{r.append('Set-Cookie','tid=; Path=/; Max-Age=0');r.redirect('/')});
// ---- public
app.get('/api/ping',(q,r)=>r.json({ok:true}));
app.get('/api/me',(q,r)=>{const u=q.user;r.json({user:u?{id:u.id,username:u.username,avatar:u.avatar,admin:isAdmin(u),roblox:u.roblox||null}:null,invite:E.DISCORD_INVITE||'#',launched:launched(),maintenance:db.maint.on?{message:db.maint.message,until:db.maint.until}:null})});
app.get('/api/alerts',(q,r)=>r.json({global:db.global,mine:q.user?db.alerts.filter(a=>a.to===q.user.id).slice(-10):[]}));
app.get('/api/stats',(q,r)=>{const S=Object.values(db.servers).filter(s=>!s.banned);r.json({servers:S.length,people:Object.keys(db.users).length,players:S.reduce((a,s)=>a+(s.live&&s.live.ok?s.live.players:0),0),moderations:S.reduce((a,s)=>a+s.cases.filter(c=>c.type!=='command').length,0)})});
app.get('/api/feed',async(q,r)=>{const all=[];for(const s of Object.values(db.servers))if(!s.banned)for(const c of s.cases)if(c.type!=='command')all.push({...c,server:s.name});
 all.sort((a,b)=>b.at-a.at);const top=all.slice(0,10),av=await avatars(top.flatMap(c=>[c.targetId,c.staffRbx]));
 r.json(top.map(c=>({id:c.id,type:c.type,target:censor(c.target),targetAv:av[c.targetId]||null,staff:c.by,staffAv:av[c.staffRbx]||null,server:c.server,at:c.at})))});
app.get('/api/files/:n',(q,r)=>{const t=db.files[q.params.n];t===undefined?r.status(404).json({error:'Not found'}):r.json({text:t})});
// ---- account
app.post('/api/me/roblox',need,async(q,r)=>{const n=String(q.body.name||'').trim();if(!/^\w{3,20}$/.test(n))return r.status(400).json({error:'Enter a valid Roblox username'});
 const u=await rbUser(n);if(!u)return r.status(404).json({error:'Roblox user not found'});q.user.roblox=u;save();r.json(u)});
// ---- servers
const sv=(s,u)=>({id:s.id,name:s.name,ownerId:s.ownerId,premium:!!active(s),premiumUntil:s.premiumUntil||0,banned:!!s.banned,banReason:s.banReason||'',role:u?roleOf(u,s):null,players:s.live&&s.live.ok?s.live.players:null,max:s.live?s.live.max:null,hasKey:!!s.keyEnc,settings:s.settings});
const mine=(q,r,n)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Server not found'});
 if(!roleOf(q.user,s))return r.status(403).json({error:'You are not a member of this server'});
 if(s.banned)return r.status(403).json({error:'This server is banned from Tidal: '+(s.banReason||'no reason given')});q.srv=s;n()};
const sadm=(q,r,n)=>q.role==='admin'?n():r.status(403).json({error:'Server admins only'});
const withRole=(q,r,n)=>{q.role=roleOf(q.user,q.srv);n()};
app.get('/api/servers',need,(q,r)=>{const u=q.user,all=Object.values(db.servers);
 r.json({servers:all.filter(s=>roleOf(u,s)&&!(isAdmin(u)&&!s.members[u.id])).map(s=>sv(s,u)),pending:all.filter(s=>s.requests.some(x=>x.uid===u.id)).map(s=>({id:s.id,name:s.name})),guilds:u.guilds.filter(g=>!db.servers[g.id])})});
app.post('/api/servers',need,(q,r)=>{const g=q.user.guilds.find(g=>g.id===q.body.guildId);if(!g)return r.status(403).json({error:'You need Manage Server in that guild'});
 if(db.servers[g.id])return r.status(409).json({error:'Already added'});
 db.servers[g.id]={id:g.id,name:g.name,ownerId:q.user.id,keyEnc:q.body.erlcKey?enc(String(q.body.erlcKey).trim()):'',code:genCode(),createdAt:Date.now(),members:{[q.user.id]:{role:'admin',at:Date.now()}},requests:[],cases:[],settings:{logChannel:'',modRole:'',prefix:'!',requireReason:true,dmOnAction:true}};save();r.json(sv(db.servers[g.id],q.user))});
app.post('/api/join',need,(q,r)=>{const c=String(q.body.code||'').trim().toLowerCase(),s=Object.values(db.servers).find(s=>s.code.toLowerCase()===c);
 if(!c||!s||s.banned)return r.status(404).json({error:'No server uses that code'});
 if(s.members[q.user.id])return r.status(409).json({error:'You are already in this server'});
 if(s.requests.some(x=>x.uid===q.user.id))return r.status(409).json({error:'Request already sent'});
 s.requests.push({uid:q.user.id,username:q.user.username,at:Date.now()});
 Object.keys(s.members).filter(i=>s.members[i].role==='admin').forEach(i=>notify(i,'New join request',`${q.user.username} asked to join ${s.name}.`));save();r.json({ok:true,server:s.name})});
app.get('/api/servers/:id',need,mine,withRole,(q,r)=>{const s=q.srv,o=sv(s,q.user);
 if(q.role==='admin'){o.code=s.code;o.requests=s.requests;o.members=Object.entries(s.members).map(([id,m])=>({id,role:m.role,username:(db.users[id]||{}).username||id,owner:id===s.ownerId}))}r.json(o)});
app.patch('/api/servers/:id',need,mine,withRole,sadm,(q,r)=>{const b=q.body,s=q.srv;if(typeof b.name==='string'&&b.name.trim())s.name=b.name.slice(0,60);
 if(typeof b.erlcKey==='string'&&b.erlcKey.trim())s.keyEnc=enc(b.erlcKey.trim());
 if(b.settings)for(const k of Object.keys(s.settings))if(k in b.settings)s.settings[k]=typeof s.settings[k]==='boolean'?!!b.settings[k]:String(b.settings[k]).slice(0,100);
 if(b.resetCode)s.code=genCode();
 if(typeof b.code==='string'&&b.code.trim()){if(!active(s))return r.status(403).json({error:'Custom join codes need premium'});const c=b.code.trim();
  if(!/^[A-Za-z0-9-]{3,20}$/.test(c))return r.status(400).json({error:'Use 3-20 letters, numbers, or dashes'});
  if(Object.values(db.servers).some(x=>x.id!==s.id&&x.code.toLowerCase()===c.toLowerCase()))return r.status(409).json({error:'That code is taken'});s.code=c}
 save();r.json({ok:true})});
app.post('/api/servers/:id/requests/:uid/:act',need,mine,withRole,sadm,(q,r)=>{const s=q.srv,i=s.requests.findIndex(x=>x.uid===q.params.uid);if(i<0)return r.status(404).json({error:'Request not found'});
 s.requests.splice(i,1);if(q.params.act==='approve'){s.members[q.params.uid]={role:q.body.role==='admin'?'admin':'mod',at:Date.now()};notify(q.params.uid,'Request approved',`You can now moderate ${s.name}.`,true)}else notify(q.params.uid,'Request denied',`${s.name} declined your request.`);save();r.json({ok:true})});
app.post('/api/servers/:id/members/:uid',need,mine,withRole,sadm,(q,r)=>{const s=q.srv,m=s.members[q.params.uid];if(!m||q.params.uid===s.ownerId)return r.status(400).json({error:'Cannot change this member'});m.role=q.body.role==='admin'?'admin':'mod';save();r.json({ok:true})});
app.delete('/api/servers/:id/members/:uid',need,mine,withRole,sadm,(q,r)=>{const s=q.srv;if(!s.members[q.params.uid]||q.params.uid===s.ownerId)return r.status(400).json({error:'Cannot remove this member'});delete s.members[q.params.uid];save();r.json({ok:true})});
// ---- ER:LC (server key stays on the server)
const EL='https://api.policeroleplay.community/v1/server';
const erlc=async(s,p,o={})=>{const key=dec(s.keyEnc);if(!key)throw{code:400,msg:'No ER:LC server key set. A server admin can add one in Admin settings.'};
 const x=await fetch(EL+p,{...o,headers:{'server-key':key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000)});const j=await x.json().catch(()=>({}));
 if(!x.ok)throw{code:x.status,msg:j.message||'ER:LC API error '+x.status};return j};
const PATHS={info:'',players:'/players',queue:'/queue',staff:'/staff',joinlogs:'/joinlogs',killlogs:'/killlogs',commandlogs:'/commandlogs',modcalls:'/modcalls',bans:'/bans',vehicles:'/vehicles'};
const fail=(r,e)=>r.status(e.code||500).json({error:e.msg||'Request failed'});
app.get('/api/servers/:id/erlc/:what',need,mine,async(q,r)=>{const p=PATHS[q.params.what];if(p===undefined)return r.status(404).json({error:'Unknown'});try{r.json(await erlc(q.srv,p))}catch(e){fail(r,e)}});
app.post('/api/servers/:id/erlc-command',need,mine,async(q,r)=>{const c=String(q.body.command||'').slice(0,200);if(!c.startsWith(':'))return r.status(400).json({error:'Commands start with :'});
 try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:c})});q.srv.cases.push({id:crypto.randomUUID(),type:'command',target:'',reason:c,by:q.user.username,at:Date.now()});save();r.json({ok:true})}catch(e){fail(r,e)}});
app.get('/api/servers/:id/cases',need,mine,(q,r)=>r.json(q.srv.cases.filter(c=>c.type!=='command').slice(-200).reverse()));
app.post('/api/servers/:id/cases',need,mine,async(q,r)=>{const{type,target,reason}=q.body;
 if(!['warn','kick','ban','note'].includes(type)||!String(target||'').trim())return r.status(400).json({error:'Type and Roblox username required'});
 if(q.srv.settings.requireReason&&!String(reason||'').trim())return r.status(400).json({error:'A reason is required'});
 const rb=await rbUser(String(target).trim());
 const c={id:crypto.randomUUID(),type,target:(rb?rb.name:String(target).trim()).slice(0,40),targetId:rb?rb.id:null,reason:String(reason||'').slice(0,300),by:q.user.username,staffRbx:q.user.roblox?q.user.roblox.id:null,at:Date.now()};
 if(type==='kick'||type==='ban'){try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:`:${type} ${c.target}`})})}catch(e){return fail(r,e)}}
 q.srv.cases.push(c);save();r.json(c)});
app.post('/api/servers/:id/premium/checkout',need,mine,(q,r)=>r.status(501).json({error:'Payments are not connected yet. Ask a Tidal admin to gift premium.'}));
// ---- admin
app.get('/api/admin/overview',need,adm,(q,r)=>{const S=Object.values(db.servers);r.json({users:Object.keys(db.users).length,servers:S.length,premium:S.filter(active).length,banned:S.filter(s=>s.banned).length,list:S.map(s=>sv(s,q.user)),global:db.global,maint:db.maint,incidents:db.incidents.slice(-20).reverse()})});
const sget=(q,r)=>{const s=db.servers[q.params.id];if(!s)r.status(404).json({error:'Not found'});return s};
app.post('/api/admin/servers/:id/ban',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;s.banned=true;s.banReason=String(q.body.reason||'No reason given').slice(0,200);save();notify(s.ownerId,'Your server was banned from Tidal',`${s.name} was banned. Reason: ${s.banReason}`,true);r.json(sv(s,q.user))});
app.post('/api/admin/servers/:id/unban',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;s.banned=false;s.banReason='';save();notify(s.ownerId,'Your server was unbanned',`${s.name} can use Tidal again.`,true);r.json(sv(s,q.user))});
app.post('/api/admin/servers/:id/gift',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;const d=Math.min(Math.max(+q.body.days||30,1),36500);s.premiumUntil=Math.max(Date.now(),s.premiumUntil||0)+d*864e5;save();notify(s.ownerId,'You were gifted Tidal Premium',`${s.name} now has premium for ${d} more days.`,true);r.json(sv(s,q.user))});
app.post('/api/admin/global-alert',need,adm,(q,r)=>{const m=String(q.body.message||'').trim().slice(0,300);db.global=m?{message:m,by:q.user.username,at:Date.now()}:null;save();r.json({global:db.global})});
const closeInc=id=>{const i=db.incidents.find(x=>x.id===id);if(i&&!i.end)i.end=Date.now()};
app.post('/api/admin/maintenance',need,adm,(q,r)=>{const m=db.maint;if(q.body.on){const mins=+q.body.minutes||0,id=crypto.randomUUID();m.on=true;m.message=String(q.body.message||'We are making improvements. Back soon.').slice(0,300);m.until=mins?Date.now()+mins*6e4:0;m.inc=id;
  db.incidents.push({id,type:'maintenance',title:'Scheduled maintenance',body:m.message,start:Date.now(),end:null})}else{m.on=false;closeInc(m.inc)}save();r.json(m)});
app.post('/api/admin/incidents',need,adm,(q,r)=>{const t=String(q.body.title||'').trim().slice(0,100);if(!t)return r.status(400).json({error:'Title required'});db.incidents.push({id:crypto.randomUUID(),type:q.body.type==='maintenance'?'maintenance':'incident',title:t,body:String(q.body.body||'').slice(0,300),start:Date.now(),end:null});save();r.json({ok:true})});
app.post('/api/admin/incidents/:id/resolve',need,adm,(q,r)=>{closeInc(q.params.id);save();r.json({ok:true})});
// ---- file editor (locked unless EDIT_UNLOCKED=true)
const unlocked=()=>E.EDIT_UNLOCKED==='true';
app.get('/api/edit',need,adm,(q,r)=>r.json({locked:!unlocked(),files:unlocked()?db.files:{}}));
app.put('/api/files/:n',need,adm,(q,r)=>{if(!unlocked())return r.status(423).json({error:'Editing is locked'});if(db.files[q.params.n]===undefined)return r.status(404).json({error:'Not found'});db.files[q.params.n]=String(q.body.text||'').slice(0,40000);save();r.json({ok:true})});
// ---- status + history
const ping=async(u,o)=>{const t=Date.now();try{const x=await fetch(u,{...o,signal:AbortSignal.timeout(5000)});return{ok:x.status<500,ms:Date.now()-t}}catch{return{ok:false,ms:null}}};
const hr=t=>Math.floor(t/36e5);
const rec=(n,ok)=>{if(ok===null)return;const h=db.hist[n]=db.hist[n]||{},k=hr(Date.now()),b=h[k]=h[k]||{u:0,n:0};b.n++;if(ok)b.u++;for(const x in h)if(+x<k-2160)delete h[x]};
let cur=null,curAt=0;
const check=async()=>{if(db.maint.on&&db.maint.until&&Date.now()>db.maint.until){db.maint.on=false;closeInc(db.maint.inc)}
 const[bot,el]=await Promise.all([E.DISCORD_BOT_TOKEN?ping('https://discord.com/api/v10/users/@me',{headers:{Authorization:'Bot '+E.DISCORD_BOT_TOKEN}}):Promise.resolve({ok:null}),ping(EL,{headers:{'server-key':E.ERLC_DEFAULT_KEY||'x'}})]);
 const S=Object.values(db.servers).filter(s=>!s.banned),L=S.filter(s=>s.live);
 cur=[{name:'Website',ok:true},{name:'API',ok:true},{name:'Discord bot',ok:bot.ok,ms:bot.ms,note:bot.ok===null?'Not configured':''},{name:'ER:LC API',ok:el.ok,ms:el.ms},{name:'Servers',ok:L.length?L.filter(s=>s.live.ok).length/L.length>=.5:true,note:`${S.length} connected`}];
 cur.forEach(c=>rec(c.name,c.ok));curAt=Date.now();save()};
const view=()=>{const now=hr(Date.now());return{checkedAt:curAt,maintenance:db.maint.on?{message:db.maint.message,until:db.maint.until}:null,servers:Object.values(db.servers).filter(s=>!s.banned).length,
 components:cur.map(c=>{const h=db.hist[c.name]||{};const up=d=>{let u=0,n=0;for(let i=0;i<d*24;i++){const b=h[now-i];if(b){u+=b.u;n+=b.n}}return n?+(u/n*100).toFixed(2):null};const bars=[];for(let i=23;i>=0;i--){const b=h[now-i];bars.push(b?b.u/b.n:null)}return{...c,up7:up(7),up30:up(30),up90:up(90),bars}}),
 incidents:db.incidents.filter(i=>(i.end||Date.now())>Date.now()-14*864e5).slice(-50)}};
app.get('/api/status',async(q,r)=>{if(!cur||Date.now()-curAt>6e4)await check();r.json(view())});
const refreshLive=async()=>{for(const s of Object.values(db.servers)){if(s.banned||!s.keyEnc)continue;try{const i=await erlc(s,'');s.live={ok:true,players:i.CurrentPlayers,max:i.MaxPlayers,at:Date.now()}}catch{s.live={...(s.live||{}),ok:false,at:Date.now()}}await new Promise(x=>setTimeout(x,400))}save()};
app.use(express.static(path.join(__dirname,'public')));
app.get('*',(q,r)=>r.sendFile(path.join(__dirname,'public/index.html')));
app.listen(PORT,()=>{console.log('Tidal running on',PORT);setTimeout(()=>{check();refreshLive()},3000);setInterval(check,18e4);setInterval(refreshLive,9e4)});
