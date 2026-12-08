require('dotenv').config();
const express=require('express'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const E=process.env,PORT=E.PORT||3000,BASE=(E.BASE_URL||'').replace(/\/$/,''),SECRET=E.SESSION_SECRET||'change-me';
const CID=E.DISCORD_CLIENT_ID||'1531163613082161213';
const ADMINS=new Set(['1234613537016643718','1383169013978239111',...(E.ADMIN_IDS||'').split(',').filter(Boolean)]);
const OPEN=E.OPEN_ADMIN_SIGNUPS==='true'; // true = every signup is admin (unsafe)
const DBF=path.join(E.DATA_DIR||__dirname,'db.json');
let db={users:{},servers:{},alerts:[],global:null};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(DBF)))}catch{}
const save=()=>fs.writeFileSync(DBF,JSON.stringify(db));
const sign=v=>v+'.'+crypto.createHmac('sha256',SECRET).update(v).digest('hex');
const unsign=s=>{if(!s)return;const i=s.lastIndexOf('.'),v=s.slice(0,i);return sign(v)===s?v:undefined};
const cookies=q=>Object.fromEntries((q.headers.cookie||'').split(';').filter(Boolean).map(c=>{const i=c.indexOf('=');return[c.slice(0,i).trim(),decodeURIComponent(c.slice(i+1))]}));
const isAdmin=u=>u&&(ADMINS.has(u.id)||OPEN);
const active=s=>s.premiumUntil&&s.premiumUntil>Date.now();
const app=express();app.set('trust proxy',1);app.use(express.json());
app.use((q,r,n)=>{const o=q.headers.origin;if(o&&/^https:\/\/([a-z]+\.)?tidalz\.xyz$/.test(o)){r.set({'Access-Control-Allow-Origin':o,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE'})}if(q.method==='OPTIONS')return r.sendStatus(204);n()});
app.use((q,r,n)=>{const v=unsign(cookies(q).tid);if(v){const[id,exp]=v.split(':');if(+exp>Date.now())q.user=db.users[id]}n()});
const need=(q,r,n)=>q.user?n():r.status(401).json({error:'Sign in required'});
const adm=(q,r,n)=>isAdmin(q.user)?n():r.status(403).json({error:'Admins only'});
const cookieOpts='Path=/; HttpOnly; SameSite=Lax; Max-Age=604800'+(BASE.startsWith('https')?'; Secure':'');
// ---- Discord OAuth
const redirect=()=>BASE+'/auth/callback';
app.get('/auth/login',(q,r)=>{const st=crypto.randomBytes(12).toString('hex');
 r.append('Set-Cookie',`tst=${sign(st)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`+(BASE.startsWith('https')?'; Secure':''));
 r.append('Set-Cookie',`tnext=${encodeURIComponent(q.query.next||'/')}; Path=/; Max-Age=600`);
 r.redirect('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:CID,response_type:'code',redirect_uri:redirect(),scope:'identify guilds',state:st,prompt:'none'}))});
app.get('/auth/callback',async(q,r)=>{try{
 const c=cookies(q);if(unsign(c.tst)!==q.query.state)return r.status(400).send('Bad state');
 const t=await(await fetch('https://discord.com/api/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID,client_secret:E.DISCORD_CLIENT_SECRET||'',grant_type:'authorization_code',code:q.query.code,redirect_uri:redirect()})})).json();
 if(!t.access_token)return r.status(400).send('Discord login failed');
 const H={Authorization:'Bearer '+t.access_token};
 const me=await(await fetch('https://discord.com/api/users/@me',{headers:H})).json();
 const gs=await(await fetch('https://discord.com/api/users/@me/guilds',{headers:H})).json();
 const manage=(Array.isArray(gs)?gs:[]).filter(g=>g.owner||(BigInt(g.permissions)&0x20n)).map(g=>({id:g.id,name:g.name,icon:g.icon}));
 const old=db.users[me.id]||{};db.users[me.id]={id:me.id,username:me.global_name||me.username,avatar:me.avatar,guilds:manage,joined:old.joined||Date.now()};save();
 r.append('Set-Cookie',`tid=${encodeURIComponent(sign(me.id+':'+(Date.now()+6048e5)))}; ${cookieOpts}`);
 r.redirect(decodeURIComponent(c.tnext||'/'))}catch(e){r.status(500).send('Login error')}});
app.get('/auth/logout',(q,r)=>{r.append('Set-Cookie','tid=; Path=/; Max-Age=0');r.redirect('/')});
// ---- Bot DM helper
const dm=async(uid,text)=>{if(!E.DISCORD_BOT_TOKEN)return;try{const H={Authorization:'Bot '+E.DISCORD_BOT_TOKEN,'Content-Type':'application/json'};
 const ch=await(await fetch('https://discord.com/api/v10/users/@me/channels',{method:'POST',headers:H,body:JSON.stringify({recipient_id:uid})})).json();
 await fetch(`https://discord.com/api/v10/channels/${ch.id}/messages`,{method:'POST',headers:H,body:JSON.stringify({content:text})})}catch{}};
const alertOwner=(s,title,body)=>{db.alerts.push({id:crypto.randomUUID(),to:s.ownerId,title,body,at:Date.now()});save();dm(s.ownerId,`**${title}**\n${body}`)};
// ---- Account
const pub=u=>u&&{id:u.id,username:u.username,avatar:u.avatar,admin:isAdmin(u),guilds:u.guilds};
app.get('/api/me',(q,r)=>r.json({user:pub(q.user)||null,clientId:CID,invite:E.DISCORD_INVITE||'#'}));
app.get('/api/alerts',(q,r)=>r.json({global:db.global,mine:q.user?db.alerts.filter(a=>a.to===q.user.id).slice(-10):[]}));
// ---- Servers
const sv=s=>({id:s.id,name:s.name,ownerId:s.ownerId,premium:!!active(s),premiumUntil:s.premiumUntil||0,banned:!!s.banned,banReason:s.banReason||'',settings:s.settings,hasKey:!!(s.erlcKey||E.ERLC_DEFAULT_KEY),createdAt:s.createdAt});
const mine=(q,r,n)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Server not found'});
 if(!(s.ownerId===q.user.id||q.user.guilds.some(g=>g.id===s.id)||isAdmin(q.user)))return r.status(403).json({error:'No access'});
 if(s.banned)return r.status(403).json({error:'This server is banned from Tidal: '+(s.banReason||'no reason given')});q.srv=s;n()};
app.get('/api/servers',need,(q,r)=>r.json(q.user.guilds.map(g=>({guild:g,server:db.servers[g.id]?sv(db.servers[g.id]):null}))));
app.post('/api/servers',need,(q,r)=>{const g=q.user.guilds.find(g=>g.id===q.body.guildId);if(!g)return r.status(403).json({error:'You need Manage Server in that guild'});
 if(db.servers[g.id])return r.status(409).json({error:'Already added'});
 db.servers[g.id]={id:g.id,name:g.name,ownerId:q.user.id,erlcKey:String(q.body.erlcKey||'').trim(),createdAt:Date.now(),cases:[],settings:{logChannel:'',modRole:'',prefix:'!',requireReason:true,dmOnAction:true}};save();r.json(sv(db.servers[g.id]))});
app.get('/api/servers/:id',need,mine,(q,r)=>r.json(sv(q.srv)));
app.patch('/api/servers/:id',need,mine,(q,r)=>{const b=q.body,s=q.srv;if(typeof b.name==='string')s.name=b.name.slice(0,60);
 if(typeof b.erlcKey==='string'&&b.erlcKey.trim())s.erlcKey=b.erlcKey.trim();
 if(b.settings)for(const k of Object.keys(s.settings))if(k in b.settings)s.settings[k]=typeof s.settings[k]==='boolean'?!!b.settings[k]:String(b.settings[k]).slice(0,100);
 save();r.json(sv(s))});
// ---- ER:LC proxy (key never leaves the server)
const EL='https://api.policeroleplay.community/v1/server';
const erlc=async(s,p,o={})=>{const key=s.erlcKey||E.ERLC_DEFAULT_KEY;if(!key)throw{code:400,msg:'No ER:LC server key set'};
 const x=await fetch(EL+p,{...o,headers:{'server-key':key,'Content-Type':'application/json'}});const j=await x.json().catch(()=>({}));
 if(!x.ok)throw{code:x.status,msg:j.message||'ER:LC API error '+x.status};return j};
const PATHS={info:'',players:'/players',queue:'/queue',staff:'/staff',joinlogs:'/joinlogs',killlogs:'/killlogs',commandlogs:'/commandlogs',modcalls:'/modcalls',bans:'/bans',vehicles:'/vehicles'};
const fail=(r,e)=>r.status(e.code||500).json({error:e.msg||'Request failed'});
app.get('/api/servers/:id/erlc/:what',need,mine,async(q,r)=>{const p=PATHS[q.params.what];if(p===undefined)return r.status(404).json({error:'Unknown'});try{r.json(await erlc(q.srv,p))}catch(e){fail(r,e)}});
app.post('/api/servers/:id/erlc-command',need,mine,async(q,r)=>{const c=String(q.body.command||'').slice(0,200);if(!c.startsWith(':'))return r.status(400).json({error:'Commands start with :'});
 try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:c})});q.srv.cases.push({id:crypto.randomUUID(),type:'command',target:'',reason:c,by:q.user.username,at:Date.now()});save();r.json({ok:true})}catch(e){fail(r,e)}});
// ---- Cases
app.get('/api/servers/:id/cases',need,mine,(q,r)=>r.json(q.srv.cases.slice(-200).reverse()));
app.post('/api/servers/:id/cases',need,mine,async(q,r)=>{const{type,target,reason}=q.body;
 if(!['warn','kick','ban','note'].includes(type)||!target)return r.status(400).json({error:'Type and target required'});
 if(q.srv.settings.requireReason&&!reason)return r.status(400).json({error:'A reason is required'});
 const c={id:crypto.randomUUID(),type,target:String(target).slice(0,40),reason:String(reason||'').slice(0,300),by:q.user.username,at:Date.now()};
 if(type==='kick'||type==='ban'){try{await erlc(q.srv,'/command',{method:'POST',body:JSON.stringify({command:`:${type} ${c.target}`})})}catch(e){return fail(r,e)}}
 q.srv.cases.push(c);save();r.json(c)});
// ---- Premium ($3.99/mo) — payment provider hookup comes later
app.post('/api/servers/:id/premium/checkout',need,mine,(q,r)=>r.status(501).json({error:'Payments are not connected yet. Ask a Tidal admin to gift premium.'}));
// ---- Admin
app.get('/api/admin/overview',need,adm,(q,r)=>{const S=Object.values(db.servers);r.json({users:Object.keys(db.users).length,servers:S.length,premium:S.filter(active).length,banned:S.filter(s=>s.banned).length,list:S.map(sv),global:db.global})});
app.post('/api/admin/servers/:id/ban',need,adm,(q,r)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Not found'});
 s.banned=true;s.banReason=String(q.body.reason||'No reason given').slice(0,200);save();alertOwner(s,'Your server was banned from Tidal',`${s.name} was banned. Reason: ${s.banReason}`);r.json(sv(s))});
app.post('/api/admin/servers/:id/unban',need,adm,(q,r)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Not found'});s.banned=false;s.banReason='';save();alertOwner(s,'Your server was unbanned',`${s.name} can use Tidal again.`);r.json(sv(s))});
app.post('/api/admin/servers/:id/gift',need,adm,(q,r)=>{const s=db.servers[q.params.id];if(!s)return r.status(404).json({error:'Not found'});const d=Math.min(Math.max(+q.body.days||30,1),36500);
 s.premiumUntil=Math.max(Date.now(),s.premiumUntil||0)+d*864e5;save();alertOwner(s,'You were gifted Tidal Premium',`${s.name} now has premium for ${d} more days.`);r.json(sv(s))});
app.post('/api/admin/global-alert',need,adm,(q,r)=>{const m=String(q.body.message||'').trim().slice(0,300);db.global=m?{message:m,by:q.user.username,at:Date.now()}:null;save();r.json({global:db.global})});
// ---- Status
const ping=async(u,o)=>{const t=Date.now();try{const x=await fetch(u,{...o,signal:AbortSignal.timeout(5000)});return{ok:x.status<500,ms:Date.now()-t}}catch{return{ok:false,ms:null}}};
app.get('/api/status',async(q,r)=>{const key=E.ERLC_DEFAULT_KEY;
 const [bot,el]=await Promise.all([E.DISCORD_BOT_TOKEN?ping('https://discord.com/api/v10/users/@me',{headers:{Authorization:'Bot '+E.DISCORD_BOT_TOKEN}}):Promise.resolve({ok:null}),ping(EL,{headers:{'server-key':key||'x'}})]);
 const S=Object.values(db.servers);r.json({checkedAt:Date.now(),components:[{name:'Website',ok:true},{name:'API',ok:true},{name:'Discord bot',...bot},{name:'ER:LC API',...el},{name:'Servers',ok:true,note:`${S.filter(s=>!s.banned).length} active`}]})});
app.use(express.static(path.join(__dirname,'public')));
app.get('*',(q,r)=>r.sendFile(path.join(__dirname,'public/index.html')));
app.listen(PORT,()=>console.log('Tidal running on',PORT));
