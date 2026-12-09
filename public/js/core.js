// Tidal front end: shared helpers, nav, notifications bell, support chat, router.
const API=window.TIDAL_API||'';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app');
let P=new URLSearchParams(location.search);
const SEG=location.pathname.split('/').filter(Boolean);
if(['status','discover','servers','terms','privacy','wrapped'].includes(SEG[0])){if(SEG[0]==='servers'&&SEG[1]){P.set('s',SEG[1]);if(SEG[2])P.set('t',SEG[2])}else P.set(SEG[0],'')}
const LAUNCH=new Date('2027-01-01T00:00:00-06:00').getTime();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=async(p,o={})=>{const r=await fetch(API+p,{credentials:'include',headers:{'Content-Type':'application/json'},...o,body:o.body?JSON.stringify(o.body):undefined});const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'Error '+r.status);e.maintenance=j.maintenance;e.status=r.status;throw e}return j};
const ago=t=>{const s=(Date.now()-t)/1e3;return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':s<604800?Math.floor(s/86400)+'d ago':new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})};
const fmt=t=>t?new Date(t>1e12?t:t*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const dur=ms=>{const m=Math.floor(ms/6e4),h=Math.floor(m/60);return h?`${h}h ${m%60}m`:`${m}m`};
const clock=ms=>{const s=Math.floor(ms/1e3);return[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')};
const num=n=>Number(n||0).toLocaleString();
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const av=u=>u?`<img class="av" src="${esc(u)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'av'}))">`:'<span class="av"></span>';
const dav=u=>u&&u.avatar?`https://cdn.discordapp.com/avatars/${u.id||u.uid}/${u.avatar}.png?size=64`:'https://cdn.discordapp.com/embed/avatars/0.png';
const sicon=(s,c='')=>s.icon?`<img class="si ${c}" src="https://cdn.discordapp.com/icons/${esc(s.id)}/${esc(s.icon)}.png?size=96" alt="">`:`<span class="si ${c}">${esc((s.name||'?').trim()[0]||'?').toUpperCase()}</span>`;
const md=t=>esc(t).split(/\n{2,}/).map(b=>b.startsWith('# ')?`<h1>${b.slice(2)}</h1>`:b.startsWith('## ')?`<h2>${b.slice(3).split('\n')[0]}</h2>${b.split('\n').slice(1).length?`<p>${b.split('\n').slice(1).join('<br>')}</p>`:''}`:`<p>${b.replace(/\n/g,'<br>')}</p>`).join('');
const go=h=>{location.href=h};

// icons (24px grid, stroke)
const I={bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',plus:'<path d="M5 12h14M12 5v14"/>',
 dots:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',vdots:'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
 shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
 crown:'<path d="M11.56 3.27a.5.5 0 0 1 .88 0l2.95 5.6a1 1 0 0 0 1.52.3l4.27-3.67a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52l4.27 3.67a1 1 0 0 0 1.52-.3z"/><path d="M5 21h14"/>',
 chevd:'<path d="m6 9 6 6 6-6"/>',chevr:'<path d="m9 18 6-6-6-6"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',msg:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 sliders:'<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',gavel:'<path d="m14.5 12.5-8 8a2.12 2.12 0 1 1-3-3l8-8"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>',
 clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',compass:'<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
 gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
 term:'<path d="m4 17 6-6-6-6M12 19h8"/>',list:'<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>',copy:'<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
 out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',in:'<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',
 play:'<path d="m6 3 14 9-14 9z"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
 inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
 mega:'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',server:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
 home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',check:'<path d="M20 6 9 17l-5-5"/>',
 file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',filter:'<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',pen:'<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
 link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',panel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
 alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',wave:'<path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0M2 18c2-3 4-3 6 0s4 3 6 0 4-3 6 0M2 6c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>'};
const ic=(n,s=16)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]||''}</svg>`;
const discord=(s=16)=>`<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.25.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.88 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-1.99a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.36 1.22 1.99a.08.08 0 0 0 .09.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.94 2.42-2.16 2.42Z"/></svg>`;
const waveSvg=(c,o=.5)=>`<svg viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22C60 8 110 34 180 22S310 8 400 20V44H0Z" fill="${c}" opacity="${o}"/><path d="M0 32C70 22 130 40 200 32S330 22 400 30V44H0Z" fill="${c}" opacity="${o+.2}"/></svg>`;

let ME=null,CFG={};const has=k=>P.has(k);
const loginUrl=()=>API+'/auth/login?next='+encodeURIComponent(location.pathname+location.search);
const pre=()=>!CFG.launched&&!(ME&&ME.admin);
const W=()=>CFG.wrapped||{};const wrapOpen=()=>W().active||W().preview;
const yy=()=>"'"+String(W().year||new Date().getFullYear()).slice(2);

// ---------- toast + modal
function toast(msg,kind='ok',link){let t=$('#toasts');if(!t){t=document.createElement('div');t.id='toasts';document.body.appendChild(t)}
 const e=document.createElement('div');e.className='toast '+kind;e.innerHTML=ic(kind==='bad'?'alert':kind==='msg'?'msg':'check')+`<span>${esc(msg)}${link?`<a href="${esc(link[1])}">${esc(link[0])}</a>`:''}</span>`;t.appendChild(e);setTimeout(()=>e.remove(),5200)}
function modal(title,body,{wide,foot}={}){const b=document.createElement('div');b.className='mb';
 b.innerHTML=`<div class="md ${wide?'w':''}" role="dialog" aria-modal="true"><header><h3>${title}</h3><button class="ib" data-x aria-label="Close">${ic('x')}</button></header><div class="bd">${body}</div>${foot?`<footer>${foot}</footer>`:''}</div>`;
 const close=()=>{b.remove();document.removeEventListener('keydown',k)},k=e=>{if(e.key==='Escape')close()};
 b.onclick=e=>{if(e.target===b||e.target.closest('[data-x]'))close()};document.addEventListener('keydown',k);document.body.appendChild(b);
 const f=b.querySelector('input,textarea,select');if(f)setTimeout(()=>f.focus(),30);return{el:b,close,q:s=>b.querySelector(s)}}
const ask=(title,label,{value='',ph='',type='text'}={})=>new Promise(res=>{const m=modal(title,`<label class="l">${label}</label><input id="ask" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}">`,{foot:`<button class="btn ghost" data-x>Cancel</button><button class="btn p" id="askok">Continue</button>`});
 const ok=()=>{res(m.q('#ask').value);m.close()};m.q('#askok').onclick=ok;m.q('#ask').onkeydown=e=>{if(e.key==='Enter')ok()};const c=m.close;m.close=()=>{res(null);c()}});

// ---------- nav
function nav(a){const adm=ME&&ME.admin;
 const L=pre()?[['home','Home','/','home'],['discover','Discover','/?discover','compass'],['status','Status','/?status','activity']]
  :[['home','Home','/','home'],...(ME?[['servers','Dashboard','/?servers','grid']]:[]),['discover','Discover','/?discover','compass'],['status','Status','/?status','activity'],...(adm?[['admin','Admin','/?admin','shield']]:[])];
 const wl=ME&&wrapOpen()?`<a class="wrl ${a==='wrapped'?'on':''}" href="/?wrapped">${ic('gift')}<span>Wrapped ${yy()}</span></a>`:'';
 const right=`${ME&&!pre()?`<button class="kbtn" id="kb">${ic('search',14)}<span>Search Tidal</span><kbd>Ctrl K</kbd></button>`:''}${bellBtn()}${ME?meBtn():`<a class="btn p xs" href="${loginUrl()}">${discord(14)} Sign in</a>`}`;
 return `<header class="top"><div><a class="brand" href="/"><img src="/logo.png" alt="">Tidal</a><nav class="links">${L.map(([k,l,h,i])=>`<a class="${k===a?'on':''}" href="${h}">${ic(i,15)}<span>${l}</span>${k==='admin'&&CFG.supportOpen?`<span class="badge" id="admB">${CFG.supportOpen}</span>`:''}</a>`).join('')}${wl}</nav><div class="right">${right}</div></div></header>`}
const bellBtn=()=>`<div class="anc"><button class="ib" id="bell" aria-label="Notifications">${ic('bell',18)}<span class="badge hide" id="bellN"></span></button></div>`;
const meBtn=()=>`<div class="anc"><button class="me" id="mb" aria-label="Account"><img src="${dav(ME)}" alt=""></button></div>`;
function wire(){const b=$('#bell');if(b)b.onclick=e=>{e.stopPropagation();openBell(b.parentNode)};paintBell();
 const m=$('#mb');if(m)m.onclick=e=>{e.stopPropagation();openMe(m.parentNode)};const k=$('#kb');if(k)k.onclick=palette}
function closePops(){$$('.pop').forEach(p=>p.remove())}
document.addEventListener('click',e=>{if(!e.target.closest('.pop'))closePops()});
function openMe(anc){if(anc.querySelector('.pop'))return closePops();closePops();const d=document.createElement('div');d.className='pop menu';
 d.innerHTML=`<div class="who"><img src="${dav(ME)}" alt=""><div><b>${esc(ME.username)}</b><small>${ME.roblox?'Roblox: '+esc(ME.roblox.name):'No Roblox account linked'}</small></div></div><hr>
 <a href="/?servers">${ic('grid')}Dashboard</a>${wrapOpen()?`<a href="/?wrapped">${ic('gift')}Your Wrapped ${yy()}</a>`:''}<button id="rbl">${ic('link')}${ME.roblox?'Change':'Link'} Roblox account</button>
 ${ME.admin?`<a href="/?admin">${ic('shield')}Tidal admin</a>`:''}<hr><a href="/auth/logout">${ic('out')}Sign out</a>`;anc.appendChild(d);d.querySelector('#rbl').onclick=linkRoblox}
async function linkRoblox(){closePops();const n=await ask('Link your Roblox account','Roblox username',{value:ME.roblox?ME.roblox.name:'',ph:'Builderman'});if(!n)return;
 try{const r=await api('/api/me/roblox',{method:'POST',body:{name:n}});ME.roblox=r;toast('Linked to '+r.name)}catch(e){toast(e.message,'bad')}}
function page(a,h,{wide}={}){app.innerHTML=nav(a)+`<main class="wrap ${wide?'':''}">${h}</main>`+foot();wire()}
const foot=()=>`<footer class="foot"><div><div><div class="bt"><img src="/logo.png" alt="">Tidal</div><p>Staff management for ER:LC private servers. Not affiliated with Roblox or Police Roleplay Community.</p></div>
 <div><h4>Tidal</h4><a href="/?discover">Discover servers</a><a href="/?status">Status</a>${ME?'<a href="/?servers">Dashboard</a>':''}</div>
 <div><h4>Community</h4><a href="${esc(CFG.invite||'#')}">Discord server</a>${ME?`<a href="#" onclick="chatToggle(true);return false">Contact staff</a>`:''}</div>
 <div><h4>Legal</h4><a href="/?terms">Terms of Service</a><a href="/?privacy">Privacy Policy</a></div></div></footer>`;

// ---------- notification bell (replaces the old top banner)
let AL={items:[],unread:0};
async function loadAlerts(){try{AL=await api('/api/alerts');if(!ME){const r=+localStorage.tidalRead||0;AL.items.forEach(a=>a.unread=a.at>r);AL.unread=AL.items.filter(a=>a.unread).length}}catch{}paintBell()}
function paintBell(){const n=$('#bellN');if(!n)return;n.textContent=AL.unread>9?'9+':AL.unread;n.classList.toggle('hide',!AL.unread)}
function openBell(anc){if(anc.querySelector('.pop'))return closePops();closePops();const d=document.createElement('div');d.className='pop bell';
 d.innerHTML=`<header><b>Notifications</b>${AL.unread?`<span class="pill ac">${AL.unread} new</span>`:''}</header><div class="ls">${AL.items.map(a=>`<div class="n ${a.global?'g':''} ${a.unread?'u':''}"><span class="ico">${ic(a.global?'mega':a.title.includes('support')||a.title.includes('staff')?'msg':'bell',15)}</span><div><b>${esc(a.title)}</b><p>${esc(a.body)}</p><small>${ago(a.at)}</small></div></div>`).join('')||`<div class="empty">${ic('bell',22)}<p style="margin-top:8px">You're all caught up.</p></div>`}</div>`;
 anc.appendChild(d);if(AL.unread){if(ME)api('/api/alerts/read',{method:'POST'}).catch(()=>{});else localStorage.tidalRead=Date.now();AL.unread=0;AL.items.forEach(a=>a.unread=false);paintBell()}}

// ---------- command palette (Ctrl+K)
let SRV=null;
async function palette(){if(!ME||pre())return;if($('.cp'))return;
 if(!SRV)try{SRV=(await api('/api/servers')).servers}catch{SRV=[]}
 const items=[['Dashboard','grid','/?servers'],['Discover servers','compass','/?discover'],['Status','activity','/?status'],...(wrapOpen()?[[`Wrapped ${yy()}`,'gift','/?wrapped']]:[]),...(ME.admin?[['Tidal admin','shield','/?admin'],['Support inbox','inbox','/?admin&t=support']]:[]),
  ...SRV.flatMap(s=>[[s.name+' — Mod panel','shield','/?s='+s.id],[s.name+' — Dashboard','sliders','/?s='+s.id+'&t='+(s.role==='admin'?'general':'infractions')]]),['Contact Tidal staff','msg',()=>chatToggle(true)],['Link Roblox account','link',linkRoblox],['Sign out','out','/auth/logout']];
 const m=modal('','');m.el.querySelector('.md').classList.add('cp');m.el.querySelector('.md>header').remove();const bd=m.q('.bd');bd.style.padding=0;
 bd.innerHTML=`<input id="cpq" placeholder="Search pages, servers and actions…" autocomplete="off"><div class="ls" id="cpl"></div>`;let sel=0,cur=[];
 const draw=()=>{const q=m.q('#cpq').value.toLowerCase();cur=items.filter(x=>x[0].toLowerCase().includes(q));sel=Math.min(sel,Math.max(cur.length-1,0));
  m.q('#cpl').innerHTML=cur.map((x,i)=>`<div class="it ${i===sel?'on':''}" data-i="${i}">${ic(x[1])}${esc(x[0])}${i===sel?'<small>Enter</small>':''}</div>`).join('')||'<div class="none">No matches</div>';
  m.el.querySelectorAll('.it').forEach(e=>e.onclick=()=>run(cur[+e.dataset.i]))};
 const run=x=>{m.close();typeof x[2]==='function'?x[2]():go(x[2])};
 m.q('#cpq').oninput=()=>{sel=0;draw()};m.q('#cpq').onkeydown=e=>{if(e.key==='ArrowDown'){sel=Math.min(sel+1,cur.length-1);draw();e.preventDefault()}if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);draw();e.preventDefault()}if(e.key==='Enter'&&cur[sel])run(cur[sel])};draw();setTimeout(()=>m.q('#cpq').focus(),20)}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette()}});

