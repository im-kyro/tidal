// Applications, Tidal roles, and the "bot must be in your server" setup step.
const crypto=require('crypto');
module.exports=(app,{db,save,need,roleOf,active,E,CID})=>{
const TOKEN=E.DISCORD_BOT_TOKEN,PERMS=[['warn','Warn players'],['kick','Kick players'],['ban','Ban players'],['bolo','Ban BOLOs'],['commands','Run ER:LC commands'],['shifts','Use shifts'],['review_apps','Review applications'],['edit_apps','Create and edit applications']],PK=PERMS.map(x=>x[0]),DEF=['warn','kick','ban','bolo','commands','shifts'],TYPES=['short','long','yesno','date','photo'];
const dc=async(path,method='GET',body)=>{if(!TOKEN)return null;try{const x=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+TOKEN,'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(8000)});return x.ok?(x.status===204?{}:await x.json()):null}catch{return null}};
const cache={},cached=async(p)=>{const c=cache[p];if(c&&Date.now()-c.t<30000)return c.v;const v=await dc(p);cache[p]={v,t:Date.now()};return v};
const botIn=async id=>!TOKEN||!!await cached('/guilds/'+id);
const member=(g,u)=>cached(`/guilds/${g}/members/${u}`);
const dm=async(uid,content)=>{const c=await dc('/users/@me/channels','POST',{recipient_id:uid});return!!(c&&await dc(`/channels/${c.id}/messages`,'POST',{content,allowed_mentions:{parse:[]}}))};
const err=(r,m,c=400)=>r.status(c).json({error:m});
const str=(v,n)=>String(v??'').trim().slice(0,n);
const snow=v=>/^\d{15,21}$/.test(v)?v:'';
const isAdm=(u,s)=>!!u&&roleOf(u,s)==='admin';
const can=(u,s,p)=>{const m=s.members[u.id];if(isAdm(u,s))return true;if(!m)return false;
 if(!m.perms)return DEF.includes(p);const L=m.perms.flatMap(x=>x==='moderate'?['warn','kick','ban','bolo']:x==='applications'?['edit_apps']:[x]);return L.includes(p)};

// Guard for every existing server route: sync linked Discord roles, require the bot, check permissions
app.use('/api/servers/:id',async(q,r,n)=>{const s=db.servers[q.params.id];if(!s||!q.user)return n();
 const id=q.user.id,m=s.members[id],linked=(s.roles||[]).filter(x=>x.discordRole);
 if(TOKEN&&(!m||m.role!=='admin')){const d=linked.length?await member(s.id,id):null;
  const got=d?linked.filter(x=>d.roles.includes(x.discordRole)):[];
  const extra=m&&m.tidalRole?(s.roles||[]).filter(x=>x.id===m.tidalRole):[];
  const perms=[...new Set([...got,...extra].flatMap(x=>x.perms))];
  if(got.length&&!m)s.members[id]={role:'mod',at:Date.now(),synced:true,perms};
  else if(m&&m.synced&&!got.length&&!extra.length&&(d||!linked.length))delete s.members[id];
  else if(m){if(got.length||extra.length)m.perms=perms;else delete m.perms}}
 if(q.method!=='GET'){if(!await botIn(s.id))return err(r,'Add the Tidal bot to your Discord server to finish setup',403);
  const T={warn:'warn',note:'warn',kick:'kick',ban:'ban',bolo:'bolo'},p=/^\/cases/.test(q.path)?(T[q.body&&q.body.type]||'warn'):/^\/erlc-command/.test(q.path)?'commands':/^\/shift/.test(q.path)?'shifts':null;
  if(p&&!can(q.user,s,p))return err(r,'Your role does not allow that',403)}
 n()});

const load=(q,r,n)=>{const s=db.servers[q.params.sid];if(!s||s.banned)return err(r,'Server not found',404);s.apps=s.apps||[];s.subs=s.subs||[];s.roles=s.roles||[];q.s=s;n()};
const admin=(q,r,n)=>isAdm(q.user,q.s)?n():err(r,'Server admins only',403);
const reviewer=(q,r,n)=>can(q.user,q.s,'review_apps')?n():err(r,'You cannot review applications',403);
const editor=(q,r,n)=>can(q.user,q.s,'edit_apps')?n():err(r,'You cannot edit applications',403);
const B='/api/apps/:sid';

app.get(B,load,async(q,r)=>{const s=q.s,u=q.user,rv=!!u&&can(u,s,'review_apps'),ed=!!u&&(can(u,s,'edit_apps')||rv),ad=isAdm(u,s),bot=await botIn(s.id);
 r.json({name:s.name,bot,invite:`https://discord.com/oauth2/authorize?client_id=${CID}&scope=bot%20applications.commands&permissions=268435456&guild_id=${s.id}&disable_guild_select=true`,
  editor:ed,admin:ad,review:rv,theme:active(s)&&s.theme?s.theme:null,apps:s.apps.filter(a=>ed||(!a.private&&a.open)),
  subs:rv?s.subs.slice().reverse():[],roles:ad?s.roles:[],limit:active(s)?30:10,perms:PERMS,
  discordRoles:ed?((await cached(`/guilds/${s.id}/roles`))||[]).filter(x=>x.name!=='@everyone'&&!x.managed).map(x=>({id:x.id,name:x.name})):[],
  members:ad?Object.entries(s.members).filter(([,m])=>m.role!=='admin').map(([id,m])=>({id,name:(db.users[id]||{}).username||id,tidalRole:m.tidalRole||''})):[]})});
app.get(B+'/form/:slug',load,(q,r)=>{const a=q.s.apps.find(a=>a.slug===q.params.slug);a?r.json({...a,server:q.s.name,autoRole:undefined}):err(r,'Application not found',404)});

app.post(B+'/forms',need,load,editor,async(q,r)=>{if(!await botIn(q.s.id))return err(r,'Add the bot first',403);
 const b=q.body,slug=str(b.slug,30).toLowerCase().replace(/[^a-z0-9-]/g,'');if(!slug||slug==='manage'||slug==='roles')return err(r,'Pick a different link name');
 const questions=(Array.isArray(b.questions)?b.questions:[]).slice(0,25).map(x=>({text:str(x.text,200),help:str(x.help,200),required:x.required!==false,type:TYPES.includes(x.type)?x.type:'short'})).filter(x=>x.text);
 if(!questions.length)return err(r,'Add at least one question');
 if(questions.filter(x=>x.type==='photo').length>3)return err(r,'Up to 3 photo questions');
 const old=q.s.apps.find(a=>a.slug===slug);if(!old&&q.s.apps.length>=30)return err(r,'Application limit reached');
 // auto role hands out Discord permissions, so only server admins may set it
 const a={slug,title:str(b.title,80)||slug,category:str(b.category,40)||'General',banner:/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{1,200000}$/.test(b.banner)?b.banner:'',private:!!b.private,open:b.open!==false,inServer:!!b.inServer,description:str(b.description,1000),multiple:!!b.multiple,needRoblox:!!b.needRoblox,cooldown:Math.min(Math.max(parseInt(b.cooldown)||0,0),365),maxLogs:b.maxLogs===''||b.maxLogs==null?'':Math.max(parseInt(b.maxLogs)||0,0),needRole:snow(b.needRole),autoRole:isAdm(q.user,q.s)?snow(b.autoRole):(old?old.autoRole:''),questions};
 old?Object.assign(old,a):q.s.apps.push(a);save();r.json(a)});
app.delete(B+'/forms/:slug',need,load,editor,(q,r)=>{q.s.apps=q.s.apps.filter(a=>a.slug!==q.params.slug);save();r.json({ok:true})});

app.post(B+'/form/:slug',need,load,async(q,r)=>{const s=q.s,u=q.user,a=s.apps.find(a=>a.slug===q.params.slug);if(!a||!a.open)return err(r,'This application is closed');
 if(a.needRoblox&&!u.roblox)return err(r,'Link your Roblox account first (account menu, top right)');
 if(typeof a.maxLogs==='number'){if(!u.roblox)return err(r,'Link your Roblox account first');if((s.cases||[]).filter(c=>c.targetId===u.roblox.id&&['warn','kick','ban'].includes(c.type)).length>a.maxLogs)return err(r,'You have too many moderation logs to apply')}
 if(a.cooldown&&s.subs.some(x=>x.uid===u.id&&x.slug===a.slug&&x.reviewed>Date.now()-a.cooldown*864e5))return err(r,`Wait ${a.cooldown} day(s) after a review before applying again`);
 if(!a.multiple&&s.subs.some(x=>x.uid===u.id&&x.slug===a.slug&&x.status==='pending'))return err(r,'You already have one waiting for review');
 if(a.inServer||a.needRole){const d=await member(s.id,u.id);if(!d)return err(r,'Join the Discord server first');if(a.needRole&&!d.roles.includes(a.needRole))return err(r,'You are missing the required Discord role')}
 const answers=[];for(const[i,x]of a.questions.entries()){const v=String((q.body.answers||[])[i]??'');
  const ok=x.type==='photo'?/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,150000}$/.test(v):x.type==='yesno'?['Yes','No'].includes(v):x.type==='date'?/^\d{4}-\d\d-\d\d$/.test(v):!!v.trim();
  if(!ok&&(v||x.required!==false))return err(r,'Check your answer to: '+x.text);answers.push({q:x.text,type:x.type,a:x.type==='photo'?v:v.slice(0,1500)})}
 if(s.subs.filter(x=>x.status==='pending').length>=100)return err(r,'The review queue is full. Try later.');
 s.subs.push({id:crypto.randomUUID(),slug:a.slug,title:a.title,uid:u.id,username:u.username,roblox:u.roblox?u.roblox.name:'',answers,status:'pending',at:Date.now()});save();r.json({ok:true})});

app.post(B+'/subs/:id',need,load,reviewer,async(q,r)=>{const s=q.s,x=s.subs.find(x=>x.id===q.params.id);if(!x||x.status!=='pending')return err(r,'Already reviewed');
 const yes=q.body.accept===true,reason=str(q.body.reason,500),a=s.apps.find(a=>a.slug===x.slug);
 x.status=yes?'accepted':'denied';x.by=q.user.username;x.reviewed=Date.now();
 x.answers.forEach(v=>{if(v.type==='photo')v.a=''});// free storage once reviewed
 const role=yes&&a&&a.autoRole?!!await dc(`/guilds/${s.id}/members/${x.uid}/roles/${a.autoRole}`,'PUT'):null;
 const sent=await dm(x.uid,`Your **${x.title}** application for **${s.name}** was ${x.status}.${reason?'\nReason: '+reason:''}`);
 while(s.subs.length>300)s.subs.shift();save();r.json({sent,role})});

app.post(B+'/roles',need,load,admin,(q,r)=>{const s=q.s,b=q.body,max=active(s)?30:10,old=s.roles.find(x=>x.id===b.id);
 if(!old&&s.roles.length>=max)return err(r,`This server can have ${max} roles`);
 const x={id:old?old.id:crypto.randomUUID(),name:str(b.name,40),discordRole:snow(b.discordRole),perms:PK.filter(p=>(b.perms||[]).includes(p))};
 if(!x.name)return err(r,'Name the role');old?Object.assign(old,x):s.roles.push(x);save();r.json(x)});
app.delete(B+'/roles/:id',need,load,admin,(q,r)=>{q.s.roles=q.s.roles.filter(x=>x.id!==q.params.id);save();r.json({ok:true})});
app.post(B+'/members/:uid',need,load,admin,(q,r)=>{const m=q.s.members[q.params.uid];if(!m)return err(r,'Not a member');m.tidalRole=str(q.body.role,40);if(!m.tidalRole)delete m.perms;save();r.json({ok:true})});
};
