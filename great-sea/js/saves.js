'use strict';
/* ===== The Great Sea — saved games: a screen of named games kept in this browser ===== */
const SAVES=(()=>{
 const el=document.createElement('div');el.id='saves';el.hidden=true;document.body.appendChild(el);
 let db=null,list=[],cur=null,msg='',busy=false;try{cur=JSON.parse(localStorage.getItem('great-sea-slot')||'null')}catch(e){}
 const TC=[[24,70,128],[98,150,66],[44,104,54],[140,138,92],[140,136,130],[214,192,138],[92,122,92],[206,214,214],[230,214,162],[58,132,196],[190,226,242]];
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 /* IndexedDB holds far more than ordinary browser storage, which a few large worlds would fill */
 function open(){return new Promise(res=>{if(db)return res(db);try{const r=indexedDB.open('great-sea',1);r.onupgradeneeded=()=>{r.result.createObjectStore('saves',{keyPath:'id'})};r.onsuccess=()=>{db=r.result;res(db)};r.onerror=()=>res(null)}catch(e){res(null)}})}
 function tx(mode,fn){return open().then(d=>new Promise(res=>{if(!d)return res(null);try{const t=d.transaction('saves',mode),s=t.objectStore('saves'),q=fn(s);t.oncomplete=()=>res(q&&q.result!==undefined?q.result:true);t.onerror=t.onabort=()=>res(null)}catch(e){res(null)}}))}
 /* fallback when IndexedDB is refused: ordinary storage, which holds only a few games */
 const lsAll=()=>{const out=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('great-sea-game-')===0)out.push(JSON.parse(localStorage.getItem(k)))}}catch(e){}return out};
 async function all(){const r=await tx('readonly',s=>s.getAll());const a=Array.isArray(r)?r:lsAll();return a.sort((p,q)=>q.when-p.when)}
 async function put(rec){const r=await tx('readwrite',s=>s.put(rec));if(r)return true;try{localStorage.setItem('great-sea-game-'+rec.id,JSON.stringify(rec));return true}catch(e){return false}}
 async function del(id){await tx('readwrite',s=>s.delete(id));try{localStorage.removeItem('great-sea-game-'+id)}catch(e){}}
 function thumb(){try{const c=document.createElement('canvas');c.width=240;c.height=156;const x=c.getContext('2d'),im=x.createImageData(240,156),d=im.data,F=W/240;for(let j=0;j<156;j++)for(let i=0;i<240;i++){const t=type[Math.min(H-1,Math.floor(j*F))*W+Math.floor(i*F)],col=TC[t]||TC[0],o=(j*240+i)*4;d[o]=col[0];d[o+1]=col[1];d[o+2]=col[2];d[o+3]=255}x.putImageData(im,0,0);
   for(const t of towns){x.fillStyle=t.k.color;x.strokeStyle='#fff';x.lineWidth=1;x.beginPath();x.arc(t.x/F,t.y/F,3.2,0,7);x.fill();x.stroke()}return c.toDataURL('image/jpeg',.75)}catch(e){return''}}
 function meta(){let pop=0,top=0;for(const k of kingdoms){if(!k.towns.length)continue;pop+=k.pop||0;top=Math.max(top,k.era)}let all=pop;for(const p of planets)if(p!==curP)all+=planetPop(p);
  const realms=kingdoms.filter(k=>k.towns.length).sort((p,q)=>(q.pop||0)-(p.pop||0)).slice(0,4).map(k=>({n:k.name,c:k.color,g:GOV[k.gov]?GOV[k.gov].n:'',p:Math.round(k.pop||0),t:k.towns.length}));
  let last='';for(let i=major.length-1;i>=0&&!last;i--)if(major[i]&&major[i].m&&!/^Years /.test(major[i].m))last='Year '+Math.floor(major[i].y)+': '+String(major[i].m).slice(0,150);
  return{realms,last,year:Math.floor(year),pop:Math.round(all),peoples:kingdoms.filter(k=>k.towns.length).length,towns:towns.length,era:kingdoms.some(k=>k.towns.length)?ERAS[top].n:'',planet:curP?curP.name:'',planets:planets.filter(p=>p.kind!=='hab').length}}
 function setCur(c){cur=c;try{localStorage.setItem('great-sea-slot',JSON.stringify(c))}catch(e){}}
 async function saveAs(name,id){name=(name||'').trim().slice(0,40);if(!name){msg='Give the game a name first.';return render()}if(busy)return;busy=true;homePlanet();
  const same=list.find(s=>s.name.toLowerCase()===name.toLowerCase());if(!id&&same)id=same.id;
  const rec={id:id||'g'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36),name,when:Date.now(),meta:meta(),thumb:thumb(),data:JSON.stringify(saveState())};
  const ok=await put(rec);busy=false;if(ok){setCur({id:rec.id,name});msg='Saved \u201c'+name+'\u201d at year '+rec.meta.year+'.'}else msg='This browser would not store the game. Its storage may be full: delete an old game and try again.';await refresh()}
 async function load(id){const rec=list.find(s=>s.id===id);if(!rec)return;let o=null;try{o=JSON.parse(rec.data)}catch(e){}
  if(!o||!loadState(o)){msg='That saved game could not be read.';return render()}
  setCur({id:rec.id,name:rec.name});sel=null;selSorc=null;$('intro').hidden=true;if(window.SPACE&&SPACE.st.on)SPACE.close();setSpeed(0);close();if(window.globeOn)GLOBE.open(0,0);
  try{localStorage.setItem('great-sea-save-v2',rec.data)}catch(e){}UI.toast('\u201c'+rec.name+'\u201d is loaded and paused. Press 1\u00d7 to continue.')}
 /* games saved before the table existed: read who lived in them out of the saved world, once, and keep it */
 async function backfill(){for(const r of list){if(!r.meta)r.meta={};if(r.meta.realms)continue;try{const o=JSON.parse(r.data),ks=(o.kingdoms||[]).filter(k=>k.towns&&k.towns.length).sort((p,q)=>(q.pop||0)-(p.pop||0));
    r.meta.realms=ks.slice(0,4).map(k=>({n:k.name,c:k.color,g:GOV[k.gov]?GOV[k.gov].n:'',p:Math.round(k.pop||0),t:k.towns.length}));const mj=o.major||[];r.meta.last='';for(let i=mj.length-1;i>=0&&!r.meta.last;i--)if(mj[i]&&mj[i].m&&!/^Years /.test(mj[i].m))r.meta.last='Year '+Math.floor(mj[i].y)+': '+String(mj[i].m).slice(0,150);await put(r)}catch(e){r.meta.realms=[]}}}
 async function refresh(light){list=await all();await backfill();const box=document.getElementById('svlist');if(light&&box)box.innerHTML=listHTML();else render()}
 function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':new Date(t).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}
 function listHTML(){
  if(!list.length)return'<h3>No saved games yet</h3><div class="sm">Name the game above and press Save. It will appear here with a picture of its world.</div>';
  let h='<h3>'+list.length+' saved game'+(list.length>1?'s':'')+'</h3><table class="svt"><thead><tr><th>Preview</th><th>Game</th><th>Who lives there</th><th>Saved</th><th></th></tr></thead><tbody>';
  for(const s of list){const a=s.meta||{},rs=a.realms||[];
   let who='<span class="tot">'+fmt(a.pop||0)+' people \u00b7 '+(a.peoples||0)+' kingdom'+(a.peoples===1?'':'s')+' \u00b7 '+(a.towns||0)+' town'+(a.towns===1?'':'s')+'</span>';
   for(const r of rs)who+='<span class="rl"><i style="background:'+esc(r.c||'#888')+'"></i><em>'+esc(r.n)+'</em> '+fmt(r.p||0)+(r.g?' \u00b7 '+esc(r.g):'')+'</span>';if((a.peoples||0)>rs.length&&rs.length)who+='<span class="rl more">and '+(a.peoples-rs.length)+' more</span>';
   h+='<tr class="sc'+(cur&&cur.id===s.id?' on':'')+'" data-id="'+s.id+'"><td class="pv">'+(s.thumb?'<img src="'+s.thumb+'" alt="Map of '+esc(s.name)+'">':'<div class="noimg"></div>')+'</td>'
    +'<td class="si"><b>'+esc(s.name)+'</b>'+(cur&&cur.id===s.id?'<span class="now">playing now</span>':'')+'<span>Year '+(a.year||0)+(a.era?' \u00b7 '+esc(a.era):'')+'</span>'+(a.planet?'<span>Planet '+esc(a.planet)+(a.planets>1?' \u00b7 '+a.planets+' planets':'')+'</span>':'')+(a.last?'<span class="lastn">'+esc(a.last)+'</span>':'')+'</td>'
    +'<td class="who">'+who+'</td><td class="wh">'+ago(s.when)+'<span>'+new Date(s.when).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+'</span></td>'
    +'<td class="sb"><button data-a="load" class="pri">Play</button><button data-a="over">Save over</button><button data-a="ren">Rename</button><button data-a="del">Delete</button></td></tr>'}
  return h+'</tbody></table>'}
 function render(){const old=document.getElementById('svn'),keep=old?old.value:null,foc=old&&document.activeElement===old;const m=meta();let h='<div class="svw"><div class="sh"><h2>Saved games</h2><button id="svx">Back to the world \u2715</button></div>';
  h+='<div class="sn"><div><b>'+(cur?'Now playing: '+esc(cur.name):'This game has no name yet')+'</b><span>Year '+m.year+(m.planet?' \u00b7 '+esc(m.planet):'')+' \u00b7 '+fmt(m.pop)+' people \u00b7 '+m.peoples+' kingdom'+(m.peoples===1?'':'s')+(m.era?' \u00b7 '+esc(m.era):'')+'</span></div>'
   +'<div class="sr"><input id="svn" type="text" maxlength="40" placeholder="Name this game" value="'+esc(cur?cur.name:'')+'"><button id="svs" class="pri">'+(cur?'Save':'Save game')+'</button></div>'
   +'<div class="sm">'+(msg?esc(msg):'Type a name and press Save. Saving again under the same name replaces that game; a new name keeps both.')+'</div></div>';
  h+='<div id="svlist">'+listHTML()+'</div>';
  h+='<div class="sm" style="margin-top:14px">Saved games are kept in this browser on this device. They are not copied to your other devices, and clearing the browser\u2019s site data removes them. The game you are playing is still also remembered automatically between visits.</div></div>';el.innerHTML=h;if(keep!==null&&!msg){const n=document.getElementById('svn');n.value=keep;if(foc){n.focus();n.setSelectionRange(keep.length,keep.length)}}}
 function show(){msg='';el.hidden=false;modal=true;render();refresh(true)}
 function close(){el.hidden=true;modal=false}
 el.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='svx')return close();if(b.id==='svs')return saveAs($('svn').value);
  const card=b.closest('.sc');if(!card)return;const id=card.dataset.id,s=list.find(q=>q.id===id);if(!s)return;const a=b.dataset.a;
  if(a==='load')return load(id);
  if(a==='over'){if(b.dataset.sure)return saveAs(s.name,id);b.dataset.sure=1;b.textContent='Replace it?';return}
  if(a==='del'){if(b.dataset.sure){await del(id);if(cur&&cur.id===id)setCur(null);msg='Deleted \u201c'+s.name+'\u201d.';return refresh()}b.dataset.sure=1;b.textContent='Really delete?';return}
  if(a==='ren'){const si=card.querySelector('.si b');if(card.querySelector('.rn'))return;si.innerHTML='<input class="rn" type="text" maxlength="40" value="'+esc(s.name)+'">';const inp=si.querySelector('input');inp.focus();inp.select();
   const done=async()=>{const v=inp.value.trim().slice(0,40);if(v&&v!==s.name){s.name=v;await put(s);if(cur&&cur.id===id)setCur({id,name:v});msg='Renamed to \u201c'+v+'\u201d.'}refresh()};inp.addEventListener('keydown',k=>{k.stopPropagation();if(k.key==='Enter')done();if(k.key==='Escape')refresh()});inp.addEventListener('blur',done)}});
 el.addEventListener('keydown',e=>{e.stopPropagation();if(e.target.id==='svn'&&e.key==='Enter')saveAs(e.target.value);if(e.key==='Escape'&&!e.target.classList.contains('rn'))close()});
 return{show,close,saveAs,load,all,get list(){return list},get cur(){return cur},newGame(){setCur(null)}}})();
$('sbtn').onclick=()=>SAVES.show();