// ---------- support chat (bottom-right). Admins get a shortcut to the inbox instead.
let chatOn=false,TK=null,chatTimer=null;
function chatMount(){if($('#chat'))return;const c=document.createElement('div');c.id='chat';document.body.appendChild(c);chatPaint()}
function chatToggle(v){chatOn=v===undefined?!chatOn:v;chatPaint();clearInterval(chatTimer);if(chatOn&&ME&&!ME.admin){chatLoad();chatTimer=setInterval(chatLoad,4000)}}
async function chatLoad(){try{const d=await api('/api/support'),n=JSON.stringify(d.ticket);if(n!==JSON.stringify(TK)){TK=d.ticket;chatMsgs()}}catch{}}
function chatPaint(){const c=$('#chat');if(!c)return;if(has('wrapped')||(has('s')&&!P.get('t')&&!chatOn)){c.innerHTML='';return}
 if(ME&&ME.admin){c.innerHTML=`<a class="cbtn" href="/?admin&t=support" title="Support inbox">${ic('inbox',22)}${CFG.supportOpen?`<span class="badge">${CFG.supportOpen}</span>`:''}</a>`;return}
 c.innerHTML=`${chatOn?`<div class="cwin"><header><img src="/logo.png" alt=""><div><b>Tidal staff</b><small><span class="dot on"></span>We usually reply within a few hours</small></div><button class="ib" style="margin-left:auto" id="cx" aria-label="Close chat">${ic('x')}</button></header>
  ${ME?`<div class="msgs" id="cm"></div><form id="cf"><textarea id="ct" rows="1" placeholder="Message Tidal staff…" maxlength="1000"></textarea><button class="btn p sq" aria-label="Send">${ic('send',15)}</button></form>`
  :`<div class="msgs"><p class="intro">Sign in with Discord so we know who we're talking to, then message us here.</p><a class="btn p" style="margin-top:14px;align-self:flex-start" href="${loginUrl()}">${discord(14)} Sign in</a></div>`}</div>`:''}
  <button class="cbtn" id="cb" aria-label="Contact Tidal staff">${ic(chatOn?'x':'msg',22)}</button>`;
 $('#cb').onclick=()=>chatToggle();const x=$('#cx');if(x)x.onclick=()=>chatToggle(false);
 const f=$('#cf');if(f){const t=$('#ct');chatMsgs();t.focus();
  t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();f.requestSubmit()}};t.oninput=()=>{t.style.height='38px';t.style.height=Math.min(t.scrollHeight,110)+'px'};
  f.onsubmit=async e=>{e.preventDefault();const v=t.value.trim();if(!v)return;t.value='';t.style.height='38px';try{TK=(await api('/api/support',{method:'POST',body:{text:v}})).ticket;chatMsgs()}catch(x){toast(x.message,'bad');t.value=v}}}}
