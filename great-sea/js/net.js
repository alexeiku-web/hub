'use strict';
/* ===== two players, one universe. One player hosts: their browser runs every planet. The other joins with a room code and sees the same universe;
   every action is sent to the host. The two are rivals. Each kingdom and each planet can belong to one player ("owner": 'h' host, 'g' guest),
   and a player may act only for what is theirs.
   World game: one planet, both build on it. Planetary game: each starts on a blank planet of their own. Both may build more planets. ===== */
const MP=(function(){
 const N={role:null,code:'',mode:'world',home:{h:0,g:0},view:0,shown:0,gview:0,remote:false,conn:null,bc:null,peer:null,up:false,how:'',sentT:{},gT:{},seen:{h:false,g:false},win:''};
 const el=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 N.on=()=>N.role!==null;N.guest=()=>N.role==='guest';N.host=()=>N.role==='host';
 N.me=()=>N.guest()?'g':'h';N.who=()=>N.remote?'g':'h';
 const pBy=id=>planets.find(p=>p.id===id)||null,them=w=>w==='h'?'g':'h',nameOf=w=>w===N.me()?'you':'the other player';
 /* every town in the universe with its owner: [planet, owner, people] */
 function census(){const out=[];for(const p of planets){if(p.kind!=='rocky')continue;
   if(N.guest()){const o=p.raw;if(!o)continue;const km={};for(const k of o.kingdoms)km[k.id]=k.owner||'';for(const t of o.towns)out.push([p,km[t.k]||'',tpop(t)])}
   else{const ts=p===curP?towns:(p.st&&p.st.towns)||[];for(const t of ts)out.push([p,(t.k&&t.k.owner)||'',tpop(t)])}}return out}
 N.score=function(){const s={h:{t:0,p:0,pl:new Set()},g:{t:0,p:0,pl:new Set()}};for(const [p,o,n] of census())if(s[o]){s[o].t++;s[o].p+=n;s[o].pl.add(p.id)}return s};
 /* ---- what a player may do. Checked on the planet that is loaded when the action runs ---- */
 N.check=function(who,tl,wx,wy){const kind=tl.kind;if(kind==='inspect')return'';const free=!!curP&&curP.owner===who,oth=them(who),near=nearestTown(wx,wy),mine=t=>!!t&&t.k.owner===who;
  const enemyHere=near&&near.k.owner===oth&&Math.hypot(near.x-wx,near.y-wy)<(near.rad||6)+8,ownNear=r=>towns.some(t=>t.k.owner===who&&Math.hypot(t.x-wx,t.y-wy)<(t.rad||6)+r);
  if(kind==='gift'||kind==='pact'){if(typeof dipFrom!=='undefined'&&dipFrom&&dipKind===kind)return'';return mine(near)?'':'The '+(kind==='gift'?'gift':'offer')+' must come from one of your own kingdoms. Click one of its settlements first.'}
  if(kind==='mer')return towns.some(t=>t.k.owner===who)?'':'Mer-warriors need one of your own civilizations here to defend.';
  if(kind==='dragon')return towns.some(t=>t.k.owner===who)?'':'A dragon needs one of your own civilizations here to fight for.';
  if(free)return enemyHere?'That ground is held by the other player. You can only take it by war.':'';
  if(kind==='founder'){if(ownNear(64))return'';if(N.mode==='world'&&!kingdoms.some(k=>k.owner===who&&k.towns.length))return enemyHere?'Too close to the other player.':'';return'A founder must land within reach of one of your own towns here.'}
  if(kind==='land'||kind==='ore'||kind==='crop')return ownNear(22)?'':'You can only shape the land around your own towns on this planet.';
  return mine(near)?'':'That is not yours to command. You act only for your own side.'};
 /* a founder joins the nearest kingdom of the same player; otherwise he begins a new one, which becomes that player's */
 N.founderK=function(wx,wy){const who=N.who();let b=null,bd=70;for(const t of towns){if(t.k.owner!==who)continue;const d=Math.hypot(t.x-wx,t.y-wy);if(d<bd){bd=d;b=t.k}}return b};
 N.founded=function(k){if(N.on()&&k&&!k.owner){k.owner=N.who();N.seen[k.owner]=true;render()}};
 /* ---- wire ---- */
 const VER=4;
 function send(o){let s;try{s=JSON.stringify(o)}catch(e){console.warn(e);if(!N.sendErr){N.sendErr=1;say('A copy of the world could not be sent to the other player ('+String(e.message).slice(0,60)+').')}return}try{if(N.conn&&N.conn.open)N.conn.send(s);else if(N.bc&&N.how==='local')N.bc.postMessage(s)}catch(e){console.warn(e)}}
 N.send=send;
 function recv(s){N.lastMsg=performance.now();let m;try{m=typeof s==='string'?JSON.parse(s):s}catch(e){return}if(!m||!m.t)return;try{if(N.host())hostMsg(m);else if(N.guest())guestMsg(m)}catch(e){console.warn(e)}}
 function loadPeer(cb){if(window.Peer)return cb(true);const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';sc.onload=()=>cb(!!window.Peer);sc.onerror=()=>cb(false);document.head.appendChild(sc)}
 function say(t){N.msg=t;render()}
 /* run something on a planet that may not be the one on screen */
 function onPlanet(p,fn,write){if(!p||p.kind!=='rocky')return;if(p===curP){fn();return}const act=curP;stashWorld(act);loadWorld(p);curP=p;try{fn()}finally{if(write){stashWorld(p);p.tt=-9}loadWorld(act);curP=act}}
 /* ---- hosting ---- */
 N.hostGame=function(mode){if(N.on())return;homePlanet();N.role='host';N.mode=mode==='planet'?'planet':'world';N.code=Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random()*23)]).join('');
  N.home={h:0,g:0};N.up=false;N.win='';N.seen={h:false,g:false};N.sentT={};askGov=false;for(const p of planets)delete p.owner;for(const k of kingdoms)delete k.owner;
  if(N.mode==='planet'){let x0=0;for(const p of planets)x0=Math.max(x0,p.x+60*(p.size||1));const mk=(who,i)=>{const p=addPlanet('rocky',x0+420+i*400,i?180:-120,1,100);p.st=null;p.tt=-9;p.owner=who;N.home[who]=p.id;return p};
   const A=mk('h',0);mk('g',1);try{SPACE.visit(A)}catch(e){console.warn(e)}}
  try{N.bc=new BroadcastChannel('great-sea-room-'+N.code);N.bc.onmessage=e=>{if(!N.conn)N.how='local';recv(e.data)}}catch(e){}
  loadPeer(ok=>{if(!ok||!N.host()){if(N.host())say('This page cannot reach the connection service, so only another window on this same device can join.');return}
   try{N.peer=new Peer('greatsea-'+N.code);N.peer.on('connection',c=>{N.conn=c;N.how='net';c.on('data',recv);c.on('close',()=>{N.up=false;N.conn=null;say('The other player has left.')})});N.peer.on('error',e=>say('Connection service: '+(e&&e.type||e)))}catch(e){say('Could not start hosting across devices.')}});
  N.timer=setInterval(tick,200);N.n=0;say(N.mode==='planet'?'Planetary game. You have a blank planet of your own, and one is waiting for the other player. Give them the room code.':'World game. Waiting for the other player. Give them the room code.')};
 function meta(p){return{id:p.id,name:p.name,kind:p.kind,x:p.x,y:p.y,size:p.size,water:p.water,hue:p.hue,ring:p.ring,seed:p.seed,owner:p.owner||'',home:!!p.home,parent:p.parent,pop:p.kind==='hab'?p.pop:Math.round(planetPop(p)),cap:p.cap,orb:p.orb,ang:p.ang,col:p.col,kn:p.kn,kid:p.kid}}
 function saveOf(p){let o=null;onPlanet(p,()=>{o=saveOne()},false);if(o){delete o.cam;o.major=o.major.slice(-120);o.minor=o.minor.slice(-30)}return o}
 function full(){winCheck();const pl=planets.map(p=>{const m=meta(p);if(p.kind==='rocky'){const o=saveOf(p);if(o){const key=o.type+'|'+o.dep;if(N.sentT[p.id]===key){o.type=null;o.dep=null}else N.sentT[p.id]=key;m.o=o}}return m});
  return{t:'snap',v:VER,mode:N.mode,home:N.home,pl,cur:curP?curP.id:0,missions:missions.map(m=>({...m})),star:{...star},speed,win:N.win}}
 /* what moves: armies, people, beasts and battles, sent five times a second without touching the heavy save */
 function lite(a){const o={};for(const key in a){const v=a[key];if(v&&typeof v==='object'){if(key==='k'||key==='home'||key==='target'||key==='town'||key==='battle'||key==='f'||key==='army'||key==='hunt'||key==='prev'||key==='path')continue;try{if(JSON.stringify(v).length<400)o[key]=v}catch(e){}}else if(v!==undefined&&typeof v!=='function')o[key]=v}return o}
 function movers(){const kid=k=>k?k.id:0,tid=t=>t?t.id:0;N.aid=N.aid||0;for(const a of agents)if(!a.nid)a.nid=++N.aid;
  return{year,armies:armies.filter(a=>!a.dead).map(a=>{const o=lite(a);o.k=kid(a.k);o.home=tid(a.home);o.target=tid(a.target);o.battle=a.battle?a.battle.id:0;return o}),
   agents:agents.filter(a=>!a.dead).map(a=>{const o=lite(a);o.k=kid(a.k);o.town=tid(a.town);return o}),
   battles:battles.map(b=>({id:b.id,town:tid(b.town),field:!!b.field,name:b.name,x:b.x,y:b.y,t:b.t,n:b.n,fa:b.fa,fd:b.fd,seed:b.seed,att:b.att.map(a=>a.id),def:b.def.map(a=>a.id)}))}}
 function fast(){const p=pBy(N.gview);if(!p||p.kind!=='rocky')return null;let o=null;onPlanet(p,()=>{o=movers()},false);return o?{t:'fast',pid:p.id,...o,speed}:null}
 /* the whole of the planet the guest is looking at: towns, kingdoms, chronicle, and the land only when it has changed */
 function world(){const p=pBy(N.gview);if(!p||p.kind!=='rocky')return null;const o=saveOf(p);if(!o)return null;let mv=null;onPlanet(p,()=>{mv=movers()},false);const key=o.type+'|'+o.dep;if(N.sentT[p.id]===key){o.type=null;o.dep=null}else N.sentT[p.id]=key;o.armies=[];o.agents=[];
  return{t:'world',pid:p.id,o,mv,pop:Math.round(planetPop(p)),speed}}
 function tick(){if(!N.host()||!N.up)return;N.n++;if(N.n%5===0){const w=N.win;winCheck();if(N.win!==w){send(full());return}}const dc=N.conn&&N.conn.dataChannel,buf=dc?dc.bufferedAmount||0:0;if(buf>1500000)return;let m;if(N.n%40===0)m=full();else if(N.n%12===0||(N.dirtyW&&N.n%2===0)){N.dirtyW=false;m=world()}else if(buf<200000)m=fast(); /* on a slow link, skip the small updates rather than let them queue up */if(m)send(m)}
 function winCheck(){if(N.win)return;const s=N.score();if(s.h.t)N.seen.h=true;if(s.g.t)N.seen.g=true;if(!(N.seen.h&&N.seen.g))return;const w=!s.g.t?'h':!s.h.t?'g':'';if(!w)return;N.win=w;
  note(null,(w==='h'?'The host':'The guest')+' has won: no town anywhere is left to the other side.',true);UI.toast(w===N.me()?'You have won the game':'The other player has won the game');say(w===N.me()?'You have won: every town of the other side is gone.':'The other player has won: none of your towns is left.')}
 function hostMsg(m){
  if(m.t==='hello'){if(m.v!==VER){const t='You two are on different versions of the game. Both of you should reload the page, then start a new room.';say(t);send({t:'msg',text:t})}if(N.up){N.sentT={};send(full());const w=world();if(w)send(w);return} /* the guest asking again after a gap: send everything afresh */N.up=true;N.sentT={};N.gview=N.home.g||(curP?curP.id:0);send(full());say('The other player has joined.');UI.toast('The other player has joined');return}
  if(m.t==='view'){if(pBy(m.id))N.gview=m.id;const f=world();if(f)send(f);return}
  if(m.t==='pick'){onPlanet(pBy(m.pid),()=>{const K=kingdoms.find(k=>k.id===m.id&&k.towns.length);if(K&&!K.owner){K.owner='g';N.seen.g=true}},true);send(full());render();return}
  if(m.t==='planet'){N.remote=true;try{const np=addPlanet(m.kind==='gas'?'gas':'rocky',+m.x||0,+m.y||0,+m.size||1,+m.water);np.owner='g';send({t:'msg',text:'The planet '+np.name+' appears. It is yours to shape.'})}catch(e){console.warn(e)}N.remote=false;send(full());return}
  if(m.t==='bye'){N.up=false;say('The other player has left.');return}
  if(m.t==='act'){const p=pBy(m.pid);if(!p)return;const keepT=tool,keepB=brush,keepS=el('status').textContent;let out=keepS;N.remote=true;
   try{onPlanet(p,()=>{tool=m.tool;brush=m.brush||brush;if(m.a==='paint')paintAt(m.wx,m.wy);else actDown(0,0,m.wx,m.wy);out=el('status').textContent},true)}catch(e){console.warn(e)}
   tool=keepT;brush=keepB;N.remote=false;if(out!==keepS&&m.a!=='paint')send({t:'msg',text:out});status(keepS);if(m.a!=='paint'){N.gview=p.id;const f=world();if(f)send(f)}else N.dirtyW=true;return}}
 /* ---- joining ---- */
 N.join=function(code){if(N.on())return;code=String(code||'').trim().toUpperCase();if(code.length<4){say('Type the four-letter room code.');return}
  try{saveLocal()}catch(e){}N.role='guest';N.code=code;N.up=false;N.home={h:0,g:0};N.view=0;N.shown=0;N.gT={};N.win='';askGov=false;
  try{N.bc=new BroadcastChannel('great-sea-room-'+code);N.bc.onmessage=e=>{if(!N.conn)N.how='local';recv(e.data)};N.how='local';N.bc.postMessage(JSON.stringify({t:'hello',v:VER}))}catch(e){}
  loadPeer(ok=>{if(!ok||!N.guest()||N.up)return;try{N.peer=new Peer();N.peer.on('open',()=>{if(N.up)return;const c=N.peer.connect('greatsea-'+code,{reliable:true});c.on('open',()=>{if(N.up&&N.how==='local')return;N.conn=c;N.how='net';c.send(JSON.stringify({t:'hello',v:VER}))});c.on('data',recv);c.on('close',()=>{say('The host has closed the game.');N.up=false})});N.peer.on('error',e=>{if(!N.up)say('Could not find that room. Check the code, and that the host is still waiting.')})}catch(e){}});
  quiet(0);say('Looking for room '+code+'\u2026')};
 function quiet(v){speed=v;lamp(N.guest()&&N.hostSpeed!==undefined?N.hostSpeed:v)}
 /* the guest never runs the world itself, but its speed buttons show what the host has set */
 function lamp(v){if(N.lampV===v)return;N.lampV=v;document.querySelectorAll('.sp').forEach(x=>x.classList.toggle('on',+x.dataset.s===v))}
 function light(){townMask.fill(0);for(const q of towns){const cx=Math.floor(q.x),cy=Math.floor(q.y);for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=cx+dx,yy=cy+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H&&dx*dx+dy*dy<=7)townMask[yy*W+xx]=1}scanTown(q)}}
 /* the guest puts one planet on screen from the copy the host last sent */
 function show(id,force){const q=pBy(id);if(!q||!q.raw)return false;const s=typeof sel!=='undefined'?sel:null,sw=N.shown!==id;curP=q;N.view=id;if(!loadOne(q.raw))return false;
  if(force||sw||q.fresh){q.fresh=false;N.shown=id;afterLoad();if(sw){sel=null;selSorc=null}}else{light();if(s)sel=s}return true}
 /* ---- the guest's screen is updated in place: nothing is torn down and rebuilt, so nothing flickers ---- */
 function patchLand(nt,nd){let x0=W,y0=H,x1=-1,y1=-1;const n=W*H;for(let i=0;i<n;i++)if(type[i]!==nt[i]||dep[i]!==nd[i]){type[i]=nt[i];dep[i]=nd[i];const x=i%W,y=(i/W)|0;elev[i]=type[i]&&type[i]<FRESH?elevFor(x,y,type[i]):0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return;x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(W-1,x1+3);y1=Math.min(H-1,y1+3);smoothElev(x0,y0,x1,y1);markDirty(x0,y0,x1,y1);terrV++;routeV++;fieldCache.clear();contDone=false}
 function merge(list,inc,key,make,upd){const old=new Map;for(const q of list)old.set(q[key],q);list.length=0;for(const d of inc){let q=old.get(d[key]);if(q)upd(q,d);else q=make(d);if(q)list.push(q)}}
 const GONE=['fleet','ship','why','raid','revenge','pack','cool','fight','told','flee','mv','hx','hy'];
 function glide(q,d){const x=q.x,y=q.y;for(const g of GONE)if(!(g in d))delete q[g];Object.assign(q,d);q.nx=d.x;q.ny=d.y;if((x-d.x)**2+(y-d.y)**2<144){q.x=x;q.y=y}}
 function applyMovers(m){if(!m)return;year=m.year;const km=new Map,tm=new Map;for(const k of kingdoms)km.set(k.id,k);for(const t of towns)tm.set(t.id,t);
  const fa=d=>{d.k=km.get(d.k)||null;d.home=tm.get(d.home)||null;d.target=tm.get(d.target)||null;d.bid=d.battle;d.battle=null;return d};
  merge(armies,m.armies.filter(a=>!a.k||km.has(a.k)).map(fa),'id',d=>{d.nx=d.x;d.ny=d.y;return d},glide);
  const fg=d=>{d.k=km.get(d.k)||null;d.town=tm.get(d.town)||null;return d};
  merge(agents,m.agents.map(fg),'nid',d=>{d.nx=d.x;d.ny=d.y;return d},glide);
  const am=new Map;for(const a of armies)am.set(a.id,a);
  merge(battles,m.battles||[],'id',d=>({...d}),(q,d)=>Object.assign(q,d));for(const b of battles){b.town=typeof b.town==='object'?b.town:tm.get(b.town)||null;b.att=b.att.map(a=>typeof a==='object'?a:am.get(a)).filter(Boolean);b.def=b.def.map(a=>typeof a==='object'?a:am.get(a)).filter(Boolean);for(const a of b.att.concat(b.def)){a.battle=b;a.x=a.nx;a.y=a.ny}}}
 function applyWorld(o){let scan=false;year=o.year;if(o.idc)idc=o.idc;major.length=minor.length=0;for(const e of o.major||[])major.push(e);for(const e of o.minor||[])minor.push(e);if(o.conts&&o.conts.length!==continents.length){continents=o.conts.slice();contDone=false}
  merge(kingdoms,o.kingdoms,'id',k=>({...k,cult:CULT[k.cult]||CULT[0],towns:[],capital:null,choosing:false}),(q,k)=>{Object.assign(q,k,{cult:CULT[k.cult]||CULT[0],towns:[],capital:null,choosing:false})});
  const km=new Map;for(const k of kingdoms)km.set(k.id,k);const n0=towns.length;
  merge(towns,o.towns,'id',t=>{const k=km.get(t.k);if(!k)return null;scan=true;return{...t,k,amb:[],pv:null,drawList:null,drawN:-1,ores:[]}},
   (q,t)=>{const k=km.get(t.k)||q.k,r=q.rad,x=q.x,y=q.y,keep={amb:q.amb,pv:q.pv,drawList:q.drawList,drawN:q.drawN,ores:q.ores};Object.assign(q,t,keep,{k});if(r!==q.rad||x!==q.x||y!==q.y){scan=true;q.drawN=-1}});
  if(towns.length!==n0)scan=true;const tm=new Map;for(const t of towns){tm.set(t.id,t);t.k.towns.push(t)}
  for(const k of o.kingdoms){const q=km.get(k.id);if(q)q.capital=tm.get(k.capital)||q.towns[0]||null}for(let i=kingdoms.length-1;i>=0;i--)if(!kingdoms[i].towns.length)kingdoms.splice(i,1);
  if(typeof sel!=='undefined'&&sel&&sel.id&&!tm.has(sel.id)&&!km.has(sel.id))sel=null;if(scan)light()}
 /* one planet's fresh copy from the host: patched onto the screen if it is the one in view, kept for later if not */
 function take(q,o,mv,pop){const c=N.gT[q.id];let land=false;if(!q.st)q.st={type:new Uint8Array(W*H),dep:new Uint8Array(W*H),mask:new Uint8Array(W*H)};
  if(!o.type){if(!c)return;o.type=c.t;o.dep=c.d}else if(!c||c.t!==o.type||c.d!==o.dep){N.gT[q.id]={t:o.type,d:o.dep};unb64(o.type,q.st.type);unb64(o.dep,q.st.dep);q.tt=-9;land=true}
  if(mv){o.armies=mv.armies;o.agents=mv.agents;o.year=mv.year}q.raw=o;if(pop!==undefined)q.st.pop=pop;q.st.towns=o.towns;q.st.kingdoms=o.kingdoms;
  if(q.id!==N.view)return;if(N.shown!==q.id){show(q.id,true);if(mv)applyMovers(JSON.parse(JSON.stringify(mv)));return}
  if(land)q.pendT=true;try{applyWorld(o);if(mv)applyMovers(JSON.parse(JSON.stringify(mv)))}catch(e){console.warn(e);show(q.id,true)}}
 let lastF=0;function frame(ts){requestAnimationFrame(frame);if(!N.guest()||!N.up){lastF=ts;return}
  {const now=performance.now(),gap=now-(N.lastMsg||now);if(gap>4000&&now-(N.nag||0)>4000){N.nag=now;N.stale=true;status('Nothing has arrived from the host for '+Math.round(gap/1000)+' seconds. Their game may be in a background tab, or the connection has dropped. Trying again\u2026');send({t:'hello',v:VER})}else if(gap<1500&&N.stale){N.stale=false;status('Back in step with the host.')}}const dt=Math.min(.1,(ts-lastF)/1000||0);lastF=ts;const f=1-Math.exp(-dt*7);
  const q=pBy(N.view);if(q&&q.pendT&&q.st&&N.shown===q.id&&performance.now()-(N.paintT||0)>700){q.pendT=false;try{patchLand(q.st.type,q.st.dep)}catch(e){console.warn(e)}}
  for(const L of [armies,agents])for(const a of L){if(a.nx===undefined||a.battle)continue;const dx=a.nx-a.x,dy=a.ny-a.y;if(dx*dx+dy*dy<1e-4){a.mv=0;continue}a.x+=dx*f;a.y+=dy*f;a.mv=1;if(Math.abs(dx)>.02)a.dir=dx<0?-1:1}}
 requestAnimationFrame(frame);
 N.painted=function(){N.paintT=performance.now()};
 N.viewPlanet=function(p){if(!p||p.kind!=='rocky')return;send({t:'view',id:p.id});show(p.id,true);render()};
 function guestMsg(m){
  if(m.t==='snap'){if(m.v!==VER&&!N.verTold){N.verTold=1;say('The host is on a different version of the game. Both of you should reload the page, then start a new room.')}const first=!N.up;N.up=true;N.mode=m.mode;N.home=m.home;N.win=m.win||'';if(m.star)star={...star,...m.star};const ids=new Set;N.todo=[];
   for(const pl of m.pl){ids.add(pl.id);let q=pBy(pl.id);if(!q){q={id:pl.id,st:null};planets.push(q)}const o=pl.o;delete pl.o;Object.assign(q,pl);q.tt=q.tt===undefined?-9:q.tt;
    if(o)N.todo.push([q,o,pl.pop])}
   for(let i=planets.length-1;i>=0;i--)if(!ids.has(planets[i].id))planets.splice(i,1);missions.length=0;for(const x of m.missions||[])missions.push(x);
   if(!N.view||!pBy(N.view)||!pBy(N.view).raw){N.view=(N.mode==='planet'&&N.home.g)||m.cur;send({t:'view',id:N.view})}for(const [q,o,pop] of N.todo)take(q,o,null,pop);N.todo=[];if(N.shown!==N.view)show(N.view,true);quiet(0);N.hostSpeed=m.speed;lamp(m.speed);
   if(first){el('intro').hidden=true;say(N.mode==='planet'?'You are in. This blank planet is yours: draw land, then place a founder.':'You are in. Take a kingdom below, or place a founder to begin your own.')}
   else if(N.win&&!N.told){N.told=1;say(N.win==='g'?'You have won: every town of the other side is gone.':'The other player has won: none of your towns is left.')}else render();return}
  if(m.t==='fast'){const q=pBy(m.pid);if(!q||!q.raw)return;N.hostSpeed=m.speed;lamp(m.speed);if(m.pid===N.view&&N.shown===m.pid){try{applyMovers(m)}catch(e){console.warn(e)}}return}
  if(m.t==='world'){const q=pBy(m.pid);if(!q)return;N.hostSpeed=m.speed;lamp(m.speed);take(q,m.o,m.mv,m.pop);render();return}
  if(m.t==='msg'){status(m.text);return}
  if(m.t==='bye'){say('The host has closed the game.');N.up=false;return}}
 N.act=function(a,wx,wy){send({t:'act',a,pid:N.view,tool:{kind:tool.kind,v:tool.v},brush,wx,wy})};
 N.pick=function(id){if(N.guest()){send({t:'pick',id,pid:N.view});return}const K=kingdoms.find(k=>k.id===id&&k.towns.length);if(K&&!K.owner){K.owner='h';N.seen.h=true}if(N.up)send(full());render()};
 N.askPlanet=function(kind,x,y,size,water){send({t:'planet',kind,x,y,size,water})};
 N.leave=function(){const was=N.role;try{send({t:'bye'})}catch(e){}clearInterval(N.timer);try{N.conn&&N.conn.close()}catch(e){}try{N.peer&&N.peer.destroy()}catch(e){}try{N.bc&&N.bc.close()}catch(e){}
  N.role=null;N.conn=N.peer=N.bc=null;N.up=false;if(was==='guest'){location.reload();return}say('You have left the two-player game. Your universe is still here.')};
 /* the guest never runs the universe: changing planet just shows the host's copy; the host tags what each player builds */
 const _sw=switchPlanet;switchPlanet=function(p){if(N.guest()){N.viewPlanet(p);return}return _sw(p)};
 const _ap=addPlanet;addPlanet=function(){const p=_ap.apply(null,arguments);if(N.host()&&p&&!p.owner)p.owner=N.who();return p};
 /* ---- the panel ---- */
 function render(){const p=el('net');if(!p||p.hidden)return;let h='<div class="nw"><div class="nh"><h2>Two players</h2><button id="netx">Close \u2715</button></div>';
  if(!N.on()){h+='<p>Two people, two devices, one universe. One of you hosts; the other joins with a room code. You are rivals, and each of you can act only for your own side.</p>'
    +'<h3>Host</h3><button class="nk" data-host="world"><b>World game</b> <span>One planet. You both build civilizations on the world you have open now.</span></button><button class="nk" data-host="planet"><b>Planetary game</b> <span>Each of you starts on a blank planet of your own. Whoever ends up holding both wins.</span></button>'
    +'<h3>Join</h3><div class="nrow"><input id="netcode" maxlength="4" placeholder="CODE" autocomplete="off"><button id="netjoin">Join a game</button></div>'
    +'<p class="nsm">Hosting keeps the universe you have open; a planetary game adds two new planets to it. Joining leaves your own universe untouched; it comes back when you leave.</p>'}
  else{const me=N.me(),sc=N.score(),hp=pBy(N.home[me]);h+='<p>'+(N.host()?'You are hosting. Room code: <b class="ncode">'+N.code+'</b>':'You have joined room <b class="ncode">'+N.code+'</b>')+' \u00b7 '+(N.up?'<span class="ok">connected</span>':'<span class="wait">waiting</span>')+'<br>'+(N.mode==='planet'?'Planetary game'+(hp?' \u00b7 your planet is <b>'+esc(hp.name)+'</b>':''):'World game')+'</p>';
   if(N.win)h+='<p class="nmsg"><b>'+(N.win===me?'You have won.':'The other player has won.')+'</b></p>';
   h+='<h3>The score</h3><p>You: '+sc[me].t+' towns, '+fmt(sc[me].p)+' people, on '+sc[me].pl.size+' planet'+(sc[me].pl.size===1?'':'s')+'<br>Other player: '+sc[them(me)].t+' towns, '+fmt(sc[them(me)].p)+' people, on '+sc[them(me)].pl.size+' planet'+(sc[them(me)].pl.size===1?'':'s')+'</p>';
   const free=kingdoms.filter(k=>k.towns.length&&!k.rogue&&!k.owner).sort((a,b)=>(b.pop||0)-(a.pop||0));
   if(free.length&&(N.host()||N.up)){h+='<h3>Kingdoms here with no player</h3>';for(const k of free.slice(0,8))h+='<button class="nk" data-k="'+k.id+'"><i style="background:'+k.color+'"></i>'+esc(k.name)+' <span>'+fmt(k.pop||0)+' people \u00b7 '+k.towns.length+' towns \u00b7 take it</span></button>'}
   const mine=kingdoms.filter(k=>k.towns.length&&k.owner===me).map(k=>esc(k.name)),theirs=kingdoms.filter(k=>k.towns.length&&k.owner===them(me)).map(k=>esc(k.name));
   h+='<h3>On this planet'+(curP?', '+esc(curP.name):'')+'</h3><p class="nsm">'+(curP&&curP.owner?'This planet is '+(curP.owner===me?'yours':'the other player\u2019s')+'. ':'')+'Yours: '+(mine.join(', ')||'nothing yet')+'. The other player\u2019s: '+(theirs.join(', ')||'nothing yet')+'.</p>';
   h+='<h3>Rules</h3><p class="nsm">On a planet that is yours (your starting planet, or one you build in Space) you may shape any land and place anyone. Elsewhere you act only at your own towns. A founder with no kingdom of yours nearby begins a new one. You take the other side\u2019s towns only by war, and the game is won when they have none left anywhere. Open the Globe and zoom out to reach Space, where either of you can add planets.'+(N.guest()?' Only the host sets the speed.':'')+'</p><div class="nrow"><button id="netleave">Leave the game</button></div>'}
  if(N.msg)h+='<p class="nmsg">'+esc(N.msg)+'</p>';p.innerHTML=h+'</div>'}
 N.render=render;N.show=function(){el('net').hidden=false;render()};
 document.addEventListener('click',e=>{const b=e.target.closest('#nbtn,#netx,#netjoin,#netleave,.nk');if(!b)return;
  if(b.id==='nbtn')N.show();else if(b.id==='netx')el('net').hidden=true;else if(b.dataset.host)N.hostGame(b.dataset.host);else if(b.id==='netjoin')N.join(el('netcode').value);else if(b.id==='netleave')N.leave();else if(b.dataset.k)N.pick(+b.dataset.k)});
 setInterval(()=>{if(N.on())render()},3000);
 return N})();
