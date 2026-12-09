// Homepage: plain and friendly. Loaded after landing.js, so this replaces landing().
async function landing(){clearTimers();const P0=pre();
 const cta=P0?`<a class="btn p lg" href="${esc(CFG.invite||'#')}">${discord()} Join our Discord</a><a class="btn ghost lg" href="/discover">Browse servers</a>`
  :ME?`<a class="btn p lg" href="/?servers">Open your dashboard</a><a class="btn ghost lg" href="/discover">Find servers</a>`
  :`<a class="btn p lg" href="${loginUrl()}">${discord()} Sign in with Discord</a><a class="btn ghost lg" href="/discover">Find servers</a>`;
 const F=[['gavel','Punishment logs','Warn, kick, ban and keep BOLOs. Every log has a reason and a name on it.'],['clock','Shifts','Staff press start and end. Tidal keeps the hours and the leaderboard.'],['term','ER:LC commands','Run commands and see players and logs without leaving the panel.'],['file','Applications','Build forms with questions, dates and photos. Review them and send an answer by DM.'],['key','Roles','Make staff roles with exactly the permissions you want, linked to your Discord roles.'],['compass','Discover','List your server so people can find it and ask to join.']];
 const Q=[['Is Tidal free?','Yes. Everything above is free. Premium adds a crown on your server, anticheat, top spot in Discover, Extra+, a CAD and Departments upgrade and panel customization.'],['What happens to my ER:LC key?','It is stored encrypted and only used to talk to ER:LC for your own server.'],['Who can see our logs?','Only your server\'s staff.'],['Do I have to add the bot?','Yes. Adding the Tidal bot to your Discord server is the last step of setup. It lets us DM applicants and give roles.']];
 app.innerHTML=nav('home')+`<main class="hm">
 <section class="hm-top"><div><h1>The #1 ER:LC moderation tool.</h1><p class="hm-lead">Run your staff team from one place: logs, shifts, applications and roles. Tidal Extra and CAD &amp; panels are free. Melonly, but better.</p>
  <div class="hm-cta">${cta}</div>${ME?`<p class="hm-me"><img src="${dav(ME)}" alt=""> Signed in as <b>${esc(ME.username)}</b></p>`:'<p class="hm-me mu">Sign in once with Discord. No password.</p>'}${P0?'<div class="cdown" id="cd"></div>':''}</div></section>
 <section class="hm-sec"><div class="hm-nums" id="st">${['Servers','Staff','Players in game now','Logs written'].map(l=>`<div><b data-n="0">0</b><span>${l}</span></div>`).join('')}</div></section>
 <section class="hm-sec"><h2>What you get</h2><div class="hm-grid">${F.map(([i,t,d])=>`<div class="hm-f">${ic(i,20)}<h3>${t}</h3><p>${d}</p></div>`).join('')}</div></section>
 <section class="hm-sec hm-people"><div><h2>People on Tidal</h2><p class="mu" id="pc">Loading…</p></div><div class="hm-av" id="pa"></div>${ME?'':`<a class="btn ghost" href="${loginUrl()}">${discord(14)} Join them</a>`}</section>
 <section class="hm-sec" id="dsec"><h2>Servers to join</h2><div class="dgrid" id="dr"></div></section>
 <section class="hm-sec hm-faq"><h2>Questions</h2>${Q.map(([q,a])=>`<details class="fq"><summary>${q}${ic('plus',18)}</summary><p>${a}</p></details>`).join('')}</section>
 </main>`+foot();
 wire();if(P0)countdown();
 api('/api/stats').then(s=>{$$('#st b').forEach((b,i)=>{b.dataset.n=[s.servers,s.people,s.players,s.moderations][i];countUp(b)})}).catch(()=>{});
 api('/api/people').then(p=>{$('#pc').textContent=`${num(p.count)} Discord ${p.count===1?'account has':'accounts have'} signed in.`;$('#pa').innerHTML=p.recent.map(u=>`<img src="${dav(u)}" alt="" loading="lazy">`).join('')}).catch(()=>{$('#pc').textContent=''});
 api('/api/discover').then(d=>{const L=d.servers.slice(0,3);if(!L.length)return $('#dsec').remove();$('#dr').innerHTML=L.map(dcard).join('');wireDc($('#dr'))}).catch(()=>$('#dsec')&&$('#dsec').remove())}