function chatMsgs(){const m=$('#cm');if(!m)return;
 if(!TK||!TK.msgs.length){m.innerHTML=`<p class="intro">Hey ${esc(ME.username)}. Ask us about setup, premium, a bug, or report a server. A staff member replies right here, and you'll get a notification on the bell.</p><div class="chips">${["My ER:LC key isn't working",'Question about premium','I want to report a server','Something looks broken'].map(s=>`<button class="chip">${esc(s)}</button>`).join('')}</div>`;
  m.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{$('#ct').value=c.textContent;$('#ct').focus()});return}
 m.innerHTML=TK.msgs.map(x=>x.from==='system'?`<div class="bub sys">${esc(x.text)}</div>`:x.from==='user'?`<div class="bub me">${esc(x.text)}</div><span class="bt-t">${ago(x.at)}</span>`:`<div class="bub them"><span class="by">${esc(x.by)} · Tidal staff</span>${esc(x.text)}</div><span class="bt-t l">${ago(x.at)}</span>`).join('');m.scrollTop=m.scrollHeight}

// admins: watch for new support chats on every page
let lastOpen=-1;
async function adminPoll(){try{const m=await api('/api/me');const n=m.supportOpen||0;if(lastOpen>=0&&n>lastOpen){toast('New support message','msg',['Open inbox','/?admin&t=support']);loadAlerts()}
 lastOpen=n;CFG.supportOpen=n;const b=$('#admB');if(b)b.textContent=n;document.title=(n?`(${n}) `:'')+'Tidal';if(!has('wrapped'))chatPaint()}catch{}}

