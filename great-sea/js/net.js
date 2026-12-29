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
  if(free)return enemyHere?'That ground is held by the other player. You can only take it by war.':'';
  if(kind==='founder'){if(ownNear(64))return'';if(N.mode==='world'&&!kingdoms.some(k=>k.owner===who&&k.towns.length))return enemyHere?'Too close to the other player.':'';return'A founder must land within reach of one of your own towns here.'}
  if(kind==='land'||kind==='ore'||kind==='crop')return ownNear(22)?'':'You can only shape the land around your own towns on this planet.';
  return mine(near)?'':'That is not yours to command. You act only for your own side.'};
 /* a founder joins the nearest kingdom of the same player; otherwise he begins a new one, which becomes that player's */
 N.founderK=function(wx,wy){const who=N.who();let b=null,bd=70;for(const t of towns){if(t.k.owner!==who)continue;const d=Math.hypot(t.x-wx,t.y-wy);if(d<bd){bd=d;b=t.k}}return b};
 N.founded=function(k){if(N.on()&&k&&!k.owner){k.owner=N.who();N.seen[k.owner]=true;render()}};
 /* ---- wire ---- */
 function send(o){const s=JSON.stringify(o);try{if(N.conn&&N.conn.open)N.conn.send(s);else if(N.bc&&N.how==='local')N.bc.postMessage(s)}catch(e){console.warn(e)}}
 N.send=send;
 function recv(s){let m;try{m=typeof s==='string'?JSON.parse(s):s}catch(e){return}if(!m||!m.t)return;try{if(N.host())hostMsg(m);else if(N.guest())guestMsg(m)}catch(e){console.warn(e)}}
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
  N.timer=setInterval(tick,600);N.n=0;say(N.mode==='planet'?'Planetary game. You have a blank planet of your own, and one is waiting for the other player. Give them the room code.':'World game. Waiting for the other player. Give them the room code.')};
 function meta(p){return{id:p.id,name:p.name,kind:p.kind,x:p.x,y:p.y,size:p.size,water:p.water,hue:p.hue,ring:p.ring,seed:p.seed,owner:p.owner||'',home:!!p.home,parent:p.parent,pop:p.kind==='hab'?p.pop:Math.round(planetPop(p)),cap:p.cap,orb:p.orb,ang:p.ang,col:p.col,kn:p.kn,kid:p.kid}}
 function saveOf(p){let o=null;onPlanet(p,()=>{o=saveOne()},false);if(o){delete o.cam;o.major=o.major.slice(-120);o.minor=o.minor.slice(-30)}return o}
 function full(){winCheck();const pl=planets.map(p=>{const m=meta(p);if(p.kind==='rocky'){const o=saveOf(p);if(o){const key=o.type+'|'+o.dep;if(N.sentT[p.id]===key){o.type=null;o.dep=null}else N.sentT[p.id]=key;m.o=o}}return m});
  return{t:'snap',mode:N.mode,home:N.home,pl,cur:curP?curP.id:0,missions:missions.map(m=>({...m})),star:{...star},speed,win:N.win}}
 function fast(){const p=pBy(N.gview);if(!p||p.kind!=='rocky')return null;const o=saveOf(p);return o?{t:'fast',pid:p.id,year:o.year,armies:o.armies,agents:o.agents,speed}:null}
 function tick(){if(!N.host()||!N.up)return;N.n++;const m=N.n%5===0?full():fast();if(m)send(m)}
 function winCheck(){if(N.win)return;const s=N.score();if(s.h.t)N.seen.h=true;if(s.g.t)N.seen.g=true;if(!(N.seen.h&&N.seen.g))return;const w=!s.g.t?'h':!s.h.t?'g':'';if(!w)return;N.win=w;
  note(null,(w==='h'?'The host':'The guest')+' has won: no town anywhere is left to the other side.',true);UI.toast(w===N.me()?'You have won the game':'The other player has won the game');say(w===N.me()?'You have won: every town of the other side is gone.':'The other player has won: none of your towns is left.')}
 function hostMsg(m){
  if(m.t==='hello'){N.up=true;N.sentT={};N.gview=N.home.g||(curP?curP.id:0);send(full());say('The other player has joined.');UI.toast('The other player has joined');return}
  if(m.t==='view'){if(pBy(m.id))N.gview=m.id;const f=fast();if(f)send(f);return}
  if(m.t==='pick'){onPlanet(pBy(m.pid),()=>{const K=kingdoms.find(k=>k.id===m.id&&k.towns.length);if(K&&!K.owner){K.owner='g';N.seen.g=true}},true);send(full());render();return}
  if(m.t==='planet'){N.remote=true;try{const np=addPlanet(m.kind==='gas'?'gas':'rocky',+m.x||0,+m.y||0,+m.size||1,+m.water);np.owner='g';send({t:'msg',text:'The planet '+np.name+' appears. It is yours to shape.'})}catch(e){console.warn(e)}N.remote=false;send(full());return}
  if(m.t==='bye'){N.up=false;say('The other player has left.');return}
  if(m.t==='act'){const p=pBy(m.pid);if(!p)return;const keepT=tool,keepB=brush,keepS=el('status').textContent;let out=keepS;N.remote=true;
   try{onPlanet(p,()=>{tool=m.tool;brush=m.brush||brush;if(m.a==='paint')paintAt(m.wx,m.wy);else actDown(0,0,m.wx,m.wy);out=el('status').textContent},true)}catch(e){console.warn(e)}
   tool=keepT;brush=keepB;N.remote=false;if(out!==keepS&&m.a!=='paint')send({t:'msg',text:out});status(keepS);if(m.a!=='paint'){N.gview=p.id;const f=fast();if(f)send(f)}return}}
 /* ---- joining ---- */
 N.join=function(code){if(N.on())return;code=String(code||'').trim().toUpperCase();if(code.length<4){say('Type the four-letter room code.');return}
  try{saveLocal()}catch(e){}N.role='guest';N.code=code;N.up=false;N.home={h:0,g:0};N.view=0;N.shown=0;N.gT={};N.win='';askGov=false;
  try{N.bc=new BroadcastChannel('great-sea-room-'+code);N.bc.onmessage=e=>{if(!N.conn)N.how='local';recv(e.data)};N.how='local';N.bc.postMessage(JSON.stringify({t:'hello'}))}catch(e){}
  loadPeer(ok=>{if(!ok||!N.guest()||N.up)return;try{N.peer=new Peer();N.peer.on('open',()=>{if(N.up)return;const c=N.peer.connect('greatsea-'+code,{reliable:true});c.on('open',()=>{if(N.up&&N.how==='local')return;N.conn=c;N.how='net';c.send(JSON.stringify({t:'hello'}))});c.on('data',recv);c.on('close',()=>{say('The host has closed the game.');N.up=false})});N.peer.on('error',e=>{if(!N.up)say('Could not find that room. Check the code, and that the host is still waiting.')})}catch(e){}});
  quiet(0);say('Looking for room '+code+'\u2026')};
 function quiet(v){speed=v;document.querySelectorAll('.sp').forEach(x=>x.classList.toggle('on',+x.dataset.s===v))}
 function light(){townMask.fill(0);for(const q of towns){const cx=Math.floor(q.x),cy=Math.floor(q.y);for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=cx+dx,yy=cy+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H&&dx*dx+dy*dy<=7)townMask[yy*W+xx]=1}scanTown(q)}}
 /* the guest puts one planet on screen from the copy the host last sent */
 function show(id,force){const q=pBy(id);if(!q||!q.raw)return false;const s=typeof sel!=='undefined'?sel:null,sw=N.shown!==id;curP=q;N.view=id;if(!loadOne(q.raw))return false;
  if(force||sw||q.fresh){q.fresh=false;N.shown=id;afterLoad();if(sw){sel=null;selSorc=null}}else{light();if(s)sel=s}return true}
 N.viewPlanet=function(p){if(!p||p.kind!=='rocky')return;send({t:'view',id:p.id});show(p.id,true);render()};
 function guestMsg(m){
  if(m.t==='snap'){const first=!N.up;N.up=true;N.mode=m.mode;N.home=m.home;N.win=m.win||'';if(m.star)star={...star,...m.star};const ids=new Set;
   for(const pl of m.pl){ids.add(pl.id);let q=pBy(pl.id);if(!q){q={id:pl.id,st:null};planets.push(q)}const o=pl.o;delete pl.o;Object.assign(q,pl);q.tt=q.tt===undefined?-9:q.tt;
    if(o){const c=N.gT[q.id];if(!o.type){if(!c)continue;o.type=c.t;o.dep=c.d}else if(!c||c.t!==o.type||c.d!==o.dep){N.gT[q.id]={t:o.type,d:o.dep};q.fresh=true;q.tt=-9;if(!q.st)q.st={type:new Uint8Array(W*H),dep:new Uint8Array(W*H),mask:new Uint8Array(W*H)};unb64(o.type,q.st.type);unb64(o.dep,q.st.dep)}
     q.raw=o;if(!q.st)q.st={type:new Uint8Array(W*H),dep:new Uint8Array(W*H),mask:new Uint8Array(W*H)};q.st.pop=pl.pop;q.st.towns=o.towns;q.st.kingdoms=o.kingdoms}}
   for(let i=planets.length-1;i>=0;i--)if(!ids.has(planets[i].id))planets.splice(i,1);missions.length=0;for(const x of m.missions||[])missions.push(x);
   if(!N.view||!pBy(N.view)||!pBy(N.view).raw){N.view=(N.mode==='planet'&&N.home.g)||m.cur;send({t:'view',id:N.view})}show(N.view,false);quiet(0);N.hostSpeed=m.speed;
   if(first){el('intro').hidden=true;say(N.mode==='planet'?'You are in. This blank planet is yours: draw land, then place a founder.':'You are in. Take a kingdom below, or place a founder to begin your own.')}
   else if(N.win&&!N.told){N.told=1;say(N.win==='g'?'You have won: every town of the other side is gone.':'The other player has won: none of your towns is left.')}else render();return}
  if(m.t==='fast'){const q=pBy(m.pid);if(!q||!q.raw)return;q.raw.year=m.year;q.raw.armies=m.armies;q.raw.agents=m.agents;N.hostSpeed=m.speed;if(m.pid===N.view)show(N.view,false);return}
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
