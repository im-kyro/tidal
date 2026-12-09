// Mod panel (three columns, full screen) and the server dashboard with a sidebar.
const ERL=(id,w)=>api(`/api/servers/${id}/erlc/${w}`);
const nm=x=>esc(String(x||'').split(':')[0]);
const TYPES=[['warn','Warn'],['kick','Kick'],['ban','Ban'],['bolo','Ban BOLO'],['note','Note']];
async function srvList(){if(!SRV)try{SRV=(await api('/api/servers')).servers}catch{SRV=[]}return SRV}
function switcher(anc,id,t){if(anc.querySelector('.pop'))return closePops();closePops();const m=document.createElement('div');m.className='pop menu';m.style.left='0';m.style.right='auto';
 m.innerHTML=SRV.map(s=>`<a href="/?s=${s.id}${t?'&t='+(s.role==='admin'?t:'infractions'):''}">${sicon(s,'xs')}<span style="flex:1">${esc(s.name)}</span>${s.id===id?ic('check',14):''}</a>`).join('')+`<hr><a href="/?servers">${ic('grid')}All servers</a>`;anc.appendChild(m)}

// ---------- mod panel
async function panel(){const id=P.get('s');let s;try{s=await api('/api/servers/'+id)}catch(e){return page('servers',`<div class="card"><p class="err">${esc(e.message)}</p><a class="btn ghost" style="margin-top:12px" href="/?servers">Back to dashboard</a></div>`)}
 await srvList();fxApply(s.theme);let cases=[],sh={me:{start:null,total:0},board:[]},ty='warn',who=null,filter='';
 app.innerHTML=`<div class="mp"><header class="mpbar"><a href="/?servers" class="ib" aria-label="Dashboard"><img src="/logo.png" alt="" style="width:22px"></a><div class="anc"><button class="swt" id="sw">${esc(s.name)} ${ic('chevd',15)}</button></div><nav class="mpl">${[['Home','/','home'],['Dashboard','/?servers','grid'],['Discover','/?discover','compass'],['Status','/?status','activity'],...(ME.admin?[['Admin','/?admin','shield']]:[])].map(([l,h,i])=>`<a href="${h}">${ic(i,15)}<span>${l}</span></a>`).join('')}</nav>
 <button class="kbtn" id="kb">${ic('search',14)}<span>Command palette</span><kbd>Ctrl K</kbd></button><div class="right" style="margin:0"><span class="ib" title="${s.players!=null?'ER:LC connected':'ER:LC not reachable'}" style="color:${s.players!=null?'var(--ok)':'var(--mu2)'}">${ic('cloud',18)}</span><button class="ib" id="fxb" aria-label="Change background" title="Change background">${ic('sliders',18)}</button>${bellBtn()}${meBtn()}</div></header>
 <div class="mph"><div class="hi"><span class="a"><img src="${dav(ME)}" alt=""><span class="dot off" id="sd"></span></span><div><small>Welcome back</small><h3>Hello, ${esc(ME.username)}</h3></div></div>
  <div class="hmeta"><span class="stt" id="stt"></span><span class="chip">${ic('cloud',13)} ${s.players!=null?s.players+' in game':'Game offline'}</span><span class="chip" id="hs"></span></div>
  <div class="hact"><button class="btn ok lg" id="shb"></button><div class="anc"><button class="ib" id="pk" aria-label="More">${ic('vdots')}</button></div></div></div>
 <div class="mpc"><section>
  ${!s.premium&&s.role==='admin'?`<a class="plus" href="/?s=${id}&t=premium"><img src="/logo.png" alt=""><div><b>Want more out of Tidal?</b><p>Premium gets you a custom join code and a featured spot in Discover.</p></div><span class="pill ac">TIDAL PREMIUM</span></a>`:''}
  <h2 style="margin-top:26px">Toolbox<a href="/?s=${id}&t=${s.role==='admin'?'general':'infractions'}" class="ib" style="margin-left:auto" aria-label="Server dashboard">${ic('sliders',15)}</a></h2>
  <div class="tbx"><button class="tb1" id="tp">${ic('users',15)} Players</button><button class="tb2" id="ta">${ic('term',15)} Actions</button><button class="tb3" id="tl">${ic('list',15)} Server logs</button><button class="tb4" id="tv">${ic('clock',15)} Activity</button></div>
  <h2 style="margin-top:26px">On shift now</h2><div class="osl" id="os"></div>
 </section><section>
  <h2>Create New Log</h2><div class="fld"><label class="l">User<em>*</em></label><input id="u" placeholder="Enter username (Ctrl+I)" autocomplete="off" value="${esc(P.get('u')||'')}"></div>
  <div id="pf"></div>
  <div id="cf" class="hide"><div class="fld"><label class="l">Type<em>*</em></label><div class="tsel" id="ts">${TYPES.map(([k,l])=>`<button data-ty="${k}" class="t-${k}">${l}</button>`).join('')}</div></div>
  <div class="fld"><label class="l">Reason${s.settings.requireReason?'<em>*</em>':''}</label><textarea id="rs" placeholder="What happened?" maxlength="300"></textarea></div>
  <button class="btn p blk lg" id="sb"></button><p class="hint" style="text-align:center">Kicks and bans are also sent to the game. Ctrl+Enter to submit.</p><p class="err" id="ce"></p></div>
  <div class="keys" id="ky"><div><span>Focus user</span><kbd>Ctrl I</kbd></div><div><span>Search logs</span><kbd>Ctrl F</kbd></div><div><span>Command palette</span><kbd>Ctrl K</kbd></div></div>
 </section><section>
  <h2>Punishment Logs</h2><div class="lgs"><input id="ls" placeholder="Search by username (Ctrl+F)"></div><div class="logl" id="lg"><p class="mu">Loading…</p></div>
 </section></div></div>`;wire();
 {const f=$('#fxb');if(f)f.onclick=fxCycle}
 $('#sw').onclick=e=>{e.stopPropagation();switcher($('#sw').parentNode,id)};
 $('#pk').onclick=e=>{e.stopPropagation();const a=e.currentTarget.parentNode;if(a.querySelector('.pop'))return closePops();closePops();const m=document.createElement('div');m.className='pop menu';
  m.innerHTML=`<a href="/?s=${id}&t=${s.role==='admin'?'general':'infractions'}">${ic('sliders')}Server dashboard</a><a href="/?s=${id}&t=activity">${ic('clock')}Shift leaderboard</a><button id="pk1">${ic('link')}${ME.roblox?'Change':'Link'} Roblox account</button><button id="pk2">${ic('msg')}Contact Tidal staff</button><hr><a href="/?servers">${ic('grid')}All servers</a>`;
  a.appendChild(m);m.querySelector('#pk1').onclick=linkRoblox;m.querySelector('#pk2').onclick=()=>{closePops();chatToggle(true)}};
 // shift
 const paintShift=()=>{const on=!!sh.me.start,ms=on?Date.now()-sh.me.start:0;$('#sd').className='dot '+(on?'on':'off');
  $('#stt').innerHTML=`<span class="dot ${on?'on':'off'}" style="box-shadow:none"></span>${on?'On shift':'Offline'} <span class="mono">· ${on?clock(ms):dur(sh.me.total||0)+' total'}</span>`;
  const b=$('#shb');b.className='btn lg blk '+(on?'bad':'ok');b.innerHTML=on?`${ic('stop',15)} End Shift`:`${ic('play',15)} Start Shift`;
  $('#hs').innerHTML=`${ic('users',13)} ${sh.board.filter(x=>x.on).length} on shift`;$('#os').innerHTML=sh.board.filter(x=>x.on).map(x=>`<div><span class="dot on"></span>${esc(x.username)}<small>${clock(Date.now()-x.start)}</small></div>`).join('')||'<p class="mu sm">Nobody is on shift.</p>'};
 const loadShift=async()=>{try{sh=await api(`/api/servers/${id}/shifts`);paintShift()}catch{}};
 $('#shb').onclick=async()=>{const on=!!sh.me.start;try{sh=await api(`/api/servers/${id}/shift`,{method:'POST',body:{action:on?'end':'start'}});paintShift();toast(on?'Shift ended. Nice work.':'Shift started')}catch(e){toast(e.message,'bad')}};
 const tick=setInterval(()=>{if(!$('#stt'))return clearInterval(tick);if(sh.me.start||sh.board.some(x=>x.on))paintShift()},1000);
 // logs
 const paintLogs=()=>{const q=$('#ls').value.toLowerCase(),f='',L=cases.filter(c=>(!f||c.type===f)&&(!q||c.target.toLowerCase().includes(q)||String(c.reason).toLowerCase().includes(q)||c.by.toLowerCase().includes(q)));
  $('#lg').innerHTML=L.slice(0,100).map(c=>`<div class="lgi" data-u="${esc(c.target)}">${av(c.targetAv)}<div class="tx"><b>${esc(c.target)}</b><p>${esc(c.reason||'No reason given')}</p><small>by ${esc(c.by)} · ${ago(c.at)}</small></div><span class="pill t-${c.type}">${c.type}</span></div>`).join('')||`<p class="mu" style="padding:20px 4px">${cases.length?'No logs match.':'No punishments logged yet. They show up here as your team works.'}</p>`;
  $$('.lgi').forEach(e=>e.onclick=()=>{$('#u').value=e.dataset.u;lookup()})};
 const loadLogs=async()=>{try{cases=await api(`/api/servers/${id}/cases`);paintLogs()}catch(e){$('#lg').innerHTML=`<p class="err">${esc(e.message)}</p>`}};
 $('#ls').oninput=paintLogs;
 // create log
 const paintType=()=>{$$('#ts button').forEach(b=>b.classList.toggle('on',b.dataset.ty===ty));$('#sb').textContent=`Log ${ty}${who?' for '+who.name:''}`};
 $$('#ts button').forEach(b=>b.onclick=()=>{ty=b.dataset.ty;paintType()});
 let deb,seq=0;const lookup=async()=>{const n=$('#u').value.trim(),my=++seq;if(!n){who=null;$('#pf').innerHTML='';$('#cf').classList.add('hide');$('#ky').classList.remove('hide');return}
  $('#pf').innerHTML=`<div class="prof"><span class="av" style="width:46px;height:46px;border-radius:10px"></span><div><b>${esc(n)}</b><small>Looking up…</small></div></div>`;
  let r=null;try{r=await api('/api/roblox/'+encodeURIComponent(n))}catch{}if(my!==seq)return;who=r||{name:n};
  const prev=cases.filter(c=>c.target.toLowerCase()===who.name.toLowerCase()),cnt={};prev.forEach(c=>cnt[c.type]=(cnt[c.type]||0)+1);
  $('#pf').innerHTML=`<div class="prof">${r?`<img src="${esc(r.avatar||'')}" alt="" onerror="this.removeAttribute('src')">`:`<span class="av" style="width:46px;height:46px;border-radius:10px"></span>`}<div class="sp"><b>${esc(who.name)}</b><small>${r?'Roblox ID '+r.id:'Not found on Roblox. You can still log it.'}</small></div>${r?`<a class="btn ghost xs" href="https://www.roblox.com/users/${r.id}/profile" target="_blank" rel="noopener">Profile</a>`:''}</div>
   <div class="prev">${prev.length?`History here: ${Object.entries(cnt).map(([k,v])=>`<span class="pill t-${k}">${v} ${k}${v>1?'s':''}</span>`).join('')}`:'No history on this server.'}</div>`;
  $('#cf').classList.remove('hide');$('#ky').classList.add('hide');paintType()};
 $('#u').oninput=()=>{clearTimeout(deb);deb=setTimeout(lookup,550)};$('#u').onkeydown=e=>{if(e.key==='Enter'){clearTimeout(deb);lookup();setTimeout(()=>$('#rs')&&$('#rs').focus(),50)}};
 const submit=async()=>{const b=$('#sb');b.disabled=true;$('#ce').textContent='';try{const c=await api(`/api/servers/${id}/cases`,{method:'POST',body:{type:ty,target:who?who.name:$('#u').value,reason:$('#rs').value}});
  c.targetAv=who&&who.avatar||null;cases.unshift(c);paintLogs();toast(`${c.type[0].toUpperCase()+c.type.slice(1)} logged for ${c.target}`);$('#u').value='';$('#rs').value='';lookup()}catch(e){$('#ce').textContent=e.message}b.disabled=false};
 $('#sb').onclick=submit;$('#rs').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))submit()};
 // toolbox
 $('#tp').onclick=()=>playersModal(id,n=>{$('#u').value=n;lookup()});$('#ta').onclick=()=>actionsModal(id);$('#tl').onclick=()=>logsModal(id);$('#tv').onclick=()=>go(`/?s=${id}&t=activity`);
 if(!window._pk){window._pk=1;document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey))return;const k=e.key.toLowerCase();if(k==='i'&&$('#u')){e.preventDefault();$('#u').focus()}if(k==='f'&&$('#ls')){e.preventDefault();$('#ls').focus()}})}
 loadShift();loadLogs();if($('#u').value)lookup();setInterval(()=>{if($('#os'))loadShift()},30000)}