// ---------- router
async function boot(){try{const m=await api('/api/me');ME=m.user;CFG=m}catch{}
 loadAlerts();setInterval(loadAlerts,60000);chatMount();if(ME&&ME.admin){adminPoll();setInterval(adminPoll,15000)}
 fxOff();
 if(CFG&&CFG.banned)return page('',`<div class="gate"><h1>You are banned</h1><p class="sub">Your Discord account can't use Tidal.${CFG.banned.reason?' Reason: '+esc(CFG.banned.reason):''}</p></div>`);
 if(SEG[0]==='applications'&&SEG[1])return applications(SEG[1],SEG[2]);
 if(has('wrapped')){if(!ME)return gate();return wrapped()}
 if(has('admin')||has('edit')){if(!ME)return gate();return has('admin')?admin():edit()}
 if(has('status'))return status();if(has('terms')||has('privacy'))return doc(has('terms')?'terms':'privacy');if(has('discover'))return discover();
 if(CFG.maintenance&&!(ME&&ME.admin))return maint();
 if(!pre()&&(has('servers')||has('s'))){if(!ME)return gate();if(!has('s'))return servers();const d=await api('/api/apps/'+P.get('s')).catch(()=>null);if(d&&!d.bot)return page('',`<h1>Finish server setup</h1><p>Add the Tidal bot to your Discord server, then reload.</p><a class="btn p" href="${esc(d.invite)}">Add the bot</a>`);return P.get('t')?settings():panel()}
 return landing()}
function gate(){app.innerHTML=nav('')+`<div class="gate"><img src="/logo.png" alt=""><h1>Sign in to Tidal</h1><p class="sub">Use your Discord account to continue.</p><a class="btn p lg" href="${loginUrl()}">${discord()} Sign in with Discord</a></div>`;wire()}
function maint(){app.innerHTML=nav('')+`<div class="gate"><img src="/logo.png" alt=""><h1>Down for maintenance</h1><p class="sub">${esc(CFG.maintenance.message)}</p>${CFG.maintenance.until?`<p class="mu sm" style="margin-top:8px">Expected back around ${new Date(CFG.maintenance.until).toLocaleString()}.</p>`:''}<a class="btn ghost" href="/?status">View status</a></div>`;wire()}
async function doc(n){page('',`<div class="doc" id="d"><p class="mu">Loading…</p></div>`);try{$('#d').innerHTML=md((await api('/api/files/'+n)).text)}catch(e){$('#d').textContent=e.message}}
