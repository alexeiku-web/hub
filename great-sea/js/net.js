'use strict';
/* ===== two players, one world. One player hosts: their browser runs the world. The other joins with a room code, sees the same world,
   and every action is sent to the host. The two are rivals: each backs one kingdom and may only act for that side. ===== */
const MP=(function(){
 const N={role:null,code:'',side:{h:0,g:0},actor:0,conn:null,bc:null,peer:null,last:null,lastType:'',lastDep:'',up:false,how:'',log:[]};
 const el=id=>document.getElementById(id);
 N.on=()=>N.role!==null;N.guest=()=>N.role==='guest';N.host=()=>N.role==='host';
 N.mine=()=>N.guest()?N.side.g:N.side.h;
 N.kOf=id=>id?kingdoms.find(k=>k.id===id&&k.towns.length)||null:null;
 N.actorK=()=>N.kOf(N.actor);
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 /* ---- what a player may do: only things for their own side ---- */
 N.check=function(sideId,tl,wx,wy){const kind=tl.kind,K=N.kOf(sideId);
  if(kind==='inspect')return'';
  if(!K){if(kind==='founder')return'';return'You have no kingdom yet. Choose one in the Two players panel, or place a founder to begin your own.'}
  const near=nearestTown(wx,wy),own=t=>t&&t.k===K;
  if(kind==='founder'){let ok=false;for(const t of K.towns)if(Math.hypot(t.x-wx,t.y-wy)<70)ok=true;return ok?'':'A new settlement of '+K.name+' must be founded within reach of one of its own towns.'}
  if(kind==='land'||kind==='ore'||kind==='crop'){for(const t of K.towns)if(Math.hypot(t.x-wx,t.y-wy)<(t.rad||6)+22)return'';return'You can only shape the land around the towns of '+K.name+'.'}
  if(kind==='gift'||kind==='pact'){if(typeof dipFrom!=='undefined'&&dipFrom&&dipKind===kind)return'';return own(near)?'':'The '+(kind==='gift'?'gift':'offer')+' must come from your own kingdom, '+K.name+'. Click one of its settlements first.'}
  if(!near||!own(near))return'That is not yours to command. You act only for '+K.name+'.';
  return''};
 /* ---- wire ---- */
 function send(o){const s=JSON.stringify(o);try{if(N.conn&&N.conn.open)N.conn.send(s);else if(N.bc&&N.how==='local')N.bc.postMessage(s)}catch(e){console.warn(e)}}
 N.send=send;
 function recv(s){let m;try{m=typeof s==='string'?JSON.parse(s):s}catch(e){return}if(!m||!m.t)return;if(N.host())hostMsg(m);else if(N.guest())guestMsg(m)}
 function loadPeer(cb){if(window.Peer)return cb(true);const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';sc.onload=()=>cb(!!window.Peer);sc.onerror=()=>cb(false);document.head.appendChild(sc)}
 function say(t){N.msg=t;render()}
 /* ---- hosting ---- */
 N.hostGame=function(){if(N.on())return;N.role='host';N.code=Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random()*23)]).join('');N.side={h:0,g:0};N.up=false;askGov=false;
  try{N.bc=new BroadcastChannel('great-sea-room-'+N.code);N.bc.onmessage=e=>{if(!N.conn){N.how='local'}recv(e.data)}}catch(e){}
  loadPeer(ok=>{if(!ok||!N.host()){if(N.host())say('This page cannot reach the connection service, so only another window on this same device can join.');return}
   try{N.peer=new Peer('greatsea-'+N.code);N.peer.on('connection',c=>{N.conn=c;N.how='net';c.on('data',recv);c.on('close',()=>{N.up=false;N.conn=null;say('The other player has left.')})});N.peer.on('error',e=>say('Connection service: '+(e&&e.type||e)))}catch(e){say('Could not start hosting across devices.')}});
  N.timer=setInterval(tick,600);N.n=0;say('Waiting for the other player. Give them the room code.')};
 function snap(full){const o=saveOne();delete o.cam; /* each player keeps their own view */o.major=o.major.slice(-160);o.minor=o.minor.slice(-40);
  if(!full){return{t:'fast',year:o.year,armies:o.armies,agents:o.agents,speed,sides:N.side}}
  if(o.type===N.lastType&&o.dep===N.lastDep){o.type=null;o.dep=null}else{N.lastType=o.type;N.lastDep=o.dep}
  return{t:'snap',o,speed,sides:N.side,star:{...star}}}
 function tick(){if(!N.host()||!N.up)return;N.n++;send(snap(N.n%5===0))}
 function hostMsg(m){
  if(m.t==='hello'){N.up=true;N.lastType='';N.lastDep='';send(snap(true));say('The other player has joined.');UI.toast('The other player has joined');return}
  if(m.t==='side'){if(m.id==='new'){N.side.g=0}else{const K=N.kOf(m.id);if(K&&K.id!==N.side.h)N.side.g=K.id}send({t:'sides',sides:N.side});render();return}
  if(m.t==='bye'){N.up=false;say('The other player has left.');return}
  if(m.t==='act'){const keepT=tool,keepB=brush,keepS=document.getElementById('status').textContent;N.actor=N.side.g;N.remote=true;
   try{tool=m.tool;brush=m.brush||brush;if(m.a==='paint'){paintAt(m.wx,m.wy)}else{actDown(m.sx!==undefined?m.sx:0,0,m.wx,m.wy)}}catch(e){console.warn(e)}
   const out=document.getElementById('status').textContent;tool=keepT;brush=keepB;N.remote=false;N.actor=N.side.h;
   if(N.side.g===0&&N.newK){N.side.g=N.newK;send({t:'sides',sides:N.side});render()}N.newK=0;
   if(out!==keepS&&m.a!=='paint')send({t:'msg',text:out});status(keepS);return}}
 /* ---- joining ---- */
 N.join=function(code){if(N.on())return;code=String(code||'').trim().toUpperCase();if(code.length<4){say('Type the four-letter room code.');return}
  N.role='guest';N.code=code;N.up=false;N.side={h:0,g:0};askGov=false;try{saveLocal()}catch(e){}
  try{N.bc=new BroadcastChannel('great-sea-room-'+code);N.bc.onmessage=e=>{if(!N.conn)N.how='local';recv(e.data)};N.how='local';N.bc.postMessage(JSON.stringify({t:'hello'}))}catch(e){}
  loadPeer(ok=>{if(!ok||!N.guest()||N.up)return;try{N.peer=new Peer();N.peer.on('open',()=>{if(N.up)return;const c=N.peer.connect('greatsea-'+code,{reliable:true});c.on('open',()=>{if(N.up&&N.how==='local')return;N.conn=c;N.how='net';c.send(JSON.stringify({t:'hello'}))});c.on('data',recv);c.on('close',()=>{say('The host has closed the game.');N.up=false})});N.peer.on('error',e=>{if(!N.up)say('Could not find that room. Check the code, and that the host is still waiting.')})}catch(e){}});
  setSpeedQuiet(0);say('Looking for room '+code+'\u2026')};
 function setSpeedQuiet(v){speed=v;document.querySelectorAll('.sp').forEach(x=>x.classList.toggle('on',+x.dataset.s===v))}
 function apply(o){if(!o.type){o.type=N.lastType;o.dep=N.lastDep}const same=o.type===N.gType&&o.dep===N.gDep;N.lastType=o.type;N.lastDep=o.dep;N.last=o;
  const s=typeof sel!=='undefined'?sel:null;if(!loadOne(o))return;if(!same){N.gType=o.type;N.gDep=o.dep;afterLoad()}else light();if(s)sel=s}
 function light(){townMask.fill(0);for(const q of towns){const cx=Math.floor(q.x),cy=Math.floor(q.y);for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=cx+dx,yy=cy+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H&&dx*dx+dy*dy<=7)townMask[yy*W+xx]=1}scanTown(q)}}
 function guestMsg(m){
  if(m.t==='snap'){const first=!N.up;N.up=true;if(m.star)star={...star,...m.star};N.side=m.sides||N.side;apply(m.o);setSpeedQuiet(0);N.hostSpeed=m.speed;if(first){document.getElementById('intro').hidden=true;say('You are in. Choose your kingdom below.')}else render();return}
  if(m.t==='fast'){if(!N.last)return;N.last.year=m.year;N.last.armies=m.armies;N.last.agents=m.agents;N.side=m.sides||N.side;N.hostSpeed=m.speed;const s=typeof sel!=='undefined'?sel:null;N.last.type=N.lastType;N.last.dep=N.lastDep;if(loadOne(N.last)){light();if(s)sel=s}return}
  if(m.t==='sides'){N.side=m.sides;render();return}
  if(m.t==='msg'){status(m.text);return}
  if(m.t==='bye'){say('The host has closed the game.');N.up=false;return}}
 N.act=function(a,wx,wy){send({t:'act',a,tool:{kind:tool.kind,v:tool.v},brush,wx,wy})};
 N.pick=function(id){if(N.guest()){send({t:'side',id});return}if(id==='new')N.side.h=0;else{const K=N.kOf(id);if(K&&K.id!==N.side.g)N.side.h=K.id}N.actor=N.side.h;send({t:'sides',sides:N.side});render()};
 N.leave=function(){const was=N.role;try{send({t:'bye'})}catch(e){}clearInterval(N.timer);try{N.conn&&N.conn.close()}catch(e){}try{N.peer&&N.peer.destroy()}catch(e){}try{N.bc&&N.bc.close()}catch(e){}
  N.role=null;N.conn=N.peer=N.bc=null;N.up=false;N.actor=0;if(was==='guest'){location.reload();return}say('You have left the two-player game. Your world is still here.')};
 /* a founder placed by a player with no side begins that player's kingdom */
 N.founded=function(k){if(!N.on()||!k)return;if(N.remote){if(!N.side.g)N.newK=k.id}else if(!N.side.h){N.side.h=k.id;N.actor=k.id;send({t:'sides',sides:N.side});render()}};
 /* ---- the panel ---- */
 function render(){const p=el('net');if(!p||p.hidden)return;let h='<div class="nw"><div class="nh"><h2>Two players</h2><button id="netx">Close \u2715</button></div>';
  if(!N.on()){h+='<p>Two people, two devices, one world. One of you hosts; the other joins with a room code. You are rivals: each of you backs one kingdom and can act only for it.</p>'
    +'<div class="nrow"><button id="nethost" class="pri">Host a game with this world</button></div><div class="nrow"><input id="netcode" maxlength="4" placeholder="CODE" autocomplete="off"><button id="netjoin">Join a game</button></div>'
    +'<p class="nsm">Hosting uses the world you have open now. Joining leaves your own world untouched; it comes back when you leave.</p>'}
  else{h+='<p>'+(N.host()?'You are hosting. Room code: <b class="ncode">'+N.code+'</b>':'You have joined room <b class="ncode">'+N.code+'</b>')+' \u00b7 '+(N.up?'<span class="ok">connected</span>':'<span class="wait">waiting</span>')+'</p>';
   const me=N.mine(),them=N.guest()?N.side.h:N.side.g;h+='<h3>Your kingdom</h3>';
   if(N.guest()&&!N.up)h+='<p class="nsm">The list appears once you are connected.</p>';
   else{const ks=kingdoms.filter(k=>k.towns.length&&!k.rogue).sort((a,b)=>(b.pop||0)-(a.pop||0));if(!ks.length)h+='<p class="nsm">No kingdoms yet. Place a founder to begin your own.</p>';
    for(const k of ks)h+='<button class="nk'+(k.id===me?' on':'')+'" data-k="'+k.id+'"'+(k.id===them?' disabled':'')+'><i style="background:'+k.color+'"></i>'+esc(k.name)+' <span>'+fmt(k.pop||0)+' people \u00b7 '+k.towns.length+' towns'+(k.id===them?' \u00b7 the other player':k.id===me?' \u00b7 yours':'')+'</span></button>';
    h+='<p class="nsm">Or choose no kingdom and place a founder: the people he begins will be yours.</p>'}
   h+='<h3>What you can do</h3><p class="nsm">Place people, generals and founders at your own towns, shape the land around them, and send gifts or trade offers from your kingdom. You cannot touch the other side except by war.'+(N.guest()?' Only the host sets the speed.':'')+'</p><div class="nrow"><button id="netleave">Leave the game</button></div>'}
  if(N.msg)h+='<p class="nmsg">'+esc(N.msg)+'</p>';p.innerHTML=h+'</div>'}
 N.render=render;N.show=function(){el('net').hidden=false;render()};
 document.addEventListener('click',e=>{const b=e.target.closest('#nbtn,#netx,#nethost,#netjoin,#netleave,.nk');if(!b)return;
  if(b.id==='nbtn')N.show();else if(b.id==='netx')el('net').hidden=true;else if(b.id==='nethost')N.hostGame();else if(b.id==='netjoin')N.join(el('netcode').value);else if(b.id==='netleave')N.leave();else if(b.classList.contains('nk'))N.pick(+b.dataset.k)});
 setInterval(()=>{if(N.on())render()},3000);
 return N})();