async function playersModal(id,pick){const m=modal('Players in game','<p class="mu">Loading…</p>',{wide:1});try{const p=await ERL(id,'players');
 m.q('.bd').innerHTML=`<p class="mu sm" style="margin-bottom:10px">${p.length} online</p><div class="ov"><table><tr><th>Player</th><th>Team</th><th>Callsign</th><th>Permission</th><th></th></tr>${p.map(x=>{const[n,i]=String(x.Player).split(':');return`<tr><td><b>${esc(n)}</b> <span class="mu sm">${esc(i)}</span></td><td>${esc(x.Team)}</td><td>${esc(x.Callsign||'—')}</td><td>${esc(x.Permission)}</td><td style="text-align:right"><button class="btn xs" data-n="${esc(n)}">Moderate</button></td></tr>`}).join('')||'<tr><td colspan="5" class="none">Nobody in game.</td></tr>'}</table></div>`;
 m.el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{m.close();pick(b.dataset.n)})}catch(e){m.q('.bd').innerHTML=`<p class="err">${esc(e.message)}</p>`}}
function actionsModal(id){const m=modal('Run an ER:LC command',`<label class="l">Command</label><input id="cm" class="mono" placeholder=":h Server restart in 5 minutes"><div class="chips" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${[':h ',':m ',':pm ',':kill ',':tp ',':refresh '].map(c=>`<button class="chip mono" data-c="${c}">${c.trim()}</button>`).join('')}</div><p class="hint">Commands start with a colon and run in your private server right away.</p><p class="err" id="cme"></p>`,{foot:`<button class="btn ghost" data-x>Close</button><button class="btn p" id="cmr">${ic('term',15)} Run</button>`});
 m.el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{m.q('#cm').value=b.dataset.c;m.q('#cm').focus()});
 const run=async()=>{try{await api(`/api/servers/${id}/erlc-command`,{method:'POST',body:{command:m.q('#cm').value}});toast('Command sent');m.q('#cm').value=''}catch(e){m.q('#cme').textContent=e.message}};m.q('#cmr').onclick=run;m.q('#cm').onkeydown=e=>{if(e.key==='Enter')run()}}
