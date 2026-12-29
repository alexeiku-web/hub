'use strict';
/* ===== The Great Sea — the view from space: planets, new worlds and starships ===== */
const SPACE=(()=>{
 const cv=$('space'),g=cv.getContext('2d'),menu=$('spmenu');
 const st={on:false,x:0,y:0,z:1.6,tool:null,size:1,water:50,sel:null,drag:null,moved:0};
 const TC=[[24,70,128],[98,150,66],[44,104,54],[140,138,92],[140,136,130],[214,192,138],[92,122,92],[206,214,214],[230,214,162],[58,132,196],[190,226,242]];
 const stars=[];for(let i=0;i<700;i++)stars.push([Math.random(),Math.random(),Math.random()*1.4+.3,Math.random()]);
 const PR=64; /* radius of a size-1 planet, in space units */
 function sxy(p){return[(p.x-st.x)*st.z+vw/2,(p.y-st.y)*st.z+vh/2,PR*p.size*st.z]}
 function world(sx,sy){return[(sx-vw/2)/st.z+st.x,(sy-vh/2)/st.z+st.y]}
 function at(sx,sy){for(let i=planets.length-1;i>=0;i--){const p=planets[i],q=sxy(p);if(Math.hypot(sx-q[0],sy-q[1])<=Math.max(q[2],9))return p}return null}
 /* a small map of each rocky planet, wrapped round its disc */
 function thumb(p){const src=p===curP?type:p.st&&p.st.type;if(!src)return null;if(p.th&&time-p.tt<3&&p.tt<=time)return p.th;const c=p.th||document.createElement('canvas');c.width=200;c.height=130;const x=c.getContext('2d'),im=x.createImageData(200,130),d=im.data;
  for(let j=0;j<130;j++)for(let i=0;i<200;i++){const t=src[j*2*W+i*2],col=TC[t]||TC[0],o=(j*200+i)*4,n=.9+.2*hash2(i,j);d[o]=col[0]*n;d[o+1]=col[1]*n;d[o+2]=col[2]*n;d[o+3]=255}
  x.putImageData(im,0,0);p.th=c;p.tt=time;return c}
 function drawPlanet(p){const [x,y,R]=sxy(p);if(x<-R-80||y<-R-80||x>vw+R+80||y>vh+R+80)return;
  if(p.kind==='gas'&&p.ring){g.save();g.translate(x,y);g.rotate(-.35);g.strokeStyle='hsla('+p.hue+',35%,75%,.45)';g.lineWidth=R*.16;g.beginPath();g.ellipse(0,0,R*1.75,R*.42,0,Math.PI,Math.PI*2);g.stroke();g.restore()}
  if(p.kind==='hab'){const r=Math.max(7,R),a=time*.5;g.save();g.translate(x,y);g.rotate(-.5);g.strokeStyle='#cfd6dd';g.lineWidth=Math.max(2,r*.16);g.beginPath();g.ellipse(0,0,r,r*.42,0,0,7);g.stroke();g.lineWidth=Math.max(1,r*.05);g.beginPath();for(let i=0;i<4;i++){const q=a+i*Math.PI/2;g.moveTo(0,0);g.lineTo(Math.cos(q)*r,Math.sin(q)*r*.42)}g.stroke();
   g.fillStyle='#e9eef2';g.beginPath();g.arc(0,0,r*.2,0,7);g.fill();for(let i=0;i<10;i++){const q=a+i*.628;g.fillStyle=i%2?'#ffd98a':'#9fe6ff';g.fillRect(Math.cos(q)*r-1,Math.sin(q)*r*.42-1,2.2,2.2)}g.restore();
   if(p===st.sel){g.strokeStyle='#e2b657';g.lineWidth=1.5;g.beginPath();g.arc(x,y,r+7,0,7);g.stroke()}
   g.textAlign='center';g.font='600 13px Georgia,serif';g.strokeStyle='rgba(3,5,11,.9)';g.lineWidth=3;g.lineJoin='round';g.strokeText(p.name,x,y+r+18);g.fillStyle='#f3ead6';g.fillText(p.name,x,y+r+18);
   g.font='11px Georgia,serif';const sb='habitat of '+p.kn+' \u00b7 '+fmt(p.pop)+' people';g.strokeText(sb,x,y+r+32);g.fillStyle='#9fb0c8';g.fillText(sb,x,y+r+32);return}
  g.save();g.beginPath();g.arc(x,y,R,0,7);g.clip();
  if(p.kind==='gas'){for(let i=0;i<14;i++){const yy=y-R+i*R/7,w=Math.sin(i*1.7+p.hue)*.5+.5;g.fillStyle='hsl('+((p.hue+i*7)%360)+','+(35+w*25)+'%,'+(38+w*30)+'%)';g.fillRect(x-R,yy,R*2,R/7+1)}
   g.fillStyle='hsla('+((p.hue+25)%360)+',60%,35%,.55)';g.beginPath();g.ellipse(x+Math.sin(time*.05+p.hue)*R*.5,y+R*.3,R*.22,R*.11,0,0,7);g.fill()}
  else{const th=thumb(p);if(th){const w=R*3.2,off=((time*.012*(1+p.id*.13))%1)*w;g.imageSmoothingEnabled=true;g.drawImage(th,x-R-off,y-R,w,R*2);g.drawImage(th,x-R-off+w,y-R,w,R*2)}else{g.fillStyle='#1b4f8a';g.fillRect(x-R,y-R,R*2,R*2)}
   g.fillStyle='rgba(255,255,255,.75)';g.beginPath();g.ellipse(x,y-R,R*.6,R*.12,0,0,7);g.fill();g.beginPath();g.ellipse(x,y+R,R*.6,R*.12,0,0,7);g.fill()}
  const sh=g.createRadialGradient(x-R*.45,y-R*.45,R*.1,x,y,R*1.05);sh.addColorStop(0,'rgba(255,255,255,.18)');sh.addColorStop(.55,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,10,.78)');g.fillStyle=sh;g.fillRect(x-R,y-R,R*2,R*2);g.restore();
  if(p.kind==='gas'&&p.ring){g.save();g.translate(x,y);g.rotate(-.35);g.strokeStyle='hsla('+p.hue+',35%,80%,.6)';g.lineWidth=R*.16;g.beginPath();g.ellipse(0,0,R*1.75,R*.42,0,0,Math.PI);g.stroke();g.restore()}
  if(p.kind==='rocky'&&p.water>8){g.strokeStyle='rgba(120,180,255,.35)';g.lineWidth=Math.max(1.5,R*.05);g.beginPath();g.arc(x,y,R+g.lineWidth*.5,0,7);g.stroke()}
  if(p===st.sel||p===curP){g.strokeStyle=p===st.sel?'#e2b657':'rgba(255,255,255,.35)';g.lineWidth=1.5;g.setLineDash(p===st.sel?[]:[4,4]);g.beginPath();g.arc(x,y,R+7,0,7);g.stroke();g.setLineDash([])}
  const n=planetTowns(p);g.textAlign='center';g.font='600 '+clamp(R*.24,13,24).toFixed(0)+'px Georgia,serif';g.strokeStyle='rgba(3,5,11,.9)';g.lineWidth=3;g.lineJoin='round';g.strokeText(p.name,x,y+R+22);g.fillStyle='#f3ead6';g.fillText(p.name,x,y+R+22);
  g.font='12px Georgia,serif';const sub=p.kind==='gas'?'gas giant':n?n+' settlement'+(n>1?'s':'')+' \u00b7 '+fmt(planetPop(p))+' people':'no one lives here';g.strokeText(sub,x,y+R+38);g.fillStyle='#9fb0c8';g.fillText(sub,x,y+R+38)}
 /* the star, or stars, at the heart of the system */
 function starR(){return clamp(46*Math.pow(star.R,.38),9,230)}
 function starPos(i){const R=starR(),n=star.n,off=(i-(n-1)/2)*R*2.3;return[(star.x+off-st.x)*st.z+vw/2,(star.y-st.y)*st.z+vh/2,R*st.z]}
 function starAt(sx,sy){for(let i=0;i<star.n;i++){const q=starPos(i);if(Math.hypot(sx-q[0],sy-q[1])<=Math.max(q[2],12))return true}return false}
 function drawStar(){const col=starColor();for(let i=0;i<star.n;i++){const [x,y,R]=starPos(i),r=Math.max(R,4);if(x<-r*5||y<-r*5||x>vw+r*5||y>vh+r*5)continue;
   const gl=g.createRadialGradient(x,y,r*.6,x,y,r*4.2);gl.addColorStop(0,col.replace('rgb','rgba').replace(')',',.55)'));gl.addColorStop(1,col.replace('rgb','rgba').replace(')',',0)'));g.fillStyle=gl;g.beginPath();g.arc(x,y,r*4.2,0,7);g.fill();
   const bd=g.createRadialGradient(x-r*.25,y-r*.25,r*.1,x,y,r);bd.addColorStop(0,'#fff');bd.addColorStop(.55,col);bd.addColorStop(1,col);g.fillStyle=bd;g.beginPath();g.arc(x,y,r*(1+.015*Math.sin(time*2+i)),0,7);g.fill()}
  const q=starPos((star.n-1)/2),R=Math.max(q[2],4);if(st.sel==='star'){g.strokeStyle='#e2b657';g.lineWidth=1.5;g.beginPath();g.arc(q[0],q[1],R*(1+1.15*(star.n-1))+8,0,7);g.stroke()}
  g.textAlign='center';g.font='600 14px Georgia,serif';g.strokeStyle='rgba(3,5,11,.9)';g.lineWidth=3;g.lineJoin='round';const nm=(star.n>1?star.n+' \u00d7 ':'')+STARS[star.type].n;g.strokeText(nm,q[0],q[1]+R+22);g.fillStyle='#f3ead6';g.fillText(nm,q[0],q[1]+R+22);
  g.font='12px Georgia,serif';const sb=fmt(star.T)+' K \u00b7 click to change';g.strokeText(sb,q[0],q[1]+R+38);g.fillStyle='#9fb0c8';g.fillText(sb,q[0],q[1]+R+38)}
 function climWord(tc){return tc<-5?'freezing: forest and grass turn to tundra':tc>30?'burning: wildfires, then desert':'mild'}
 function render(){if(cv.width!==vw||cv.height!==vh){cv.width=vw;cv.height=vh}g.fillStyle='#03050b';g.fillRect(0,0,vw,vh);
  for(const s of stars){const px=((s[0]*vw*1.6-st.x*st.z*.05*s[2])%vw+vw)%vw,py=((s[1]*vh*1.6-st.y*st.z*.05*s[2])%vh+vh)%vh;g.globalAlpha=.35+.65*s[3]*(.75+.25*Math.sin(time*1.5+s[0]*60));g.fillStyle=s[3]>.9?'#ffe9c4':'#fff';g.fillRect(px,py,s[2],s[2])}g.globalAlpha=1;
  /* starships under way */
  for(const m of missions){const a=planets.find(p=>p.id===m.from),b=planets.find(p=>p.id===m.to);if(!a||!b)continue;const A=sxy(a),B=sxy(b),u=clamp((year-m.t0)/m.dur,0,1),x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u,an=Math.atan2(B[1]-A[1],B[0]-A[0]);
   g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;g.setLineDash([3,6]);g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke();g.setLineDash([]);
   g.save();g.translate(x,y);g.rotate(an);const s=clamp(7*st.z,6,16);const gr=g.createLinearGradient(-s*5,0,0,0);gr.addColorStop(0,'rgba(120,200,255,0)');gr.addColorStop(1,'rgba(160,220,255,.8)');g.strokeStyle=gr;g.lineWidth=s*.3;g.beginPath();g.moveTo(-s*5,0);g.lineTo(-s*.6,0);g.stroke();
   g.fillStyle='#eef2f6';g.beginPath();g.moveTo(s,0);g.lineTo(-s*.6,-s*.42);g.lineTo(-s*.3,0);g.lineTo(-s*.6,s*.42);g.closePath();g.fill();g.fillStyle=m.col||'#e2b657';g.beginPath();g.arc(-s*.05,0,s*.2,0,7);g.fill();g.restore();
   g.font='11px Georgia,serif';g.textAlign='center';g.fillStyle='#b9c3d6';g.fillText(m.kn,x,y-s-5)}
  drawStar();for(const p of planets)drawPlanet(p);
  /* a planet destroyed by the Planetary Bomb */
  for(let i=booms.length-1;i>=0;i--){const b=booms[i];if(b.rt===undefined||b.rt>time)b.rt=time;const a=time-b.rt;if(a>4){booms.splice(i,1);continue}const x=(b.x-st.x)*st.z+vw/2,y=(b.y-st.y)*st.z+vh/2,R=PR*b.s*st.z*(1+a*1.6),u=a/4;g.globalAlpha=(1-u);const bg=g.createRadialGradient(x,y,0,x,y,R);bg.addColorStop(0,'#fff');bg.addColorStop(.35,'#ffd98a');bg.addColorStop(.7,'rgba(255,90,30,.7)');bg.addColorStop(1,'rgba(255,60,20,0)');g.fillStyle=bg;g.beginPath();g.arc(x,y,R,0,7);g.fill();g.globalAlpha=1}
  if(st.tool&&st.hover){const R=PR*st.size*st.z;g.strokeStyle='rgba(226,182,87,.8)';g.setLineDash([5,5]);g.lineWidth=1.5;g.beginPath();g.arc(st.hover[0],st.hover[1],R,0,7);g.stroke();g.setLineDash([])}
  g.textAlign='left'}
 function loop(){if(!st.on)return;render();requestAnimationFrame(loop)}
 function panel(){const p=st.sel==='star'?null:st.sel,rocky=p&&p.kind==='rocky';let h='<h3>Space</h3><div class="sub">Year '+Math.floor(year)+' \u00b7 '+planets.filter(q=>q.kind!=='hab').length+' planet'+(planets.filter(q=>q.kind!=='hab').length>1?'s':'')+(planets.some(q=>q.kind==='hab')?' \u00b7 '+planets.filter(q=>q.kind==='hab').length+' orbital habitat'+(planets.filter(q=>q.kind==='hab').length>1?'s':''):'')+'</div>';
  h+='<h3>Add a planet</h3><button data-t="rocky" class="'+(st.tool==='rocky'?'on':'')+'">Rocky planet</button><button data-t="gas" class="'+(st.tool==='gas'?'on':'')+'">Gas giant</button>';
  h+='<label>Size <b>'+st.size.toFixed(1)+'\u00d7</b><input type="range" id="spz" min="0.4" max="3" step="0.1" value="'+st.size+'"></label>';
  h+='<label>Water <b>'+st.water+'%</b> of the surface (rocky planets)<input type="range" id="spw" min="0" max="100" step="5" value="'+st.water+'"></label>';
  h+='<div class="sub">'+(st.tool?'Now click on empty space to place the '+(st.tool==='gas'?'gas giant':'rocky planet')+'.':'Choose a kind of planet, set its size and water, then click on empty space.')+'</div>';
  if(st.sel==='star'){const S=STARS[star.type],tc=planetTemp(null);h+='<h3>The star</h3><div class="sub">'+S.d+'</div>';for(const key in STARS)h+='<button data-star="'+key+'" class="'+(star.type===key?'on':'')+'">'+STARS[key].n+'</button>';
   h+='<label>How many stars</label>';for(let i=1;i<=3;i++)h+='<button data-sn="'+i+'" class="'+(star.n===i?'on':'')+'">'+i+'</button>';
   h+='<label>Heat <b>'+fmt(star.T)+' K</b><input type="range" id="sth" min="'+S.t[0]+'" max="'+S.t[1]+'" step="'+((S.t[1]-S.t[0])/100)+'" value="'+star.T+'"></label>';
   h+='<label>Size <b>'+(+star.R.toPrecision(3))+' Suns</b><input type="range" id="stz" min="'+S.r[0]+'" max="'+S.r[1]+'" step="'+((S.r[1]-S.r[0])/100)+'" value="'+star.R+'"></label>';
   h+='<div class="sub" id="stinfo">'+starInfo()+'</div>'}
  if(p&&p.kind==='hab'){h+='<h3>Orbital habitat</h3><input type="text" id="spn" maxlength="18" value="'+p.name.replace(/"/g,'')+'"><div class="sub">Built by '+p.kn+'. '+fmt(p.pop)+' people live here; it has room for '+fmt(p.cap)+'. It was built because their land below wore out.</div>'}
  else if(p){const n=planetTowns(p);h+='<h3>'+(p.kind==='gas'?'Gas giant':'Rocky planet')+'</h3><input type="text" id="spn" maxlength="18" value="'+p.name.replace(/"/g,'')+'">';
   h+='<div class="sub">'+(p.kind==='gas'?'No solid surface: nothing can land or live here.':n?n+' settlement'+(n>1?'s':'')+', '+fmt(planetPop(p))+' people':'Uninhabited')+(p===curP?' \u00b7 you came from here':'')+'</div>';
   if(rocky){const tc=planetTemp(p);h+='<div class="sub">About '+Math.round(tc)+' \u00b0C: '+climWord(tc)+'</div>'}
   h+='<label>Size <b>'+p.size.toFixed(1)+'\u00d7</b><input type="range" id="sps" min="0.4" max="3" step="0.1" value="'+p.size+'"></label>';
   if(rocky){h+='<label>Water <b>'+p.water+'%</b><input type="range" id="spv" min="0" max="100" step="5" value="'+p.water+'"></label><button id="spr"'+(n||p.home?' disabled':'')+'>Remake surface</button>';
    h+='<div class="sub">'+(p.home?'Your first world keeps the land you drew.':n?'Its surface is settled and can no longer be remade.':'Remaking replaces all its land with new bare rock and seas.')+'</div><button id="spgo">Visit '+p.name+'</button>'}}
  h+='<h3>Find</h3><button id="spstar">\u2600 Back to the star</button>';
  h+='<h3>Return</h3><button id="spback">Back to '+(curP?curP.name:'the world')+'</button>';menu.innerHTML=h}
 function starInfo(){const tc=planetTemp(null),L=starLum();return'Light given: <b>'+(L>=100?fmt(L):+L.toPrecision(2))+'</b> \u00d7 the Sun. Its colour comes from its heat. Every rocky world is now about <b>'+Math.round(tc)+' \u00b0C</b>: '+climWord(tc)+'. Between \u22125 and 30 \u00b0C the land is left alone.'}
 function open(){homePlanet();if(GLOBE.st.on){GLOBE.st.on=false}$('globe').hidden=true;document.body.classList.remove('globe');window.globeOn=false;window.spaceOn=true;st.on=true;cv.hidden=false;menu.hidden=false;document.body.classList.add('space');
  st.x=curP.x;st.y=curP.y;st.z=Math.min(1.9,Math.min(vw,vh)*.2/(PR*curP.size));st.sel=curP;st.tool=null;panel();status('Space. Click the star to change it. Drag to move, scroll to zoom. Scroll in on a planet, or double-click it, to go down to it.');requestAnimationFrame(loop)}
 function close(){st.on=false;window.spaceOn=false;cv.hidden=true;menu.hidden=true;document.body.classList.remove('space')}
 function visit(p){if(p.kind==='hab'){status(p.name+' is an orbital habitat: '+fmt(p.pop)+' people live inside it. There is no land to shape.');return}if(p.kind!=='rocky'){status(p.name+' is a gas giant: there is no ground to stand on.');return}
  if(p!==curP){switchPlanet(p);sel=null;selSorc=null;afterLoad();for(let i=0;i<500&&dirty;i++)processDirty()}close();GLOBE.open(0,0);status('The planet '+p.name+'. Scroll in to go down to its surface and shape it.')}
 menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.star){setStar(b.dataset.star);panel();status('The star is now a '+STARS[star.type].n.toLowerCase()+'. Every world is about '+Math.round(planetTemp(null))+' \u00b0C.');return}if(b.dataset.sn){star.n=+b.dataset.sn;panel();status(star.n+' star'+(star.n>1?'s':'')+' now light the system. Every world is about '+Math.round(planetTemp(null))+' \u00b0C.');return}
  if(b.id==='spstar'){st.x=star.x;st.y=star.y;st.z=Math.max(st.z,Math.min(1,150/Math.max(60,starR()*(1+1.15*(star.n-1)))*.5));st.sel='star';st.tool=null;panel();status('Here is the star. Choose its kind, how many there are, and its heat and size.');return}
  if(b.id==='spbomb'&&st.sel&&st.sel!=='star'){const p=st.sel,hk=kingdoms.find(k=>k.pbomb&&k.towns.length);if(hk&&planetBomb(hk,p)){st.sel=null;setTimeout(()=>{reapPlanets();panel()},1200)}panel();return}if(b.dataset.t){st.tool=st.tool===b.dataset.t?null:b.dataset.t;panel()}else if(b.id==='spback')visit(curP);else if(b.id==='spgo'&&st.sel)visit(st.sel);
  else if(b.id==='spr'&&st.sel){const p=st.sel;if(reshapePlanet(p,p.water)){p.tt=-9;if(p===curP){afterLoad()}status(p.name+' is remade: '+p.water+'% of it is now sea.')}panel()}});
 menu.addEventListener('input',e=>{const t=e.target;if(t.id==='sth'){star.T=Math.round(+t.value);t.previousElementSibling.textContent=fmt(star.T)+' K';$('stinfo').innerHTML=starInfo();return}if(t.id==='stz'){star.R=+t.value;t.previousElementSibling.textContent=(+star.R.toPrecision(3))+' Suns';$('stinfo').innerHTML=starInfo();return}if(t.id==='spz'){st.size=+t.value;t.previousElementSibling.textContent=st.size.toFixed(1)+'\u00d7'}else if(t.id==='spw'){st.water=+t.value;t.previousElementSibling.textContent=st.water+'%'}
  else if(t.id==='sps'&&st.sel){st.sel.size=+t.value;t.previousElementSibling.textContent=st.sel.size.toFixed(1)+'\u00d7'}else if(t.id==='spv'&&st.sel){st.sel.water=+t.value;t.previousElementSibling.textContent=st.sel.water+'%'}
  else if(t.id==='spn'&&st.sel){const v=t.value.trim();if(v){usedNames.delete(st.sel.name);st.sel.name=v;usedNames.add(v)}}});
 menu.addEventListener('change',e=>{if(e.target.id==='spn')panel()});
 cv.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(-e.deltaY*.0015),w=world(e.clientX,e.clientY);st.z=clamp(st.z*f,.06,9);st.x=w[0]-(e.clientX-vw/2)/st.z;st.y=w[1]-(e.clientY-vh/2)/st.z;
  if(f>1){const p=at(e.clientX,e.clientY);if(p&&p.kind==='rocky'&&PR*p.size*st.z>Math.min(vw,vh)*.36)visit(p)}},{passive:false});
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);st.drag=[e.clientX,e.clientY];st.moved=0});
 cv.addEventListener('pointermove',e=>{st.hover=[e.clientX,e.clientY];if(!st.drag)return;const dx=e.clientX-st.drag[0],dy=e.clientY-st.drag[1];st.drag=[e.clientX,e.clientY];st.moved+=Math.abs(dx)+Math.abs(dy);st.x-=dx/st.z;st.y-=dy/st.z});
 cv.addEventListener('pointerup',e=>{if(!st.drag)return;st.drag=null;if(st.moved>5)return;const p=at(e.clientX,e.clientY);
  if(p){st.sel=p;st.tool=null;panel();return}
  if(starAt(e.clientX,e.clientY)){st.sel='star';st.tool=null;panel();status('The star. Choose its kind, how many there are, and its heat and size. The worlds will change with it.');return}
  if(st.tool){const w=world(e.clientX,e.clientY),R=PR*st.size;if(planets.some(q=>Math.hypot(q.x-w[0],q.y-w[1])<R+PR*q.size+20)||Math.hypot(star.x-w[0],star.y-w[1])<R+starR()*(1+1.15*(star.n-1))+30){status('Too close to another planet. Click on emptier space.');return}
   if(planets.filter(q=>q.kind!=='hab').length>=8){status('Eight planets is the most this sky can hold.');return}
   if(typeof MP!=='undefined'&&MP.guest()){MP.askPlanet(st.tool,w[0],w[1],st.size,st.water);st.tool=null;panel();status('Asking the host to add the planet\u2026');return}
   const np=addPlanet(st.tool,w[0],w[1],st.size,st.water);st.sel=np;st.tool=null;panel();status(np.kind==='gas'?'The gas giant '+np.name+' appears.':'The rocky planet '+np.name+' appears, '+np.water+'% of it sea. Select it and press Visit to shape its land.');UI.sound&&UI.sound('found')}
  else{st.sel=null;panel()}});
 cv.addEventListener('pointercancel',()=>st.drag=null);
 cv.addEventListener('dblclick',e=>{const p=at(e.clientX,e.clientY);if(p)visit(p)});
 return{open,close,visit,st,render,panel}})();
window.SPACE=SPACE;
