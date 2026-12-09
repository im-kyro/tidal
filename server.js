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
let db={users:{},servers:{},alerts:[],global:null,hist:{},incidents:[],maint:{on:false,message:'',until:0},files:{},tickets:[],wrapped:{on:true}};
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
const TAGS=['Serious RP','Semi-serious','Casual','Economy','Whitelisted depts','Voice chat','Active staff','New server','Events'];
const DIR0={listed:false,desc:'',tags:[],invite:'',color:'#6cb6ec'};
for(const s of Object.values(db.servers)){if(s.erlcKey){s.keyEnc=enc(s.erlcKey);delete s.erlcKey}s.members=s.members||{[s.ownerId]:{role:'admin',at:s.createdAt}};s.requests=s.requests||[];s.code=s.code||genCode();s.cases=s.cases||[];
 s.shifts=s.shifts||{};s.settings={requireReason:s.settings?s.settings.requireReason!==false:true};s.dir=Object.assign({},DIR0,s.dir);
 if(s.icon===undefined){const o=db.users[s.ownerId],g=o&&(o.guilds||[]).find(g=>g.id===s.id);s.icon=g?g.icon:null}}
db.tickets=db.tickets||[];db.wrapped=db.wrapped||{on:true};
const isAdmin=u=>!!u&&(ADMINS.has(u.id)||OPEN);
const active=s=>s.premiumUntil&&s.premiumUntil>Date.now();
const roleOf=(u,s)=>(s.members[u.id]&&s.members[u.id].role)||(isAdmin(u)?'admin':null);
const censor=n=>{n=String(n||'');const k=Math.ceil(n.length/2);return n.slice(0,k)+'*'.repeat(n.length-k)};
const notify=(uid,title,body)=>{db.alerts.push({id:crypto.randomUUID(),to:uid,title,body,at:Date.now()});if(db.alerts.length>3000)db.alerts.splice(0,500)};
const notifyAdmins=(title,body)=>ADMINS.forEach(id=>notify(id,title,body));
// ---- Wrapped: opens Dec 1 every year, stays up until Jan 10, admins can switch it off
const wrapYear=(d=new Date())=>d.getMonth()===11?d.getFullYear():d.getMonth()===0&&d.getDate()<=10?d.getFullYear()-1:null;
const wrapState=u=>{const y=wrapYear();return{on:!!db.wrapped.on,active:!!db.wrapped.on&&y!==null,year:y??new Date().getFullYear(),preview:isAdmin(u)&&!(db.wrapped.on&&y!==null)}};
// ---- Roblox
const rbc={},avc={};
const rbUser=async n=>{const k=n.toLowerCase();if(rbc[k]&&Date.now()-rbc[k].t<36e5)return rbc[k].v;let v=null;
 try{const j=await(await fetch('https://users.roblox.com/v1/usernames/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usernames:[n],excludeBannedUsers:false}),signal:AbortSignal.timeout(5000)})).json();const u=j.data&&j.data[0];if(u)v={id:u.id,name:u.name}}catch{}
 rbc[k]={t:Date.now(),v};return v};
const avatars=async ids=>{ids=[...new Set(ids.filter(Boolean))];const need=ids.filter(i=>!avc[i]||Date.now()-avc[i].t>36e5);
 if(need.length)try{const j=await(await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${need.join(',')}&size=150x150&format=Png&isCircular=false`,{signal:AbortSignal.timeout(5000)})).json();(j.data||[]).forEach(d=>avc[d.targetId]={t:Date.now(),u:d.imageUrl})}catch{}
 return Object.fromEntries(ids.map(i=>[i,(avc[i]&&avc[i].u)||null]))};
// ---- app + middleware
const app=express();app.set('trust proxy',1);app.use(express.json({limit:'600kb'}));
app.use((q,r,n)=>{const o=q.headers.origin;if(o&&/^https:\/\/([a-z]+\.)?tidalz\.xyz$/.test(o))r.set({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,PUT,PATCH,DELETE'});if(q.method==='OPTIONS')return r.sendStatus(204);n()});
app.use((q,r,n)=>{const v=unsign(cookies(q).tid);if(v){const[id,exp]=v.split(':');if(+exp>Date.now()){q.user=db.users[id];if(q.user&&q.user.banned&&!isAdmin(q.user)){q.banned=q.user;q.user=undefined}}}n()});
const OPENAPI=/^\/api\/(me|status|files|alerts|stats|feed|ping|support|discover)/;
app.use((q,r,n)=>{if(db.maint.on&&q.path.startsWith('/api/')&&!OPENAPI.test(q.path)&&!isAdmin(q.user))return r.status(503).json({error:'Tidal is under maintenance',maintenance:true});n()});
const need=(q,r,n)=>q.user?n():r.status(401).json({error:'Sign in required'});
const adm=(q,r,n)=>isAdmin(q.user)?n():r.status(403).json({error:'Admins only'});
const cookieOpts='Path=/; HttpOnly; SameSite=Lax; Max-Age=315360000'+(BASE.startsWith('https')?'; Secure':'');
require('./apps')(app,{db,save,need,roleOf,active,E,CID});
// plain URLs: old ?links redirect (?admin and ?edit stay as they are)
app.get('/',(q,r,n)=>{const p=new URLSearchParams(q.originalUrl.split('?')[1]||'');
 if(p.has('s'))return r.redirect('/servers/'+encodeURIComponent(p.get('s'))+(p.get('t')?'/'+encodeURIComponent(p.get('t')):''));
 const k=['status','discover','servers','terms','privacy','wrapped'].find(k=>p.has(k));if(!k)return n();p.delete(k);const rest=p.toString();r.redirect('/'+k+(rest?'?'+rest:''))});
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
 r.append('Set-Cookie',`tid=${encodeURIComponent(sign(me.id+':'+(Date.now()+31536e7)))}; ${cookieOpts}`);
 r.redirect(decodeURIComponent(c.tnext||'/'))}catch(e){r.status(500).send('Login error')}});
app.get('/auth/logout',(q,r)=>{r.append('Set-Cookie','tid=; Path=/; Max-Age=0');r.redirect('/')});
// ---- public
app.get('/api/ping',(q,r)=>r.json({ok:true}));
app.get('/api/me',(q,r)=>{const u=q.user;r.json({banned:q.banned?{reason:q.banned.banReason||''}:null,user:u?{id:u.id,username:u.username,avatar:u.avatar,admin:isAdmin(u),roblox:u.roblox||null}:null,invite:E.DISCORD_INVITE||'#',launched:launched(),maintenance:db.maint.on?{message:db.maint.message,until:db.maint.until}:null,wrapped:wrapState(u),supportOpen:isAdmin(u)?db.tickets.filter(t=>t.status==='open'&&t.unreadStaff).length:0})});
// notifications (bell)
app.get('/api/alerts',(q,r)=>{const u=q.user,read=u?u.alertsRead||0:0,mine=u?db.alerts.filter(a=>a.to===u.id).slice(-30).reverse():[];
 const g=db.global?{id:'global',title:'Announcement',body:db.global.message,at:db.global.at,global:true}:null;
 const list=(g?[g]:[]).concat(mine).map(a=>({...a,unread:a.at>read}));
 r.json({items:list,unread:list.filter(a=>a.unread).length})});
app.post('/api/alerts/read',need,(q,r)=>{q.user.alertsRead=Date.now();save();r.json({ok:true})});
app.get('/api/people',(q,r)=>{const U=Object.values(db.users).filter(u=>!u.banned);r.json({count:U.length,recent:U.filter(u=>u.avatar).slice(-12).reverse().map(u=>({id:u.id,avatar:u.avatar}))})});
app.get('/api/admin/people',need,adm,(q,r)=>{const s=String(q.query.q||'').toLowerCase().trim();r.json(Object.values(db.users).filter(u=>!s||String(u.username).toLowerCase().includes(s)||u.id===s).slice(0,40).map(u=>({id:u.id,username:u.username,avatar:u.avatar,banned:!!u.banned,banReason:u.banReason||'',admin:isAdmin(u)})))});
app.post('/api/admin/people/:id/:act',need,adm,(q,r)=>{const u=db.users[q.params.id];if(!u)return r.status(404).json({error:'User not found'});if(isAdmin(u))return r.status(400).json({error:'You cannot ban a Tidal admin'});const b=q.params.act==='ban';u.banned=b;u.banReason=b?String(q.body.reason||'').slice(0,200):'';save();r.json({ok:true})});
const COMP_STATES=['auto','ok','degraded','down','unknown'],EXTRA_STATES=['soon','ok','degraded','down'];
app.post('/api/admin/status',need,adm,(q,r)=>{const{name,state,extra}=q.body;if(extra){if(!EXTRA_STATES.includes(state))return r.status(400).json({error:'Bad state'});db.extras=db.extras||[{name:'Tidal Extra',state:'soon'},{name:'CAD & Departments',state:'soon'}];const e=db.extras.find(x=>x.name===name);if(!e)return r.status(404).json({error:'Not found'});e.state=state}else{if(!COMP_STATES.includes(state))return r.status(400).json({error:'Bad state'});db.statusOv=db.statusOv||{};if(state==='auto')delete db.statusOv[name];else db.statusOv[name]=state}save();r.json({ok:true})});
app.get('/api/stats',(q,r)=>{const S=Object.values(db.servers).filter(s=>!s.banned);r.json({servers:S.length,people:Object.keys(db.users).length,players:S.reduce((a,s)=>a+(s.live&&s.live.ok?s.live.players:0),0),moderations:S.reduce((a,s)=>a+s.cases.filter(c=>c.type!=='command').length,0)})});
app.get('/api/feed',async(q,r)=>{const all=[];for(const s of Object.values(db.servers))if(!s.banned)for(const c of s.cases)if(c.type!=='command')all.push({...c,server:s.name});
 all.sort((a,b)=>b.at-a.at);const top=all.slice(0,10),av=await avatars(top.flatMap(c=>[c.targetId,c.staffRbx]));
 r.json(top.map(c=>({id:c.id,type:c.type,target:censor(c.target),targetAv:av[c.targetId]||null,staff:c.by,staffAv:av[c.staffRbx]||null,server:c.server,at:c.at})))});
// ---- server discovery (public)
const onShift=s=>Object.values(s.shifts||{}).filter(x=>x.start).length;
const pub=s=>({id:s.id,name:s.name,icon:s.icon||null,desc:s.dir.desc,tags:s.dir.tags,color:s.dir.color,invite:s.dir.invite,
 joinKey:s.live&&s.live.ok?s.live.joinKey||null:null,players:s.live&&s.live.ok?s.live.players:null,max:s.live&&s.live.ok?s.live.max:null,
 staff:Object.keys(s.members).length,onShift:onShift(s),premium:!!active(s),since:s.createdAt});
app.get('/api/discover',(q,r)=>{const t=String(q.query.q||'').toLowerCase().trim(),tag=String(q.query.tag||''),sort=q.query.sort||'players';
 let L=Object.values(db.servers).filter(s=>!s.banned&&s.dir&&s.dir.listed).map(pub);
 if(t)L=L.filter(s=>(s.name+' '+s.desc).toLowerCase().includes(t));if(tag)L=L.filter(s=>s.tags.includes(tag));
 L.sort(sort==='new'?(a,b)=>b.since-a.since:sort==='name'?(a,b)=>a.name.localeCompare(b.name):(a,b)=>(b.players||0)-(a.players||0));
 r.json({tags:TAGS,servers:L.slice(0,120)})});
// ---- support chat (users talk to Tidal staff)
const tk=t=>({id:t.id,uid:t.uid,username:t.username,avatar:t.avatar,status:t.status,msgs:t.msgs,at:t.at,updated:t.updated,unreadStaff:!!t.unreadStaff,unreadUser:!!t.unreadUser});
const lastSent={};
app.get('/api/support',need,(q,r)=>{const t=[...db.tickets].reverse().find(t=>t.uid===q.user.id&&t.status==='open');
 if(t&&t.unreadUser){t.unreadUser=false;save()}r.json({ticket:t?tk(t):null})});
app.post('/api/support',need,(q,r)=>{const u=q.user,text=String(q.body.text||'').trim().slice(0,1000);if(!text)return r.status(400).json({error:'Write a message first'});
 if(Date.now()-(lastSent[u.id]||0)<1200)return r.status(429).json({error:'Slow down a little'});lastSent[u.id]=Date.now();
 let t=[...db.tickets].reverse().find(t=>t.uid===u.id&&t.status==='open');const fresh=!t;
 if(!t){t={id:crypto.randomUUID(),uid:u.id,username:u.username,avatar:u.avatar,status:'open',msgs:[],at:Date.now()};db.tickets.push(t);if(db.tickets.length>2000)db.tickets.splice(0,200)}
 const wasUnread=t.unreadStaff;t.msgs.push({from:'user',by:u.username,text,at:Date.now()});t.updated=Date.now();t.unreadStaff=true;
 if(fresh||!wasUnread)notifyAdmins(fresh?'New support chat':'New support message',`${u.username}: ${text.slice(0,120)}`);
 save();r.json({ticket:tk(t)})});
app.get('/api/files/:n',(q,r)=>{const t=db.files[q.params.n];t===undefined?r.status(404).json({error:'Not found'}):r.json({text:t})});
// ---- account
app.post('/api/me/roblox',need,async(q,r)=>{const n=String(q.body.name||'').trim();if(!/^\w{3,20}$/.test(n))return r.status(400).json({error:'Enter a valid Roblox username'});
 const u=await rbUser(n);if(!u)return r.status(404).json({error:'Roblox user not found'});q.user.roblox=u;save();r.json(u)});
// ---- servers
const sv=(s,u)=>({id:s.id,name:s.name,icon:s.icon||null,onShift:onShift(s),dir:s.dir,ownerId:s.ownerId,premium:!!active(s),premiumUntil:s.premiumUntil||0,banned:!!s.banned,banReason:s.banReason||'',role:u?roleOf(u,s):null,players:s.live&&s.live.ok?s.live.players:null,max:s.live?s.live.max:null,hasKey:!!s.keyEnc,settings:s.settings,theme:active(s)&&s.theme?s.theme:null});
const mine=(q,r,n)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Server not found'});
 if(!roleOf(q.user,s))return r.status(403).json({error:'You are not a member of this server'});
 if(s.banned)return r.status(403).json({error:'This server is banned from Tidal: '+(s.banReason||'no reason given')});q.srv=s;n()};
const sadm=(q,r,n)=>q.role==='admin'?n():r.status(403).json({error:'Server admins only'});
const withRole=(q,r,n)=>{q.role=roleOf(q.user,q.srv);n()};
app.get('/api/servers',need,(q,r)=>{const u=q.user,all=Object.values(db.servers);
 r.json({servers:all.filter(s=>roleOf(u,s)&&!(isAdmin(u)&&!s.members[u.id])).map(s=>sv(s,u)),pending:all.filter(s=>s.requests.some(x=>x.uid===u.id)).map(s=>({id:s.id,name:s.name})),guilds:u.guilds.filter(g=>!db.servers[g.id])})});
app.post('/api/servers',need,(q,r)=>{const g=q.user.guilds.find(g=>g.id===q.body.guildId);if(!g)return r.status(403).json({error:'You need Manage Server in that guild'});
 if(db.servers[g.id])return r.status(409).json({error:'Already added'});
 db.servers[g.id]={id:g.id,name:g.name,icon:g.icon||null,shifts:{},dir:{...DIR0},ownerId:q.user.id,keyEnc:q.body.erlcKey?enc(String(q.body.erlcKey).trim()):'',code:genCode(),createdAt:Date.now(),members:{[q.user.id]:{role:'admin',at:Date.now()}},requests:[],cases:[],settings:{requireReason:true}};save();r.json(sv(db.servers[g.id],q.user))});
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
 if(b.theme!==undefined){if(!active(s))return r.status(403).json({error:'Custom themes need Premium'});const t=b.theme;s.theme=t?{color:/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#6cb6ec',image:/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{1,200000}$/.test(t.image)?t.image:'',dim:Math.min(Math.max(+t.dim||0,0),90)}:null}
 if(b.settings)for(const k of Object.keys(s.settings))if(k in b.settings)s.settings[k]=typeof s.settings[k]==='boolean'?!!b.settings[k]:String(b.settings[k]).slice(0,100);
 if(b.resetCode)s.code=genCode();
 if(b.dir){const d=b.dir,o=s.dir;if('listed'in d)o.listed=!!d.listed;if(typeof d.desc==='string')o.desc=d.desc.trim().slice(0,240);
  if(Array.isArray(d.tags))o.tags=d.tags.filter(t=>TAGS.includes(t)).slice(0,4);
  if(typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color))o.color=d.color;
  if(typeof d.invite==='string'){const v=d.invite.trim();if(v&&!/^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(v))return r.status(400).json({error:'Use a discord.gg invite link'});o.invite=v}}
 if(typeof b.code==='string'&&b.code.trim()){if(!active(s))return r.status(403).json({error:'Custom join codes need premium'});const c=b.code.trim();
  if(!/^[A-Za-z0-9-]{3,20}$/.test(c))return r.status(400).json({error:'Use 3-20 letters, numbers, or dashes'});
  if(Object.values(db.servers).some(x=>x.id!==s.id&&x.code.toLowerCase()===c.toLowerCase()))return r.status(409).json({error:'That code is taken'});s.code=c}
 save();r.json({ok:true})});
app.post('/api/servers/:id/requests/:uid/:act',need,mine,withRole,sadm,(q,r)=>{const s=q.srv,i=s.requests.findIndex(x=>x.uid===q.params.uid);if(i<0)return r.status(404).json({error:'Request not found'});
 s.requests.splice(i,1);if(q.params.act==='approve'){s.members[q.params.uid]={role:q.body.role==='admin'?'admin':'mod',at:Date.now()};notify(q.params.uid,'Request approved',`You can now moderate ${s.name}.`)}else notify(q.params.uid,'Request denied',`${s.name} declined your request.`);save();r.json({ok:true})});
app.post('/api/servers/:id/members/:uid',need,mine,withRole,sadm,(q,r)=>{const s=q.srv,m=s.members[q.params.uid];if(!m||q.params.uid===s.ownerId)return r.status(400).json({error:'Cannot change this member'});m.role=q.body.role==='admin'?'admin':'mod';save();r.json({ok:true})});
app.delete('/api/servers/:id/members/:uid',need,mine,withRole,sadm,(q,r)=>{const s=q.srv;if(!s.members[q.params.uid]||q.params.uid===s.ownerId)return r.status(400).json({error:'Cannot remove this member'});delete s.members[q.params.uid];save();r.json({ok:true})});
// ---- ER:LC (server key stays on the server)
// ER:LC's API moved from api.policeroleplay.community to api.erlc.gg (same v1 paths, same server-key header)
const EL=(E.ERLC_API_BASE||'https://api.erlc.gg/v1/server').replace(/\/$/,'');
const GKEY=E.ERLC_GLOBAL_KEY?{Authorization:E.ERLC_GLOBAL_KEY}:{};
const erlc=async(s,p,o={})=>{const key=dec(s.keyEnc);if(!key)throw{code:400,msg:'No ER:LC server key set. A server admin can add one in Admin settings.'};
 const x=await fetch(EL+p,{...o,headers:{...GKEY,'server-key':key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000)});const j=await x.json().catch(()=>({}));
 if(!x.ok)throw{code:x.status,msg:j.message||'ER:LC API error '+x.status};return j};
const isMass=c=>{const p=String(c).toLowerCase().trim().split(/\s+/);return[':kick',':ban'].includes(p[0])&&(p[1]||'').split(',').some(t=>t==='all'||t==='others')};
const PATHS={info:'',players:'/players',queue:'/queue',staff:'/staff',joinlogs:'/joinlogs',killlogs:'/killlogs',commandlogs:'/commandlogs',modcalls:'/modcalls',bans:'/bans',vehicles:'/vehicles'};
const fail=(r,e)=>r.status(e.code||500).json({error:e.msg||'Request failed'});
app.get('/api/servers/:id/joinlogs',need,mine,async(q,r)=>{const s=q.srv;s.joinHist=s.joinHist||[];
 try{const d=await erlc(s,'/joinlogs');if(Array.isArray(d)){const seen=new Set(s.joinHist.map(x=>x.t+'|'+x.p+'|'+x.j));for(const x of d){const e={t:x.Timestamp,p:String(x.Player||'').slice(0,60),j:!!x.Join},k=e.t+'|'+e.p+'|'+e.j;if(!seen.has(k)){seen.add(k);s.joinHist.push(e)}}s.joinHist.sort((a,b)=>a.t-b.t);while(s.joinHist.length>1000)s.joinHist.shift();save()}}catch(e){if(!s.joinHist.length)return fail(r,e)}
 r.json(s.joinHist.slice().reverse().map(x=>({Timestamp:x.t,Player:x.p,Join:x.j})))});
app.get('/api/servers/:id/erlc/:what',need,mine,async(q,r)=>{const p=PATHS[q.params.what];if(p===undefined)return r.status(404).json({error:'Unknown'});try{r.json(await erlc(q.srv,p))}catch(e){fail(r,e)}});
app.post('/api/servers/:id/erlc-command',need,mine,async(q,r)=>{const c=String(q.body.command||'').slice(0,200);if(!c.startsWith(':'))return r.status(400).json({error:'Commands start with :'});
 if(isMass(c)&&q.user.id!==q.srv.ownerId)return r.status(403).json({error:'Only the server owner can kick or ban all/others'});
 try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:c})});q.srv.cases.push({id:crypto.randomUUID(),type:'command',target:'',reason:c,by:q.user.username,byId:q.user.id,at:Date.now()});save();r.json({ok:true})}catch(e){fail(r,e)}});
app.post('/api/bot/erlc',async(q,r)=>{if(!E.BOT_API_KEY||q.get('x-bot-key')!==E.BOT_API_KEY)return r.status(401).json({error:'Bad bot key'});
 const s=db.servers[q.body.guild],c=String(q.body.command||'').slice(0,200);if(!s||s.banned)return r.json({error:'This server is not set up on Tidal.'});
 try{if(c){await erlc(s,'/command',{method:'POST',body:JSON.stringify({command:c})});return r.json({ok:true})}
  if(q.body.logs)return r.json({Logs:await erlc(s,'/commandlogs')});
  r.json({Players:await erlc(s,'/players'),Queue:await erlc(s,'/queue')})}catch(e){r.json({error:e.msg||'ER:LC request failed'})}});
// authorization link so the owner can let our public app run commands
app.get('/api/servers/:id/authorize',need,mine,withRole,sadm,(q,r)=>{const sid=dec(q.srv.keyEnc).split('-')[1];
 if(!E.ERLC_APP_ID||!sid)return r.status(400).json({error:'Add the ER:LC server key and set ERLC_APP_ID first'});
 r.redirect(`https://api.erlc.gg/server-owners/server/${encodeURIComponent(sid)}/authorize/${encodeURIComponent(E.ERLC_APP_ID)}`)});
app.get('/api/servers/:id/cases',need,mine,async(q,r)=>{const L=q.srv.cases.filter(c=>c.type!=='command').slice(-200).reverse(),av=await avatars(L.slice(0,60).map(c=>c.targetId));
 r.json(L.map(c=>({...c,targetAv:av[c.targetId]||null})))});
app.get('/api/roblox/:name',need,async(q,r)=>{const u=await rbUser(String(q.params.name).slice(0,20));if(!u)return r.status(404).json({error:'Roblox user not found'});const a=await avatars([u.id]);r.json({...u,avatar:a[u.id]})});
// shifts
const shiftOut=s=>{const now=Date.now();return Object.entries(s.shifts).map(([id,x])=>({id,username:(db.users[id]||{}).username||id,on:!!x.start,start:x.start||null,total:(x.total||0)+(x.acc||0)+(x.start?now-x.start:0),count:(x.log||[]).length+(x.start?1:0)})).sort((a,b)=>b.total-a.total)};
app.get('/api/servers/:id/shifts',need,mine,(q,r)=>r.json({me:q.srv.shifts[q.user.id]||{start:null,total:0},board:shiftOut(q.srv)}));
const doShift=(s,uid,action)=>{const x=s.shifts[uid]=s.shifts[uid]||{start:null,total:0,log:[]},now=Date.now(),run=(x.acc||0)+(x.start?now-x.start:0);
 if(action==='start'){if(x.start)return'You are already on shift.';x.start=now;x.paused=false;return run?'Shift resumed.':'Shift started.'}
 if(action==='pause'){if(!x.start)return'You are not on an active shift.';x.acc=run;x.start=null;x.paused=true;return'Shift paused.'}
 if(!x.start&&!x.paused)return'You are not on shift.';x.total=(x.total||0)+run;x.log=(x.log||[]).concat({start:now-run,end:now}).slice(-500);x.start=null;x.acc=0;x.paused=false;return'Shift ended.'};
app.post('/api/servers/:id/shift',need,mine,(q,r)=>{const s=q.srv;doShift(s,q.user.id,q.body.action==='start'?'start':'stop');save();r.json({me:s.shifts[q.user.id],board:shiftOut(s)})});
// ---- Discord bot
app.post('/api/bot/shift',(q,r)=>{if(!E.BOT_API_KEY||q.get('x-bot-key')!==E.BOT_API_KEY)return r.status(401).json({error:'Bad bot key'});
 const{guild,user,action}=q.body,s=db.servers[guild];if(!s||s.banned)return r.json({error:'This server is not set up on Tidal.'});
 if(action==='board')return r.json({board:shiftOut(s)});
 if(!['start','pause','stop'].includes(action)||!/^\d{15,21}$/.test(user))return r.status(400).json({error:'Bad request'});
 const message=doShift(s,user,action);save();r.json({message})});
app.post('/api/servers/:id/cases',need,mine,async(q,r)=>{const{type,target,reason}=q.body;
 if(!['warn','kick','ban','bolo','note'].includes(type)||!String(target||'').trim())return r.status(400).json({error:'Type and Roblox username required'});
 if(q.srv.settings.requireReason&&!String(reason||'').trim())return r.status(400).json({error:'A reason is required'});
 if(/[\s,]/.test(String(target).trim())||/^(all|others)$/i.test(String(target).trim()))return r.status(400).json({error:'Enter one Roblox username'});
 const rb=await rbUser(String(target).trim());
 const c={id:crypto.randomUUID(),type,target:(rb?rb.name:String(target).trim()).slice(0,40),targetId:rb?rb.id:null,reason:String(reason||'').slice(0,300),by:q.user.username,byId:q.user.id,staffRbx:q.user.roblox?q.user.roblox.id:null,at:Date.now()};
 if(type==='kick'||type==='ban'){try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:`:${type} ${c.target}`})})}catch(e){return fail(r,e)}}
 q.srv.cases.push(c);save();r.json(c)});
app.post('/api/servers/:id/premium/checkout',need,mine,(q,r)=>r.status(501).json({error:'Payments are not connected yet. Ask a Tidal admin to gift premium.'}));
// ---- wrapped
const PERSONA={ban:['The Hammer','When you act, it sticks.'],kick:['The Bouncer','Quick door, no drama.'],warn:['The Diplomat','A word first, always.'],note:['The Archivist','Nothing slips past your notes.']};
const yearRange=y=>[new Date(y,0,1).getTime(),new Date(y+1,0,1).getTime()];
const tally=(arr,f)=>{const m={};arr.forEach(x=>{const k=f(x);if(k!=null&&k!=='')m[k]=(m[k]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const summarize=(cases,shiftLogs,y)=>{const[a,b]=yearRange(y),inY=c=>c.at>=a&&c.at<b,cs=cases.filter(c=>inY(c)&&c.type!=='command'),cmds=cases.filter(c=>inY(c)&&c.type==='command').length;
 const types={warn:0,kick:0,ban:0,bolo:0,note:0};cs.forEach(c=>types[c.type]=(types[c.type]||0)+1);
 const months=Array(12).fill(0);cs.forEach(c=>months[new Date(c.at).getMonth()]++);
 const days=Array(7).fill(0);cs.forEach(c=>days[new Date(c.at).getDay()]++);
 const hours=Array(24).fill(0);cs.forEach(c=>hours[new Date(c.at).getHours()]++);
 let shiftMs=0,longest=0,shiftCount=0;shiftLogs.forEach(l=>{const s=Math.max(l.start,a),e=Math.min(l.end,b);if(e>s){shiftMs+=e-s;longest=Math.max(longest,e-s);shiftCount++}});
 const top=Object.entries(types).sort((x,z)=>z[1]-x[1])[0],tg=tally(cs,c=>c.target)[0];
 return{year:y,total:cs.length,commands:cmds,types,months,busiestMonth:cs.length?months.indexOf(Math.max(...months)):null,busiestDay:cs.length?days.indexOf(Math.max(...days)):null,busiestHour:cs.length?hours.indexOf(Math.max(...hours)):null,
  players:new Set(cs.map(c=>c.target.toLowerCase())).size,topTarget:tg?{name:censor(tg[0]),n:tg[1]}:null,topStaff:tally(cs,c=>c.by).slice(0,5).map(([name,n])=>({name,n})),
  shiftMs,longestShift:longest,shiftCount,persona:cs.length&&top[1]?PERSONA[top[0]]:['The Quiet Watch','Calm year. That counts too.'],first:cs.length?Math.min(...cs.map(c=>c.at)):null}};
const canWrap=(q,r,n)=>{const w=wrapState(q.user);if(!w.active&&!w.preview)return r.status(403).json({error:db.wrapped.on?'Wrapped opens on December 1st.':'Wrapped is switched off right now.'});q.wy=w.year;n()};
app.get('/api/wrapped',need,canWrap,(q,r)=>{const u=q.user,S=Object.values(db.servers).filter(s=>s.members[u.id]&&!s.banned);
 const mineC=s=>s.cases.filter(c=>c.byId?c.byId===u.id:c.by===u.username);
 const o=summarize(S.flatMap(mineC),S.flatMap(s=>(s.shifts[u.id]||{}).log||[]),q.wy);
 o.servers=S.length;o.topServer=(S.map(s=>[s.name,mineC(s).length]).sort((a,b)=>b[1]-a[1])[0]||[null])[0];o.name=u.username;o.kind='you';r.json(o)});
app.get('/api/servers/:id/wrapped',need,mine,canWrap,(q,r)=>{const s=q.srv,o=summarize(s.cases,Object.values(s.shifts).flatMap(x=>x.log||[]),q.wy);
 o.name=s.name;o.kind='server';o.staff=Object.keys(s.members).length;r.json(o)});
// ---- admin
app.post('/api/admin/wrapped',need,adm,(q,r)=>{db.wrapped.on=!!q.body.on;save();r.json(wrapState(q.user))});
app.get('/api/admin/support',need,adm,(q,r)=>r.json([...db.tickets].sort((a,b)=>(a.status==='open'?0:1)-(b.status==='open'?0:1)||(b.updated||b.at)-(a.updated||a.at)).slice(0,150).map(tk)));
const tget=(q,r)=>{const t=db.tickets.find(t=>t.id===q.params.id);if(!t)r.status(404).json({error:'Chat not found'});return t};
app.post('/api/admin/support/:id/read',need,adm,(q,r)=>{const t=tget(q,r);if(!t)return;t.unreadStaff=false;save();r.json(tk(t))});
app.post('/api/admin/support/:id',need,adm,(q,r)=>{const t=tget(q,r);if(!t)return;const text=String(q.body.text||'').trim().slice(0,1000);if(!text)return r.status(400).json({error:'Write a reply first'});
 t.msgs.push({from:'staff',by:q.user.username,text,at:Date.now()});t.updated=Date.now();t.unreadStaff=false;t.status='open';
 if(!t.unreadUser)notify(t.uid,'Tidal staff replied',text.slice(0,140));t.unreadUser=true;save();r.json(tk(t))});
app.post('/api/admin/support/:id/close',need,adm,(q,r)=>{const t=tget(q,r);if(!t)return;t.status='closed';t.unreadStaff=false;t.msgs.push({from:'system',text:`Closed by ${q.user.username}`,at:Date.now()});notify(t.uid,'Support chat closed','Message us again any time from the chat button.');save();r.json(tk(t))});
app.get('/api/admin/overview',need,adm,(q,r)=>{const S=Object.values(db.servers);r.json({users:Object.keys(db.users).length,servers:S.length,premium:S.filter(active).length,banned:S.filter(s=>s.banned).length,list:S.map(s=>sv(s,q.user)),global:db.global,maint:db.maint,incidents:db.incidents.slice(-20).reverse(),wrapped:wrapState(q.user)})});
const sget=(q,r)=>{const s=db.servers[q.params.id];if(!s)r.status(404).json({error:'Not found'});return s};
app.post('/api/admin/servers/:id/ban',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;s.banned=true;s.banReason=String(q.body.reason||'No reason given').slice(0,200);save();notify(s.ownerId,'Your server was banned from Tidal',`${s.name} was banned. Reason: ${s.banReason}`);r.json(sv(s,q.user))});
app.post('/api/admin/servers/:id/unban',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;s.banned=false;s.banReason='';save();notify(s.ownerId,'Your server was unbanned',`${s.name} can use Tidal again.`);r.json(sv(s,q.user))});
app.post('/api/admin/servers/:id/gift',need,adm,(q,r)=>{const s=sget(q,r);if(!s)return;const d=Math.min(Math.max(+q.body.days||30,1),36500);s.premiumUntil=Math.max(Date.now(),s.premiumUntil||0)+d*864e5;save();notify(s.ownerId,'You were gifted Tidal Premium',`${s.name} now has premium for ${d} more days.`);r.json(sv(s,q.user))});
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
 const el=await ping(EL,{headers:{...GKEY,'server-key':E.ERLC_DEFAULT_KEY||'x'}});
 const S=Object.values(db.servers).filter(s=>!s.banned),L=S.filter(s=>s.live);
 cur=[{name:'Website',ok:true},{name:'API',ok:true},{name:'ER:LC API',ok:el.ok,ms:el.ms},{name:'Servers',ok:L.length?L.filter(s=>s.live.ok).length/L.length>=.5:true,note:`${S.length} connected`}];
 cur.forEach(c=>rec(c.name,c.ok));curAt=Date.now();save()};
const view=()=>{const now=hr(Date.now());return{extras:db.extras||[{name:'Tidal Extra',state:'soon'},{name:'CAD & Departments',state:'soon'}],checkedAt:curAt,maintenance:db.maint.on?{message:db.maint.message,until:db.maint.until}:null,servers:Object.values(db.servers).filter(s=>!s.banned).length,
 components:cur.map(c=>{const h=db.hist[c.name]||{};const up=d=>{let u=0,n=0;for(let i=0;i<d*24;i++){const b=h[now-i];if(b){u+=b.u;n+=b.n}}return n?+(u/n*100).toFixed(2):null};const bars=[];for(let i=23;i>=0;i--){const b=h[now-i];bars.push(b?b.u/b.n:null)}const o=(db.statusOv||{})[c.name];return{...c,ok:o?(o==='ok'?true:o==='unknown'?null:false):c.ok,manual:o||null,up7:up(7),up30:up(30),up90:up(90),bars}}),
 incidents:db.incidents.filter(i=>(i.end||Date.now())>Date.now()-14*864e5).slice(-50)}};
app.get('/api/status',async(q,r)=>{if(!cur||Date.now()-curAt>6e4)await check();r.json(view())});
const refreshLive=async()=>{for(const s of Object.values(db.servers)){if(s.banned||!s.keyEnc)continue;try{const i=await erlc(s,'');s.live={ok:true,players:i.CurrentPlayers,max:i.MaxPlayers,joinKey:i.JoinKey||null,at:Date.now()}}catch(e){if(e.code===429)break;s.live={...(s.live||{}),ok:false,at:Date.now()}}await new Promise(x=>setTimeout(x,400))}save()};
app.use(express.static(path.join(__dirname,'public')));
app.get('*',(q,r)=>r.sendFile(path.join(__dirname,'public/index.html')));
app.listen(PORT,()=>{console.log('Tidal running on',PORT);setTimeout(()=>{check();refreshLive()},3000);setInterval(check,18e4);setInterval(refreshLive,9e4)});
