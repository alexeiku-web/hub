'use strict';
/* The world as a globe. The map the game is played on is wrapped round a sphere (250 degrees of longitude, 65 north to 65 south);
   the rest of the sphere is the open Great Sea with ice at the poles. Zoomed out you turn the globe; zoom in and you come down
   onto the surface, where the same ground is shown close up and all the tools work. */
const GLOBE=(()=>{
 const LONR=250*Math.PI/180,LATR=130*Math.PI/180,TW=1440,TH=720,GZ=6.5,cv=$('globe'),g=cv.getContext('2d');
 const st={on:false,yaw:0,pitch:.3,R:300,drag:null,idle:9,moved:0};
 const tx=document.createElement('canvas');tx.width=TW;tx.height=TH;const tg=tx.getContext('2d',{willReadFrequently:true});let tex=null,texT=-9;
 const buf=document.createElement('canvas'),bg=buf.getContext('2d');let img=null,px=null,bw=0,bh=0;
 const stars=Array.from({length:260},(_,i)=>[hash2(i,1),hash2(i,2),.4+hash2(i,3)*1.1,.35+hash2(i,4)*.6]);
 const baseR=()=>Math.min(vw,vh)*.42,tilePx=()=>st.R*LONR/W;
 const lonOf=x=>(x/W-.5)*LONR,latOf=y=>(.5-y/H)*LATR;
 function buildTex(){
  const gr=tg.createLinearGradient(0,0,0,TH);gr.addColorStop(0,'#2a5f86');gr.addColorStop(.18,'#12466e');gr.addColorStop(.5,'#0c3a61');gr.addColorStop(.82,'#12466e');gr.addColorStop(1,'#2a5f86');
  tg.fillStyle=gr;tg.fillRect(0,0,TW,TH);
  /* a faint swell so the open sea is not flat colour */
  tg.globalAlpha=.07;for(let i=0;i<900;i++){tg.fillStyle=i%2?'#9fd0ee':'#041c33';tg.fillRect(hash2(i,7)*TW,hash2(i,8)*TH,18+hash2(i,9)*60,1.2)}tg.globalAlpha=1;
  const mw=TW*LONR/(2*Math.PI),mh=TH*LATR/Math.PI;tg.drawImage(tcv,(TW-mw)/2,(TH-mh)/2,mw,mh);
  /* polar ice */
  for(let x=0;x<TW;x+=3){const n=vnoise(x*.03,3.1)*26+vnoise(x*.11,9)*8;tg.fillStyle='#eef4f7';tg.fillRect(x,0,3,22+n);tg.fillRect(x,TH-22-n,3,22+n);tg.fillStyle='rgba(238,244,247,.45)';tg.fillRect(x,22+n,3,7);tg.fillRect(x,TH-29-n,3,7)}
  tex=new Uint32Array(tg.getImageData(0,0,TW,TH).data.buffer);texT=time}
 function size(){cv.width=vw;cv.height=vh;bw=Math.ceil(vw/2);bh=Math.ceil(vh/2);buf.width=bw;buf.height=bh;img=bg.createImageData(bw,bh);px=new Uint32Array(img.data.buffer)}
 function project(lon,lat){const cl=Math.cos(lat),x=cl*Math.sin(lon),y=Math.sin(lat),z=cl*Math.cos(lon),cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
  const x1=x*cy-z*sy,z1=x*sy+z*cy,y2=y*cp-z1*sp,z2=y*sp+z1*cp;return z2<=.02?null:[vw/2+x1*st.R,vh/2-y2*st.R,z2]}
 function unproject(sx,sy){const nx=(sx-vw/2)/st.R,ny=-(sy-vh/2)/st.R,d=nx*nx+ny*ny;if(d>=1)return null;const nz=Math.sqrt(1-d),cy=Math.cos(st.yaw),sy2=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
  const y=ny*cp+nz*sp,z1=-ny*sp+nz*cp,x=nx*cy+z1*sy2,z=-nx*sy2+z1*cy;return[Math.atan2(x,z),Math.asin(clamp(y,-1,1))]}
 function render(){
  if(!tex||time-texT>2.5)buildTex();if(bw!==Math.ceil(vw/2)||cv.width!==vw)size();
  const R=st.R/2,cx=bw/2,cy0=bh/2,cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch),iR=1/R,TWO=1/(2*Math.PI),IPI=1/Math.PI;
  for(let j=0;j<bh;j++){const ny=-(j-cy0)*iR,ny2=ny*ny,row=j*bw;
   for(let i=0;i<bw;i++){const nx=(i-cx)*iR,d=nx*nx+ny2;
    if(d>=1){const a=d<1.09?Math.max(0,1-(Math.sqrt(d)-1)/.045):0;px[row+i]=a>0?(255<<24)|(Math.round(20+70*a)<<16)|(Math.round(12+38*a)<<8)|Math.round(8+12*a):0xff140a06;continue}
    const nz=Math.sqrt(1-d),y=ny*cp+nz*sp,z1=-ny*sp+nz*cp,x=nx*cy+z1*sy,z=-nx*sy+z1*cy;
    let u=(Math.atan2(x,z)*TWO+.5)*TW|0,v=(.5-Math.asin(y)*IPI)*TH|0;if(u>=TW)u=TW-1;if(v>=TH)v=TH-1;if(v<0)v=0;
    const c=tex[v*TW+u],l=.5+.62*Math.max(0,(-nx*.45+ny*.4+nz*.8)),rim=(1-nz)*(1-nz)*(1-nz);
    let r=(c&255)*l,gg=((c>>8)&255)*l,b=((c>>16)&255)*l;r+=rim*(90-r)*.8;gg+=rim*(150-gg)*.8;b+=rim*(235-b)*.8;
    px[row+i]=(255<<24)|((b>255?255:b)<<16)|((gg>255?255:gg)<<8)|(r>255?255:r)}}
  bg.putImageData(img,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(buf,0,0,vw,vh);
  /* stars outside the disc */
  g.fillStyle='#fff';for(const s of stars){const x=s[0]*vw,y=s[1]*vh,dx=x-vw/2,dy=y-vh/2;if(dx*dx+dy*dy<(st.R*1.06)**2)continue;g.globalAlpha=s[3]*(.7+.3*Math.sin(time*1.3+s[0]*40));g.fillRect(x,y,s[2],s[2])}g.globalAlpha=1;
  /* settlements, armies and battles */
  const tp=tilePx();g.textAlign='center';g.lineJoin='round';
  for(const b of battles){const p=project(lonOf(b.x),latOf(b.y));if(!p)continue;const r=5+3*Math.sin(time*9);g.strokeStyle='rgba(255,120,60,.9)';g.lineWidth=2;g.beginPath();g.arc(p[0],p[1],r,0,7);g.stroke()}
  for(const a of armies){if(a.dead||!a.k)continue;const p=project(lonOf(a.x),latOf(a.y));if(!p)continue;g.fillStyle=a.k.color;g.strokeStyle='#10161c';g.lineWidth=1;g.beginPath();g.moveTo(p[0],p[1]-4);g.lineTo(p[0]+3.5,p[1]+3);g.lineTo(p[0]-3.5,p[1]+3);g.closePath();g.fill();g.stroke()}
  if(time-(st.cs||-9)>2||st.cs>time){st.cs=time;surveyLand()}
  for(const c of continents){if(!c.name)continue;const p=project(lonOf(c.ax+.5),latOf(c.ay+.5));if(!p||p[2]<.3)continue;const f=clamp(Math.sqrt(c.area)*tp*.16,c.isle?0:11,40);if(f<9)continue;
   g.font='italic '+(c.isle?'':'600 ')+f.toFixed(0)+'px Georgia,serif';try{g.letterSpacing=(f*.22).toFixed(0)+'px'}catch(e){}g.globalAlpha=.85*Math.min(1,p[2]*1.6);g.strokeStyle='rgba(8,14,22,.6)';g.lineWidth=3;g.strokeText(c.name.toUpperCase(),p[0],p[1]);g.fillStyle='#f6edd8';g.fillText(c.name.toUpperCase(),p[0],p[1])}
  g.globalAlpha=1;try{g.letterSpacing='0px'}catch(e){}
  if(typeof airRoutes==='function')for(const a of airRoutes()){const p=project(lonOf(a.x),latOf(a.y));if(!p||p[2]<.15)continue;g.fillStyle=a.e>=11?'rgba(150,235,255,.95)':'rgba(255,255,255,.9)';g.fillRect(p[0]-1,p[1]-1,2.2,2.2)}
  st.hit=[];
  for(const t of towns){const p=project(lonOf(t.x),latOf(t.y));if(!p)continue;const pop=tpop(t),r=clamp(2.2+Math.log10(pop+1)*1.25,2.5,9)*(.6+.4*p[2]),cap=t.k.capital===t;
   if(t.plague){g.strokeStyle='rgba(150,190,70,.9)';g.lineWidth=2;g.beginPath();g.arc(p[0],p[1],r+4+2*Math.sin(time*4),0,7);g.stroke()}g.fillStyle=t.k.color;g.strokeStyle='#fff';g.lineWidth=cap?2:1.2;g.beginPath();g.arc(p[0],p[1],r,0,7);g.fill();g.stroke();st.hit.push([p[0],p[1],r+6,t]);
   if(p[2]>.35&&(cap||tp>1.6)){g.font=(cap?'600 ':'')+(cap?13:11)+'px Georgia,serif';g.strokeStyle='rgba(8,14,22,.85)';g.lineWidth=3;g.strokeText(t.name,p[0],p[1]-r-4);g.fillStyle='#f3ead6';g.fillText(t.name,p[0],p[1]-r-4)}}
  g.textAlign='left'}
 function loop(){if(!st.on)return;st.idle+=1/60;if(!st.drag&&st.idle>4)st.yaw+=.0016;render();requestAnimationFrame(loop)}
 function open(lon,lat,R){st.on=true;window.globeOn=true;cv.hidden=false;if(lon!==undefined){st.yaw=lon;st.pitch=clamp(lat,-1.25,1.25)}st.R=clamp(R||baseR(),baseR()*.6,GZ*W/LONR*1.5);st.idle=0;size();buildTex();
  document.body.classList.add('globe');status('The world from afar. Drag to turn the globe; scroll in or double-click to come down to the land.');requestAnimationFrame(loop)}
 function land(lon,lat,s){const x=clamp((lon/LONR+.5)*W,2,W-2),y=clamp((.5-lat/LATR)*H,2,H-2);st.on=false;window.globeOn=false;cv.hidden=true;document.body.classList.remove('globe');
  cam.s=clamp(s||12,Math.max(minZ(),GZ),MAXZ);cam.x=x-vw/cam.s/2;cam.y=y-vh/cam.s/2;clampCam();
  const out=Math.abs(lon)>LONR/2||Math.abs(lat)>LATR/2;status(out?'Open ocean lies that way; this is the nearest water you can shape.':'Down on the land. Zoom far out to return to the globe.')}
 function fromFlat(){const cxw=cam.x+vw/cam.s/2,cyw=cam.y+vh/cam.s/2;open(lonOf(cxw),latOf(cyw),GZ*W/LONR)}
 /* zooming the flat map out past its limit lifts the view off the surface */
 const flatZoom=zoomAt;window.zoomAt=function(sx,sy,f){if(st.on){gz(sx,sy,f);return}if(f<1&&cam.s*f<GZ){fromFlat();return}flatZoom(sx,sy,f)};
 function gz(sx,sy,f){if(f<1&&st.R<=baseR()*.62&&window.SPACE){window.SPACE.open();return}const at=unproject(sx,sy);st.R=clamp(st.R*f,baseR()*.6,1e5);st.idle=0;if(tilePx()>=GZ*1.25){const c=at||[st.yaw,st.pitch];land(c[0],c[1],GZ*1.3)}}
 cv.addEventListener('wheel',e=>{e.preventDefault();gz(e.clientX,e.clientY,Math.exp(-e.deltaY*.0015))},{passive:false});
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);st.drag=[e.clientX,e.clientY];st.moved=0;st.idle=0});
 cv.addEventListener('pointermove',e=>{if(!st.drag)return;const dx=e.clientX-st.drag[0],dy=e.clientY-st.drag[1];st.drag=[e.clientX,e.clientY];st.moved+=Math.abs(dx)+Math.abs(dy);st.yaw-=dx/st.R;st.pitch=clamp(st.pitch+dy/st.R,-1.25,1.25);st.idle=0});
 const up=e=>{if(!st.drag)return;st.drag=null;if(st.moved<5&&st.hit){const h=st.hit.find(q=>Math.hypot(q[0]-e.clientX,q[1]-e.clientY)<q[2]);if(h)land(lonOf(h[3].x),latOf(h[3].y),16)}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',()=>st.drag=null);
 cv.addEventListener('dblclick',e=>{const c=unproject(e.clientX,e.clientY);if(c)land(c[0],c[1],14)});
 $('zoom').addEventListener('click',e=>{if(!st.on)return;const b=e.target.closest('button');if(!b)return;e.stopImmediatePropagation();gz(vw/2,vh/2,+b.dataset.z)},true);
 $('gbtn').addEventListener('click',()=>{if(st.on)land(st.yaw,st.pitch,12);else fromFlat()});
 addEventListener('resize',()=>{if(st.on)size()});
 /* a restored world is first seen from afar, turned to face its oldest capital */
 setTimeout(()=>{if(!st.on&&towns.length&&$('intro').hidden){const c=(kingdoms[0]&&kingdoms[0].capital)||towns[0];open(lonOf(c.x),latOf(c.y)*.6+.15,baseR())}},700);
 return{open,land,st,fromFlat,project,unproject,render}})();
