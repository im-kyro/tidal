// Backgrounds for the mod panel and server pages only (body.sv)
const THEMES=[['tidal','Tidal'],['custom','Custom'],['globs','Globs'],['water','Water']];
let FXT=null;
function fxApply(theme){FXT=theme||null;const b=document.body;let w=localStorage.getItem('tidal.bg')||'tidal';if(w==='custom'&&!FXT)w='tidal';
 b.classList.add('sv');b.dataset.bg=w;let e=document.getElementById('bgfx');if(!e){e=document.createElement('div');e.id='bgfx';e.setAttribute('aria-hidden','true');b.prepend(e)}
 e.innerHTML=w==='globs'?fxGlobs():w==='water'?'<p></p>'+[0,1,2,3,4,5].map(i=>`<u style="--i:${i}"></u>`).join(''):'';
 e.style.cssText=w==='custom'&&FXT?`--dim:${(FXT.dim??50)/100};${FXT.image?`background-image:url("${FXT.image}")`:''}`:'';
 b.style.setProperty('--ac',w==='custom'&&FXT&&FXT.color?FXT.color:'')}
function fxOff(){const b=document.body;b.classList.remove('sv');delete b.dataset.bg;b.style.removeProperty('--ac');const e=document.getElementById('bgfx');if(e)e.remove()}
function fxCycle(){const l=THEMES.map(x=>x[0]).filter(k=>k!=='custom'||FXT),c=document.body.dataset.bg,n=l[(l.indexOf(c)+1)%l.length];localStorage.setItem('tidal.bg',n);fxApply(FXT);toast('Background: '+THEMES.find(x=>x[0]===n)[1])}
function fxBlock(s){const cur=document.body.dataset.bg,adm=s.role==='admin'&&s.premium,t=s.theme||{};
 return blk('Background','Only changes how the mod panel and server pages look for you',`<div class="thms">${THEMES.filter(x=>x[0]!=='custom'||s.theme).map(([k,l])=>`<button class="thm ${k===cur?'on':''}" data-bg="${k}"><span class="pv ${k}"></span>${l}</button>`).join('')}</div>`
  +(adm?`<div class="cust"><b>Custom theme</b><p class="mu sm">Premium. Everyone on your server can pick it.</p><div class="line"><label class="l" for="tc">Accent color</label><input type="color" id="tc" value="${t.color||'#6cb6ec'}"></div><div class="line"><label class="l" for="td">Image dimming</label><input type="range" id="td" min="0" max="90" value="${t.dim??50}"></div><div class="line"><label class="btn ghost xs">Upload image<input type="file" id="ti" accept="image/*" hidden></label><button class="btn p xs" id="tsv">Save custom theme</button><button class="btn dz xs" id="trm">Remove</button></div></div>`:''),'<span>Your choice is saved in this browser.</span>',0)}
function fxWire(s,patch,redo){document.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{localStorage.setItem('tidal.bg',b.dataset.bg);fxApply(s.theme);document.querySelectorAll('[data-bg]').forEach(x=>x.classList.toggle('on',x===b))});
 let img=(s.theme||{}).image||'';const f=document.getElementById('ti');if(!f)return;
 f.onchange=async e=>{try{const x=await shrink(e.target.files[0]);if(x.length>200000)return toast('That image is too detailed','bad');img=x;toast('Image ready. Save to apply.')}catch{toast('That image could not be read','bad')}};
 document.getElementById('tsv').onclick=async()=>{if(await patch({theme:{color:document.getElementById('tc').value,dim:document.getElementById('td').value,image:img}},'Custom theme saved'))redo()};
 document.getElementById('trm').onclick=async()=>{if(await patch({theme:null},'Custom theme removed'))redo()}}

// new random globs on every load
function fxGlobs(){const C=['#ff6bb5','#8b6cf0','#4fa8e8','#2fc7a0','#ffb347','#ff7a7a','#5ee6e0'],r=(a,b)=>a+Math.random()*(b-a);
 return Array.from({length:r(7,11)|0},()=>{const c=C[Math.random()*C.length|0],s=r(14,38);return`<i style="--c:${c};width:${s}vmax;height:${s*r(.7,1.2)}vmax;left:${r(-8,92)}%;top:${r(-8,88)}%;animation-duration:${r(16,34)}s,${r(7,14)}s;animation-delay:-${r(0,20)}s"></i>`}).join('')}