async function logsModal(id){const m=modal('Server logs','',{wide:1});let tab='joinlogs';
 const T=[['joinlogs','Joins'],['killlogs','Kills'],['commandlogs','Commands'],['modcalls','Mod calls']];
 const draw=async()=>{m.q('.bd').innerHTML=`<div class="seg" style="margin-bottom:14px">${T.map(([k,l])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l}</button>`).join('')}</div><div id="lgb"><p class="mu">Loading…</p></div>`;
  m.el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;draw()});
  try{const d=(await ERL(id,tab)).slice().reverse().slice(0,50);const t=(h,r)=>`<div class="ov"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.join('')||`<tr><td colspan="${h.length}" class="none">Nothing yet.</td></tr>`}</table></div>`;
   m.q('#lgb').innerHTML=tab==='joinlogs'?t(['When','Player',''],d.map(x=>`<tr><td>${fmt(x.Timestamp)}</td><td>${nm(x.Player)}</td><td>${x.Join?'<span class="pill ok">Joined</span>':'<span class="pill">Left</span>'}</td></tr>`))
   :tab==='killlogs'?t(['When','Killer','Killed'],d.map(x=>`<tr><td>${fmt(x.Timestamp)}</td><td>${nm(x.Killer)}</td><td>${nm(x.Killed)}</td></tr>`))
   :tab==='commandlogs'?t(['When','Player','Command'],d.map(x=>`<tr><td>${fmt(x.Timestamp)}</td><td>${nm(x.Player)}</td><td class="mono sm">${esc(x.Command)}</td></tr>`))
   :t(['When','Caller','Moderator'],d.map(x=>`<tr><td>${fmt(x.Timestamp)}</td><td>${nm(x.Caller)}</td><td>${x.Moderator?nm(x.Moderator):'<span class="pill warn">Unanswered</span>'}</td></tr>`))}catch(e){m.q('#lgb').innerHTML=`<p class="err">${esc(e.message)}</p>`}};draw()}

// ---------- server dashboard (sidebar + sections)
const blk=(t,d,b,f='',np)=>`<section class="blk"><div class="h"><h3>${t}</h3>${d?`<p>${d}</p>`:''}</div><div class="b ${np?'np':''}">${b}</div><div class="f">${f||'&nbsp;'}</div></section>`;
const toggle=(id,on,t,d)=>`<div class="tg"><div><b>${t}</b><span>${d}</span></div><label class="sw"><input type="checkbox" id="${id}" ${on?'checked':''}><i></i></label></div>`;
const COLORS=['#6cb6ec','#3ecf8e','#ef8a3e','#f2555a','#a78bfa','#f0b541','#e879b9','#94a3b8'];
const srvTabs=s=>{const adm=s.role==='admin';return[['general','General','sliders',1],['members','Members','users',1],['infractions','Infractions','gavel'],['activity','Activity','clock'],['joinlogs','Join / Leave','list'],['applications','Applications','file'],['roles','Roles','key',1],['erlc','ER:LC Integration','server',1],['directory','Server Directory','compass',1],['premium','Premium','crown',1]].filter(x=>adm||!x[3])};
function serverShell(s,id,t,inner=''){const H=k=>k==='applications'?`/applications/${id}/manage`:k==='roles'?`/applications/${id}/roles`:`/?s=${id}&t=${k}`;
 app.innerHTML=nav('servers')+`<div class="shell"><aside class="side"><div class="anc"><button class="sh" id="sw">${sicon(s,'xs')}<span>${esc(s.name)}</span>${ic('chevd',15)}</button></div>
  <a href="/?s=${id}">${ic('panel')}Mod panel</a><div class="grp">Server</div>${srvTabs(s).map(([k,l,i])=>`<a class="${k===t?'on':''}" href="${H(k)}">${ic(i)}${l}${k==='members'&&s.requests&&s.requests.length?`<span class="badge">${s.requests.length}</span>`:''}</a>`).join('')}
  ${wrapOpen()?`<a href="/?wrapped&s=${id}" style="color:#ffb3a7">${ic('gift').replace('class="i"','class="i" style="color:var(--coral)"')}Wrapped ${yy()}</a>`:''}
  <div class="bot"><a href="/?servers">${ic('grid')}All servers</a></div></aside><main class="cnt" id="cnt">${inner}</main></div>`;wire();
 $('#sw').onclick=e=>{e.stopPropagation();switcher($('#sw').parentNode,id,t)}}
async function settings(){const id=P.get('s');let s;try{s=await api('/api/servers/'+id)}catch(e){return page('servers',`<div class="card"><p class="err">${esc(e.message)}</p></div>`)}
 await srvList();fxApply(s.theme);const adm=s.role==='admin';
 const S=srvTabs(s);
 let t=P.get('t');if(!S.some(x=>x[0]===t))t=S[0][0];
 serverShell(s,id,t);
 const C=$('#cnt'),head=(a,b)=>`<header><h1>${a}</h1><p>${b}</p></header>`;
 const patch=async(body,msg='Saved')=>{try{await api('/api/servers/'+id,{method:'PATCH',body});toast(msg);return true}catch(e){toast(e.message,'bad');return false}};
 const st=s.settings;
 if(t==='general'){C.innerHTML=head('General','Configure your server settings and preferences')+
  blk('Server Name','The name of your server shown throughout Tidal',`<label class="l">Server Name<em>*</em></label><input id="nm" value="${esc(s.name)}" maxlength="60">`,`<span>Shown on your dashboard, mod panel and Discover.</span><button class="btn p xs" id="nms">Save</button>`)+
  blk('Server Icon','Synced from your Discord server when you added it',`<div style="display:flex;gap:14px;align-items:center">${sicon(s)}<div><b>${s.icon?'Using your Discord icon':'No icon on Discord'}</b><p class="mu sm">Change it in Discord, then remove and re-add to refresh.</p></div></div>`)+
  blk('Moderation Rules','How cases behave for your staff',toggle('rr',st.requireReason,'Require a reason','Staff must write a reason on every case.'),'<span>Changes save as soon as you flip it.</span>')+fxBlock(s);
  $('#nms').onclick=()=>patch({name:$('#nm').value});$('#rr').onchange=()=>patch({settings:{requireReason:$('#rr').checked}});fxWire(s,patch,settings)}
 if(t==='members'){C.innerHTML=head('Members','Who can moderate this server')+
  blk('Join Code','Staff use this code to request access. You approve each one.',`<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="code">${esc(s.code)}</span><button class="btn ghost xs" id="cpc">${ic('copy',14)} Copy</button><button class="btn ghost xs" id="rc">New random code</button></div>${s.premium?`<div class="row" style="margin-top:14px"><div><label class="l">Custom code</label><input id="cc" placeholder="my-server"></div><button class="btn p" id="scc">Save code</button></div>`:''}`,s.premium?'<span>Custom codes: 3 to 20 letters, numbers or dashes.</span>':`<span>Custom codes come with <a href="/?s=${id}&t=premium">Premium</a>.</span>`)+
  blk(`Join Requests ${s.requests.length?`<span class="pill warn">${s.requests.length}</span>`:''}`,'People who used your join code',`<div class="ov"><table>${s.requests.map(r=>`<tr><td><b>${esc(r.username)}</b><div class="mu sm">${ago(r.at)}</div></td><td style="text-align:right;white-space:nowrap"><button class="btn ok xs" data-r="${r.uid}" data-a="approve" data-role="mod">Approve as mod</button> <button class="btn ghost xs" data-r="${r.uid}" data-a="approve" data-role="admin">As admin</button> <button class="btn dz xs" data-r="${r.uid}" data-a="deny">Deny</button></td></tr>`).join('')||'<tr><td class="none">No pending requests.</td></tr>'}</table></div>`,'',1)+
  blk(`Members <span class="pill">${s.members.length}</span>`,'Admins can change settings. Moderators can use the mod panel.',`<div class="ov"><table>${s.members.map(m=>`<tr><td><b>${esc(m.username)}</b> ${m.owner?'<span class="pill warn">Owner</span>':''}</td><td>${m.owner?'Admin':`<select data-m="${m.id}" style="width:auto"><option value="mod" ${m.role==='mod'?'selected':''}>Moderator</option><option value="admin" ${m.role==='admin'?'selected':''}>Admin</option></select>`}</td><td style="text-align:right">${m.owner?'':`<button class="btn dz xs" data-x="${m.id}">Remove</button>`}</td></tr>`).join('')}</table></div>`,'',1);
  const call=async(m,p,b)=>{try{await api(`/api/servers/${id}${p}`,{method:m,body:b});settings()}catch(e){toast(e.message,'bad')}};
  $('#cpc').onclick=()=>{navigator.clipboard.writeText(s.code);toast('Join code copied')};$('#rc').onclick=()=>call('PATCH','',{resetCode:true});const sc=$('#scc');if(sc)sc.onclick=()=>call('PATCH','',{code:$('#cc').value});
  $$('[data-r]').forEach(b=>b.onclick=()=>call('POST',`/requests/${b.dataset.r}/${b.dataset.a}`,{role:b.dataset.role}));$$('[data-m]').forEach(x=>x.onchange=()=>call('POST',`/members/${x.dataset.m}`,{role:x.value}));
  $$('[data-x]').forEach(b=>b.onclick=()=>{if(confirm('Remove this member?'))call('DELETE',`/members/${b.dataset.x}`)})}
 if(t==='infractions'){C.innerHTML=head('Infractions','Every warning, kick, ban and note on this server')+`<div class="dtools"><div class="srch">${ic('search')}<input id="iq" placeholder="Search player, reason or staff"></div><select id="it"><option value="">All types</option>${TYPES.map(([k,l])=>`<option value="${k}">${l}s</option>`).join('')}</select><button class="btn ghost" id="csv">${ic('file',15)} Export CSV</button></div><div id="ib"><p class="mu">Loading…</p></div>`;
  let L=[];try{L=await api(`/api/servers/${id}/cases`)}catch(e){$('#ib').innerHTML=`<p class="err">${esc(e.message)}</p>`;return}
  const cnt={};L.forEach(c=>cnt[c.type]=(cnt[c.type]||0)+1);
  const draw=()=>{const q=$('#iq').value.toLowerCase(),f=$('#it').value,R=L.filter(c=>(!f||c.type===f)&&(!q||(c.target+' '+c.reason+' '+c.by).toLowerCase().includes(q)));
   $('#ib').innerHTML=`<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">${TYPES.map(([k,l])=>`<span class="pill t-${k}">${cnt[k]||0} ${l.toLowerCase()}s</span>`).join('')}</div><div class="card" style="padding:0"><div class="ov"><table><tr><th>Player</th><th>Type</th><th>Reason</th><th>Staff</th><th>When</th></tr>${R.map(c=>`<tr><td><span class="who">${av(c.targetAv)}${esc(c.target)}</span></td><td><span class="pill t-${c.type}">${c.type}</span></td><td style="max-width:360px">${esc(c.reason||'—')}</td><td>${esc(c.by)}</td><td class="mu" style="white-space:nowrap">${fmt(c.at)}</td></tr>`).join('')||'<tr><td colspan="5" class="none">Nothing here.</td></tr>'}</table></div></div>`};
  $('#iq').oninput=draw;$('#it').onchange=draw;draw();
  $('#csv').onclick=()=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',csv=['when,type,player,reason,staff',...L.map(c=>[new Date(c.at).toISOString(),c.type,c.target,c.reason,c.by].map(q).join(','))].join('\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`${s.name}-infractions.csv`;a.click()}}

 if(t==='joinlogs'){C.innerHTML=head('Join / Leave logs','Who joined and left your ER:LC server, newest first. Tidal keeps the last 1,000.')+`<div class="dtools"><div class="srch">${ic('search')}<input id="jq" placeholder="Search player"></div><div class="seg" id="jf">${[['','All'],['1','Joined'],['0','Left']].map(([k,l],i)=>`<button class="${i?'':'on'}" data-f="${k}">${l}</button>`).join('')}</div></div><div id="jb" style="margin-top:14px"><p class="mu">Loading…</p></div>`;
  let L=[],f='';const draw=()=>{const q=$('#jq').value.toLowerCase(),R=L.filter(x=>(f===''||String(+x.Join)===f)&&(!q||String(x.Player).toLowerCase().includes(q)));
   $('#jb').innerHTML=R.length?`<div class="card" style="padding:0">${R.slice(0,300).map(x=>`<div style="display:flex;gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--ln)"><span class="mu sm" style="width:150px">${fmt(x.Timestamp)}</span><b style="flex:1">${nm(x.Player)}</b><span class="pill ${x.Join?'ok':''}">${x.Join?'Joined':'Left'}</span></div>`).join('')}</div>`:'<p class="mu">Nothing to show yet.</p>'};
  const load=()=>api(`/api/servers/${id}/joinlogs`).then(d=>{L=d;draw()}).catch(e=>{$('#jb').innerHTML=`<p class="err">${esc(e.message)}</p>`});
  $('#jq').oninput=draw;$$('#jf button').forEach(b=>b.onclick=()=>{f=b.dataset.f;$$('#jf button').forEach(x=>x.classList.toggle('on',x===b));draw()});load();const iv=setInterval(()=>{$('#jb')?load():clearInterval(iv)},20000)}
 if(t==='activity'){C.innerHTML=head('Activity','Shift time for everyone on your team')+`<div id="ab"><p class="mu">Loading…</p></div>`;
  const draw=async()=>{let d;try{d=await api(`/api/servers/${id}/shifts`)}catch(e){return $('#ab').innerHTML=`<p class="err">${esc(e.message)}</p>`}const on=!!d.me.start;
   $('#ab').innerHTML=blk('Your shift',on?'You are on shift right now':'You are off shift',`<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><span class="tmr" style="font-size:34px;color:${on?'var(--ok)':'var(--mu)'}">${on?clock(Date.now()-d.me.start):dur(d.me.total||0)}</span><span class="mu">${on?'this shift':'total on record'}</span><button class="btn ${on?'bad':'ok'}" id="sht" style="margin-left:auto">${on?'End shift':'Start shift'}</button></div>`)+
   blk('Leaderboard','All-time shift time on this server',`<div class="ov"><table><tr><th>#</th><th>Staff</th><th>Time</th><th>Shifts</th><th>Status</th></tr>${d.board.map((x,i)=>`<tr><td class="mono mu">${i+1}</td><td><b>${esc(x.username)}</b></td><td class="mono">${dur(x.total)}</td><td>${x.count}</td><td>${x.on?'<span class="pill ok">On shift</span>':'<span class="pill">Off</span>'}</td></tr>`).join('')||'<tr><td colspan="5" class="none">No shifts yet. Start one from the mod panel.</td></tr>'}</table></div>`,'',1);
   $('#sht').onclick=async()=>{await api(`/api/servers/${id}/shift`,{method:'POST',body:{action:on?'end':'start'}}).catch(e=>toast(e.message,'bad'));draw()}};draw()}
 if(t==='erlc'){C.innerHTML=head('ER:LC Integration','Connect Tidal to your private server through the ER:LC API (api.erlc.gg)')+
  blk('Connection','Live data from your private server',`<div id="con" class="mu">Checking…</div>`)+
  blk('Server Key',s.hasKey?'A key is saved. Enter a new one to replace it.':'No key saved yet.',`<label class="l">ER:LC server key</label><input id="kk" type="password" autocomplete="off" placeholder="${s.hasKey?'••••••••••••':'Paste your key'}">`,`<span>In game: your private server → Settings → ER:LC API. Stored encrypted.</span><button class="btn p xs" id="ks">Save key</button>`)+
  blk('Run a command','Send a command straight to the server',`<div class="row"><div style="flex:3"><input id="cm" class="mono" placeholder=":h Welcome to the server"></div><button class="btn p" id="rn">${ic('term',15)} Run</button></div>`);
  $('#ks').onclick=async()=>{if(await patch({erlcKey:$('#kk').value},'Key saved'))settings()};
  $('#rn').onclick=async()=>{try{await api(`/api/servers/${id}/erlc-command`,{method:'POST',body:{command:$('#cm').value}});toast('Command sent')}catch(e){toast(e.message,'bad')}};
  try{const i=await ERL(id,'info');$('#con').innerHTML=`<div style="display:flex;gap:28px;flex-wrap:wrap;color:var(--tx)"><div><span class="mu sm">Status</span><div><span class="pill ok">Connected</span></div></div><div><span class="mu sm">In-game name</span><div><b>${esc(i.Name)}</b></div></div><div><span class="mu sm">Players</span><div><b>${i.CurrentPlayers}/${i.MaxPlayers}</b></div></div><div><span class="mu sm">Join code</span><div class="mono"><b>${esc(i.JoinKey||'—')}</b></div></div></div>`}
  catch(e){$('#con').innerHTML=`<span class="pill bad">Not connected</span> <span class="mu sm" style="margin-left:8px">${esc(e.message)}</span>`}}
 if(t==='directory'){const d={...s.dir,tags:[...(s.dir.tags||[])]};let tags=[];try{tags=(await api('/api/discover')).tags}catch{}
  C.innerHTML=head('Server Directory','List your server in Discover so players can find it')+`<div class="dirg"><div>`+
  blk('Listing','',toggle('dl',d.listed,'List my server in Discover','Anyone can see your name, description, tags, player count and join code.'))+
  blk('Description','A line or two about what makes your server worth joining',`<textarea id="dd" maxlength="240" placeholder="Serious RP with active staff, custom liveries and weekly events.">${esc(d.desc)}</textarea><p class="hint"><span id="ddc">${d.desc.length}</span>/240</p>`)+
  blk('Tags','Pick up to four',`<div class="tags" style="margin:0" id="dtg">${tags.map(x=>`<button class="chip ${d.tags.includes(x)?'on':''}" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>`)+
  blk('Discord invite','Optional. Shown as a button on your card.',`<input id="di" value="${esc(d.invite)}" placeholder="https://discord.gg/yourserver">`)+
  blk('Banner colour','',`<div class="swatch" id="dsw">${COLORS.map(c=>`<button style="background:${c}" data-c="${c}" class="${c===d.color?'on':''}" aria-label="${c}"></button>`).join('')}<input type="color" id="dcc" value="${esc(d.color)}" aria-label="Custom colour"></div>`)+
  `<button class="btn p lg" id="dsv">Save listing</button></div><div style="position:sticky;top:80px"><p class="mu sm" style="margin-bottom:8px;font-weight:700">PREVIEW</p><div id="dpv"></div><a class="btn ghost xs" style="margin-top:12px" href="/?discover">Open Discover ${ic('arrow',13)}</a></div></div>`;
  const pv=()=>{d.desc=$('#dd').value;d.invite=$('#di').value;$('#ddc').textContent=d.desc.length;$('#dpv').innerHTML=dcard({id:s.id,name:s.name,icon:s.icon,desc:d.desc,tags:d.tags,color:d.color,invite:d.invite,joinKey:null,players:s.players,max:s.max,staff:s.members.length,onShift:s.onShift,premium:s.premium})};
  $('#dd').oninput=pv;$('#di').oninput=pv;$('#dl').onchange=()=>{d.listed=$('#dl').checked};
  $$('#dtg .chip').forEach(c=>c.onclick=()=>{const x=c.dataset.t;if(d.tags.includes(x))d.tags=d.tags.filter(y=>y!==x);else if(d.tags.length<4)d.tags.push(x);else return toast('Four tags max','bad');c.classList.toggle('on',d.tags.includes(x));pv()});
  const setC=c=>{d.color=c;$$('#dsw button').forEach(b=>b.classList.toggle('on',b.dataset.c===c));$('#dcc').value=c;pv()};$$('#dsw button').forEach(b=>b.onclick=()=>setC(b.dataset.c));$('#dcc').oninput=e=>setC(e.target.value);
  $('#dsv').onclick=()=>patch({dir:{listed:$('#dl').checked,desc:d.desc,tags:d.tags,invite:d.invite.trim(),color:d.color}},$('#dl').checked?'Listing saved. You are live in Discover.':'Saved. Your server is not listed.');pv()}
 if(t==='premium'){C.innerHTML=head('Premium','Extras for servers that want a bit more')+`<div class="planc"><div class="${s.premium?'':'on'}"><span class="pill">Free</span><b class="pr">$0</b><ul>${['Mod panel and punishment logs','Shift tracking and leaderboard','ER:LC commands and logs','Listing in Discover','Wrapped every December'].map(x=>`<li>${ic('check',15)}${x}</li>`).join('')}</ul></div>
  <div class="${s.premium?'on':''}"><span class="pill ac">Premium</span><b class="pr">$3.99<span class="mu" style="font-size:14px;font-weight:600"> / month</span></b><ul>${['Crown on your server','Anticheat','Top spot in Discover','Extra+ (Staff Management App)','CAD & Departments upgrade','Panel customization'].map(x=>`<li>${ic('check',15)}${x}</li>`).join('')}</ul>
  <p style="margin:16px 0 12px"><b>${s.premium?'Active until '+new Date(s.premiumUntil).toLocaleDateString():''}</b></p><button class="btn p blk" id="up">${s.premium?'Manage subscription':'Get Premium'}</button></div></div>`;
  $('#up').onclick=async()=>{try{await api(`/api/servers/${id}/premium/checkout`,{method:'POST'})}catch(e){toast(e.message,'bad')}}}}
