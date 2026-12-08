// Replaces every <select> with a styled menu. The real select stays, so existing code still works.
(()=>{let open=null;
const close=()=>{if(open){open.menu.remove();open.btn.setAttribute('aria-expanded','false');open=null}};
function enhance(sel){if(sel.dataset.nice||sel.multiple)return;sel.dataset.nice=1;
 const btn=document.createElement('button');btn.type='button';btn.className='nsel';btn.setAttribute('aria-haspopup','listbox');btn.setAttribute('aria-expanded','false');
 const label=()=>{const t=sel.selectedOptions[0]?.textContent||'Select';if(btn.textContent!==t)btn.textContent=t;btn.disabled=sel.disabled};
 sel.classList.add('nsel-src');sel.tabIndex=-1;sel.after(btn);label();sel.addEventListener('change',label);sel._label=label;
 btn.onclick=e=>{e.preventDefault();e.stopPropagation();if(open&&open.btn===btn)return close();close();
  const menu=document.createElement('div');menu.className='nmenu';menu.setAttribute('role','listbox');
  [...sel.options].forEach(o=>{const it=document.createElement('button');it.type='button';it.textContent=o.textContent;it.disabled=o.disabled;it.setAttribute('role','option');it.setAttribute('aria-selected',o.selected);
   it.onclick=ev=>{ev.stopPropagation();sel.value=o.value;close();btn.focus();sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));label()};menu.append(it)});
  document.body.append(menu);const r=btn.getBoundingClientRect(),h=menu.offsetHeight;
  menu.style.minWidth=r.width+'px';menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px';
  menu.style.top=(r.bottom+h+8>innerHeight&&r.top>h?r.top-h-6:r.bottom+6)+'px';
  open={menu,btn};btn.setAttribute('aria-expanded','true');(menu.querySelector('[aria-selected=true]')||menu.firstChild)?.focus()}}
const scan=()=>{document.querySelectorAll('select').forEach(s=>s.dataset.nice?s._label?.():enhance(s));if(open&&!open.btn.isConnected)close()};
new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});scan();
addEventListener('click',close);addEventListener('resize',close);addEventListener('scroll',e=>{if(open&&!open.menu.contains(e.target))close()},true);
addEventListener('keydown',e=>{if(!open)return;if(e.key==='Escape'){open.btn.focus();close();e.stopPropagation()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const a=[...open.menu.children],i=a.indexOf(document.activeElement);a[(i+(e.key==='ArrowDown'?1:-1)+a.length)%a.length].focus()}},true);
})();
