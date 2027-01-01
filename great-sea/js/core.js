'use strict';
/* ===== The Great Sea — world state and simulation (no drawing here) ===== */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const fmt=n=>Math.floor(n).toLocaleString('en-US');
const pick=a=>a[Math.floor(Math.random()*a.length)];
function roman(n){const r=[[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let s='';for(const[v,c]of r)while(n>=v){s+=c;n-=v}return s}
function hash2(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const a=hash2(xi,yi),b=hash2(xi+1,yi),c=hash2(xi,yi+1),d=hash2(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
/* hooks the interface fills in; the simulation runs without them */
let askGov=true;
const UI={govern:null,toast(){},sound(){},age(){},status(){},monarch(k,a,b,done){done(Math.random()<.5?a:b)}};

/* ---------- world ---------- */
const type=new Uint8Array(N),elev=new Float32Array(N),elevS=new Float32Array(N),dep=new Uint8Array(N),rnd=new Float32Array(N),townMask=new Uint8Array(N);
for(let i=0;i<N;i++)rnd[i]=hash2(i,7919);
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
const isWaterT=t=>t===SEA||t>=FRESH;
let dirty=null,terrV=1;let routeV=1;function passC(t){return t===SEA||t===FRESH?0:t===RAPIDS?1:t===MOUNT?2:3}
function markDirty(x0,y0,x1,y1){if(!dirty)dirty={x0,y0,x1,y1};else{dirty.x0=Math.min(dirty.x0,x0);dirty.y0=Math.min(dirty.y0,y0);dirty.x1=Math.max(dirty.x1,x1);dirty.y1=Math.max(dirty.y1,y1)}}
function elevFor(x,y,t){return t===MOUNT?.72+.5*vnoise(x*.4,y*.4)+.18*vnoise(x*1.1,y*1.1):t===HILLS?.3+.32*vnoise(x*.4+50,y*.4):TERR[t].e}
function setTile(x,y,t,forceDep){
 if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;
 if(isWaterT(t)&&townMask[i])return;
 if(type[i]===t&&forceDep===undefined)return;
 if(passC(type[i])!==passC(t))routeV++; /* routes only change when water, rapids or mountains appear or go */
 type[i]=t;elev[i]=elevFor(x,y,t);terrV++;
 if(forceDep!==undefined)dep[i]=forceDep;
 else if(t===HILLS||t===MOUNT){if(!dep[i]&&Math.random()<(t===MOUNT?.05:.03))dep[i]=1+Math.floor(Math.random()*(t===MOUNT?5:4))}
 else dep[i]=0;
 markDirty(x,y,x,y);
}
function smoothElev(x0,y0,x1,y1){x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(W-1,x1);y1=Math.min(H-1,y1);
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){let s=0,w=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const q=(dx?1:2)*(dy?1:2);s+=elev[yy*W+xx]*q;w+=q}elevS[y*W+x]=s/w}}
function isLand(x,y){x=Math.floor(x);y=Math.floor(y);return x>=0&&y>=0&&x<W&&y<H&&!isWaterT(type[y*W+x])}
function tAt(x,y){x=Math.floor(x);y=Math.floor(y);return x>=0&&y>=0&&x<W&&y<H?type[y*W+x]:SEA}

/* ---------- routes: a distance map to each town. mode bit 1 = has boats, bit 2 = an invading army (mountains block it) ---------- */
const fieldCache=new Map();
function getField(t,mode){const key=t.id*4+mode;const c=fieldCache.get(key);if(c&&c.v===routeV)return c.d;
 if(!c&&fieldCache.size>=110)fieldCache.delete(fieldCache.keys().next().value); /* drop only the oldest map; walkers may still hold it, so it is never reused */
 const d=c?c.d:new Int16Array(N),q=getField.q||(getField.q=new Int32Array(N));d.fill(-1);let qh=0,qt=0;const boats=mode&1,army=mode&2,s=(t.y|0)*W+(t.x|0);d[s]=0;q[qt++]=s;
 while(qh<qt){const cc=q[qh++],cx=cc%W,cy=(cc/W)|0,nd=d[cc]+1;if(nd>32000)break;
  for(let k=0;k<8;k++){const x=cx+DX[k],y=cy+DY[k];if(x<0||y<0||x>=W||y>=H)continue;const i=y*W+x;if(d[i]>=0)continue;const ty=type[i];
   if(ty===SEA||ty===FRESH){if(!boats)continue}else if(ty===RAPIDS)continue;else if(ty===MOUNT&&army)continue;d[i]=nd;q[qt++]=i}}
 if(!c)fieldCache.set(key,{v:routeV,d});else c.v=routeV;return d}
function stepTo(o,tx,ty,st){const dx=tx-o.x,dy=ty-o.y,d=Math.hypot(dx,dy);if(Math.abs(dx)>.02)o.dir=dx<0?-1:1;o.mv=1;if(d<=st){o.x=tx;o.y=ty;return true}o.x+=dx/d*st;o.y+=dy/d*st;return false}
/* walk one step toward town t. returns 1 arrived, 0 moving, -1 no route */
function nav(o,t,mode,sp,ox,oy){const key=t.id*4+mode;
 if(!o.f||o.fk!==key||(o.fv!==routeV&&year-o.ft>1.5)){o.f=getField(t,mode);o.fk=key;o.fv=routeV;o.ft=year;o.wp=null}
 const f=o.f,cx=clamp(o.x|0,0,W-1),cy=clamp(o.y|0,0,H-1),d0=f[cy*W+cx];
 /* an army on its last stretch walks straight at a spot beside the town. If that line crosses sea, a lake or mountains it used to freeze there and then go home; now it has arrived as soon as it can get no closer */
 if(d0<0){if(ox&&(o.x-t.x)**2+(o.y-t.y)**2<(Math.abs(ox)+9)**2)return 1;
  /* standing on ground that cannot be crossed (it strayed onto rapids, a lake or rock): step off onto the nearest good tile and carry on, instead of giving up */
  let bx=-1,by=-1,bv=1e9;for(let yy=cy-2;yy<=cy+2;yy++)for(let xx=cx-2;xx<=cx+2;xx++){if(xx<0||yy<0||xx>=W||yy>=H)continue;const v=f[yy*W+xx];if(v>=0&&v<bv){bv=v;bx=xx;by=yy}}
  if(bx<0)return -1;o.wp=null;stepTo(o,bx+.5,by+.5,Math.max(sp,.05));return 0}
 if(d0<=Math.max(2,Math.abs(ox||0)+2)){const tx=t.x+(ox||0),ty=t.y+(oy||0),dx=tx-o.x,dy=ty-o.y,dd=Math.hypot(dx,dy);
  if(ox&&dd>sp){const nx=clamp((o.x+dx/dd*Math.max(sp,.8))|0,0,W-1),ny=clamp((o.y+dy/dd*Math.max(sp,.8))|0,0,H-1);if(f[ny*W+nx]<0)return 1}
  return stepTo(o,tx,ty,sp)?1:0}
 if(!o.wp||(Math.abs(o.x-o.wp[0])<.06&&Math.abs(o.y-o.wp[1])<.06)){let b=-1,bd=d0;for(let k=0;k<8;k++){const x=cx+DX[k],y=cy+DY[k];if(x<0||y<0||x>=W||y>=H)continue;const v=f[y*W+x];if(v>=0&&v<bd){bd=v;b=k}}
  if(b<0)return -1;o.wp=[cx+DX[b]+.5,cy+DY[b]+.5]}
 stepTo(o,o.wp[0],o.wp[1],sp);return 0}
/* can army a get to town t? an army standing at its own town asks that town's one route map (routes run both ways) instead of building a map for every target */
function canReach(a,t,mode){const h=a.home;if(h&&h.k===a.k&&(a.x-h.x)**2+(a.y-h.y)**2<144&&reachable(a.x,a.y,h,mode)){const f=getField(h,mode);return f[clamp(t.y|0,0,H-1)*W+clamp(t.x|0,0,W-1)]>=0}return reachable(a.x,a.y,t,mode)}
function reachable(x,y,t,mode){const f=getField(t,mode);return f[clamp(y|0,0,H-1)*W+clamp(x|0,0,W-1)]>=0}
/* tile list from idx back to town t */
function pathBetween(t,idx,mode){const f=getField(t,mode);if(f[idx]<0)return null;const p=[idx];let c=idx,g=0;
 while(f[c]>0&&g++<6000){const cx=c%W,cy=(c/W)|0;let b=-1,bd=f[c];for(let k=0;k<8;k++){const x=cx+DX[k],y=cy+DY[k];if(x<0||y<0||x>=W||y>=H)continue;const i=y*W+x;if(f[i]>=0&&f[i]<bd){bd=f[i];b=i}}if(b<0)break;c=b;p.push(c)}return p}
function followPath(o,dir,sp){const p=o.path;if(!p)return true;for(let g=0;g<3;g++){if(o.pi<0||o.pi>=p.length)return true;const i=p[o.pi];if(stepTo(o,(i%W)+.5,((i/W)|0)+.5,sp)){o.pi+=dir;sp=0}else return false}return o.pi<0||o.pi>=p.length}

/* ---------- state ---------- */
let year=0,idc=1,autoWar=true,genAttack=true,digestY=50;
const towns=[],kingdoms=[],agents=[],armies=[],battles=[],major=[],minor=[],usedNames=new Set();
const POPTH=[120,500,2000,8000,30000,100000];
function freshName(pool){const f=pool.filter(n=>!usedNames.has(n));let n;if(f.length)n=pick(f);else{let i=2;const b=pick(pool);while(usedNames.has(b+' '+roman(i)))i++;n=b+' '+roman(i)}usedNames.add(n);return n}
/* the oldest great events are no longer thrown away: they are folded into one short entry per century, kept for good */
const annals=[];
function foldAnnals(ev){for(const e of ev){const c=Math.floor(e.y/100)*100;let A=annals.length&&annals[annals.length-1].c===c?annals[annals.length-1]:null;if(!A){A=annals.find(q=>q.c===c);if(!A){A={c,w:0,t:0,p:0,k:[]};annals.push(A)}}const m=e.m;
  if(/ goes to war against | strikes back at /.test(m))A.w++;else if(/ takes .+? from |falls to .+? without a fight|has its revenge on /.test(m))A.t++;else if(/ breaks out in /.test(m))A.p++;
  else if(/is no more|found their first settlement|enters |becomes an? |is destroyed|Planetary Bomb|become allies|a new society|dies out|grows hot|grows cold|launches a starship|land on /.test(m)&&A.k.length<8)A.k.push(e.y+' '+m.slice(0,150))}
 if(annals.length>3000)annals.splice(0,annals.length-3000)}
function note(k,m,big){if(planets.length>1&&curP)m='['+curP.name+'] '+m;const e={y:Math.floor(year),k:k?k.name:'',c:k?k.color:'#e2b657',m};const a=big?major:minor;a.push(e);if(a.length>(big?1500:500)){const old=a.splice(0,100);if(big)foldAnnals(old)}if(k&&big){k.log.push(e);if(k.log.length>60)k.log.shift()}}
const tpop=t=>t.prof.farmer+t.prof.baker+t.prof.smith+t.prof.noble+t.prof.common;
const tech=e=>1+e*.6;
function govName(k){return GOV[k.gov].n}
function kTitle(k){if(k.rogue&&!k.towns.length)return 'following of the rogue sorcerer '+k.sname;if(k.exp&&!k.towns.length)return 'expedition of '+k.name;return GOV[k.gov].n+' of '+k.name}
function leadTitle(k){return GOV[k.gov].lead[k.ruler&&k.ruler.female?1:0]}

/* ---------- rulers and governments ---------- */
function makeCand(k){const e=k.era,female=Math.random()<.3,r=()=>1+Math.floor(Math.random()*10);
 const c={name:pick(female?FN[e]:MN[e]),female,age:18+Math.floor(Math.random()*30),war:r(),stew:r(),dip:r(),learn:r(),lean:pick(Object.keys(LEAN)),trait:pick(TRAITS),seed:Math.floor(Math.random()*1e9)};
 /* give each a clear strength and weakness */
 const ks=['war','stew','dip','learn'],hi=pick(ks),lo=pick(ks.filter(x=>x!==hi));c[hi]=Math.max(c[hi],8);c[lo]=Math.min(c[lo],3);return c}
function newRuler(k,cand){const c=cand||makeCand(k),mon=GOV[k.gov].mon;
 if(mon){k.regnal[c.name]=(k.regnal[c.name]||0)+1;const n=k.regnal[c.name];c.full=c.name+(n>1?' '+roman(n):'')}else c.full=c.name;
 k.ruler=c;k.consort=mon?pick(c.female?MN[k.era]:FN[k.era]):'';k.reignStart=year;k.reignEnd=year+(mon?14+Math.random()*32:5+Math.random()*9);k.rulerN=(k.rulerN||0)+1}
function chooseGov(k){const e=k.era,p=k.gov,r=k.ruler||{},rich=k.treasury>k.pop*1.5,T=k.towns.length,warShare=k.eraWarY/Math.max(20,year-k.eraStart);
 switch(e){
 case 0:return'band';
 case 1:return k.pop>=120?'palace':'chiefdom';
 case 2:return r.lean==='nobles'||(p==='palace'&&Math.random()<.4)?'oligarchy':'tribalk';
 case 3:if(k.conq>=2||T>=5)return'empire';if(T<=2&&k.boats&&rich)return'democracy';if(p==='oligarchy')return'republic';return r.lean==='reform'?'republic':'kingdom';
 case 4:return r.lean==='faith'&&T<=2?'theocracy':'warband';
 case 5:if(k.boats&&rich&&T<=3)return'merchant';return'feudal';
 case 6:return p==='merchant'?'merchant':'centralm';
 case 7:if(p==='merchant')return'republic2';return r.lean==='reform'||(rich&&r.lean!=='crown')?'constitutional':'absolute';
 case 8:if(p==='absolute')return Math.random()<.5?'republic2':'constitutional';if(k.conq>=3)return'empire2';return p==='republic2'?'republic2':'constitutional';
 case 9:if(!rich&&warShare>.1&&Math.random()<.45)return'communist';if(warShare>.25||(r.war>=9&&p!=='constitutional'))return'dictatorship';if(p==='republic2')return'parliamentary';if(p==='empire2')return'republic2';
  return warShare>.08||Math.random()<.6?'parliamentary':'constitutional'; /* most crowns fall between 1914 and 1945; a few survive as figureheads */
 case 10:if(p==='communist'&&Math.random()<.4)return'communist';if(p==='parliamentary')return rich?'socialdem':'federal';return'parliamentary';
 default:return (r.learn||0)>=8?'technocracy':'union'}}
/* the forms of government open to a society in each age, as they were in Europe */
const GOVOPT=[['band'],['chiefdom','palace'],['tribalk','oligarchy'],['kingdom','republic','democracy','empire'],['warband','theocracy'],['feudal','merchant','theocracy'],['centralm','merchant'],['absolute','constitutional','republic2'],['constitutional','republic2','empire2'],['parliamentary','communist','dictatorship','constitutional'],['parliamentary','socialdem','federal','communist'],['union','federal','technocracy']];
function decideGov(k,lean,why,after){const o=GOVOPT[k.era].slice();if(!o.includes(lean))o.unshift(lean);if(o.length>4)o.length=4;
 if(askGov&&UI.govern&&o.length>1){k.choosing=true;UI.govern(k,o,lean,why,g=>{k.choosing=false;setGov(k,g,g===lean?why:(why?why+', ':'')+'by the choice of its people');if(after)after()})}else{setGov(k,lean,why);if(after)after()}}
function setGov(k,g,why){if(k.gov===g)return;k.govY=year;k.sys=null;const was=GOV[k.gov].mon,old=k.gov;k.gov=g;const G=GOV[g];
 if(was!==G.mon||!k.ruler)newRuler(k);
 if(old)note(k,k.name+' becomes '+(/^[AEIOU]/.test(G.n)?'an ':'a ')+G.n.toLowerCase()+(why?' '+why:'')+'. '+G.d,true)}

function newKingdom(){const used=kingdoms.map(k=>k.cult);let cs=CULT.filter(c=>!used.includes(c));if(!cs.length)cs=CULT;const c=pick(cs);
 const k={id:idc++,cult:c,name:freshName(c.k),color:KCOL[idc%KCOL.length],era:0,eraStart:year,eraWarY:0,towns:[],treasury:0,peace:0,warT:0,regnal:{},log:[],capital:null,pop:0,army:0,income:0,genCD:20,hist:[],founded:year,gov:'band',ruler:null,consort:'',stage:0,boats:false,conq:0,minerN:0,metal:[0,0,0,0,0,0],st:null,choosing:false};
 for(const c2 of KCOL)if(!kingdoms.some(q=>q.color===c2)){k.color=c2;break}
 kingdoms.push(k);newRuler(k);return k}

/* ---------- towns ---------- */
function siteOK(x,y){if(x<3||y<3||x>=W-3||y>=H-3)return false;const t=type[y*W+x];if(isWaterT(t)||t===MOUNT)return false;
 for(const o of towns)if((o.x-x)**2+(o.y-y)**2<144)return false;return true}
function siteScore(x,y){let s=0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const t=type[yy*W+xx];s+=TERR[t].ar+(t===FRESH?.5:t===SEA?.15:0)}return s}
/* towns are named in the manner of their founders' age */
function townName(k){return freshName(k.era>=11?FUTN:k.era>=9?MODN:k.cult.t)}
/* ---- plagues ---- */
function wetNear(t){const cx=Math.floor(t.x),cy=Math.floor(t.y);for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H)continue;const q=type[y*W+x];if(q===MARSH||q===FRESH)return true}return false}
/* share of a town that one outbreak kills = base lethality x exposure of its age x medicine x crowding x immunity of survivors */
function plagueToll(t,D){const k=t.k,e=k.era;if(D.gone!==undefined&&e>=D.gone)return 0;let m=D.m*(D.id==='flu'?Math.max(.6,SUSC[e]):SUSC[e]);
 if(D.vac!==undefined&&e>=D.vac)m*=.12;if(D.cure!==undefined&&e>=D.cure)m*=.1;
 if(D.crowd)m*=.75+.35*Math.min(1.2,t.press||0);if(D.war&&k.warT>0)m*=1.8;if(D.water&&t.fresh>0)m*=1.15;
 const last=t.imm&&t.imm[D.id];if(last!==undefined&&year-last<40)m*=.25;else if(!(k.met&&k.met[D.id]))m*=1.3; /* a people that has never met the disease has no resistance at all */
 {const hl=t.jobs&&t.jobs.healer||0;if(hl)m*=Math.max(.4,1-.1*hl)} /* healers tend the sick */
 return Math.min(.92,m)}
function infect(t,id,from){const D=PLAGUES.find(q=>q.id===id);if(!D||t.plague)return 'busy';if(D.marsh&&!wetNear(t))return 'dry';const m=plagueToll(t,D);if(m<=.0005)return 'immune';
 t.plague={id,t0:year,dur:D.dur*(.8+Math.random()*.4),m,p0:tpop(t),dead:0};if(!t.k.met)t.k.met={};const first=!t.k.met[id];t.k.met[id]=1;
 note(t.k,D.n+(from?' reaches '+t.name+' from '+from.name:' breaks out in '+t.name)+(first?', among a people who have never known it':'')+'.',!from||first||tpop(t)>200);if(!from)UI.toast(D.n+' breaks out in '+t.name);return 'ok'}
/* An outbreak runs the course of a real epidemic (the SIR model): a few cases, then each sick person infects R0 others while the susceptible last,
   a peak when too few remain to infect, a long decline and burn-out. S, I and R are shares of the town: susceptible, sick now, and recovered or dead. */
const PR0={smallpox:5,plague:3,cholera:2.5,measles:12,flu:2,typhus:2.5,malaria:1.6,tb:1.5};
function plagueStart(P,D){const R0=PR0[D.id]||2.5,i0=.01;let z=.5;for(let n=0;n<40;n++)z=(1-i0)*(1-Math.exp(-R0*(z+i0)));
 P.R0=R0;P.g=(2*Math.log(1/i0)/(R0-1)+5)/P.dur;P.cfr=Math.min(.98,P.m/Math.max(.05,z+i0));P.S=1-i0;P.I=i0;P.R=0;P.peak=0;P.ph='outbreak';P.cases=i0}
/* the hand of the player: an outbreak stopped at once, the sick recovering and immune */
function endPlague(t,quiet){const P=t.plague;if(!P)return false;const D=PLAGUES.find(q=>q.id===P.id);if(!t.imm)t.imm={};t.imm[P.id]=year;t.plague=null;
 if(!quiet)note(t.k,D.n+' is lifted from '+t.name+' all at once: the sick recover, with '+Math.round(P.dead)+' dead of '+Math.round(P.p0)+'.',true);return true}
function endAllPlagues(){let n=0;for(const t of towns)if(endPlague(t,true))n++;for(const p of planets)if(p!==curP&&p.st&&p.st.towns)for(const t of p.st.towns)if(t.plague){if(!t.imm)t.imm={};t.imm[t.plague.id]=year;t.plague=null;n++}
 if(n)note(null,'Every plague is lifted at once: '+n+' settlement'+(n>1?'s are':' is')+' freed of sickness.',true);return n}
function plaguePhase(P){return P.ph==='outbreak'?'first cases':P.ph==='spreading'?'spreading fast':P.ph==='peak'?'at its height':P.ph==='waning'?'waning':'burning out'}
function updatePlague(t,dtY){const P=t.plague,D=PLAGUES.find(q=>q.id===P.id),k=t.k;if(P.S===undefined)plagueStart(P,D);
 const g=P.g,b=P.R0*g,n=Math.max(1,Math.ceil(dtY*b*6)),h=dtY/n;let rem=0;const I0=P.I;
 for(let s=0;s<n;s++){const ni=Math.min(P.S,b*P.S*P.I*h),nr=Math.min(P.I+ni,g*P.I*h);P.S-=ni;P.I+=ni-nr;P.R+=nr;rem+=nr;P.cases+=ni}
 const die=Math.min(tpop(t)*.98,rem*P.cfr*P.p0);losePeople(t,die);P.dead+=die;if(k.st)k.st.plague=(k.st.plague||0)+die;
 /* garrisons sicken too */
 if(rem>0)for(const a of armies)if(a.k===k&&!a.dead&&!a.pack&&(a.x-t.x)**2+(a.y-t.y)**2<40)for(const u in a.units)a.units[u]*=Math.max(0,1-rem*P.cfr*.8);
 /* the stages of the epidemic */
 const was=P.ph;if(P.I>P.peak)P.peak=P.I;
 if(P.I>I0)P.ph=P.cases<.06?'outbreak':'spreading';else if(P.I>=P.peak*.8)P.ph='peak';else P.ph=P.I<Math.max(.004,P.peak*.12)?'ending':'waning';
 if(was!==P.ph&&P.ph==='spreading')note(k,D.n+' spreads through '+t.name+': the sick double in number again and again.',false);
 if(was!==P.ph&&(P.ph==='peak'||P.ph==='waning')&&!P.told){P.told=1;note(k,D.n+' is at its height in '+t.name+': about '+Math.round(P.I*P.p0)+' lie sick at once and '+Math.round(P.dead)+' are dead.',P.dead/P.p0>.08)}
 if(was!==P.ph&&P.ph==='waning')note(k,D.n+' begins to wane in '+t.name+'; most who could catch it have had it.',false);
 /* it travels along roads, with armies and aboard ships, most readily when many are sick */
 P.sT=(P.sT||0)+dtY;if(P.sT>=1){P.sT-=1;const reach=(D.marsh?16:26)+(t.boats>0||k.boats?30:0)+k.era*2,press=Math.min(1.5,P.I/.08);
  for(const o of towns){if(o===t||o.plague)continue;const d=Math.hypot(o.x-t.x,o.y-t.y);if(d>reach)continue;if(Math.random()<D.sp*press*(o.k===k?1:.5)*(1-d/reach)*(k.warT>0&&D.war?1.6:1))infect(o,P.id,t)}}
 const el=year-P.t0;if((P.I<.002&&el>P.dur*.3)||el>P.dur*3||tpop(t)<3){if(!t.imm)t.imm={};t.imm[P.id]=year;t.plague=null;const sh=P.dead/Math.max(1,P.p0);
  note(k,D.n+' burns out in '+t.name+' after '+Math.max(1,Math.round(el))+' years: '+Math.round(P.cases*P.p0)+' fell sick and '+Math.round(P.dead)+' died, '+(sh>=.3?'a devastation':sh>=.1?'a heavy toll':'a light toll')+' among '+Math.round(P.p0)+' people.',sh>=.1)}}
/* continents: every landmass is found by flood fill and given a name that it keeps as it grows */
const CONTN=shortNames(['Thule','Serica','Colchis','Albion','Scythia','Dilmun','Magan','Aratta','Elam','Gutium','Tukrish','Bactria','Sogdia','Hyrcan','Meluhha','Punt','Ophir','Lydia','Kush','Tarshish','Sheba','Makkan','Subar','Amurru','Hesper','Cathay','Zabag','Seres','Gades','Marhash','Lullubu','Thrace','Elysion','Avalon','Hibern','Tartess']);
let continents=[],contDone=false;const contId=new Int16Array(N);
function surveyLand(){contDone=true;contId.fill(0);const st=new Int32Array(N),found=[];
 for(let s=0;s<N;s++){if(type[s]===SEA||contId[s])continue;let n=0,top=0,sx=0,sy=0;const id=found.length+1,tiles=[];st[top++]=s;contId[s]=id;
  while(top){const i=st[--top],x=i%W,y=(i/W)|0;n++;sx+=x;sy+=y;if(tiles.length<6000||n%7===0)tiles.push(i);
   if(x>0&&type[i-1]!==SEA&&!contId[i-1]){contId[i-1]=id;st[top++]=i-1}if(x<W-1&&type[i+1]!==SEA&&!contId[i+1]){contId[i+1]=id;st[top++]=i+1}
   if(y>0&&type[i-W]!==SEA&&!contId[i-W]){contId[i-W]=id;st[top++]=i-W}if(y<H-1&&type[i+W]!==SEA&&!contId[i+W]){contId[i+W]=id;st[top++]=i+W}}
  const cx=sx/n,cy=sy/n;let b=s,bd=1e9;for(const i of tiles){const d=((i%W)-cx)**2+(((i/W)|0)-cy)**2;if(d<bd){bd=d;b=i}}
  found.push({id,area:n,ax:b%W,ay:(b/W)|0,name:'',isle:n<350})}
 const old=continents.slice().sort((p,q)=>q.area-p.area),taken=new Set();
 for(const f of found.slice().sort((p,q)=>q.area-p.area)){if(f.area<60)continue;
  const o=old.find(o=>!taken.has(o)&&o.name&&contId[o.ay*W+o.ax]===f.id);if(o){taken.add(o);f.name=o.name;f.since=o.since}
  else{f.name=freshName(CONTN);f.since=year}}
 for(const o of old)if(o.name&&!taken.has(o))usedNames.delete(o.name);
 continents=found;return found}
function contAt(x,y){if(!contDone)surveyLand();x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=W||y>=H)return null;let id=contId[y*W+x];if(!id&&type[y*W+x]!==SEA){surveyLand();id=contId[y*W+x]}return id?continents[id-1]:null}
function contName(x,y){const c=contAt(x,y);return c&&c.name?(c.isle?'the isle of ':'')+c.name:''}
/* what a site is worth to a realm: its farmland and water, plus timber, stone and above all ore */
function siteWorth(x,y){let s=siteScore(x,y);for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const i=yy*W+xx,t=type[i];if(t===FOREST)s+=.12;else if(t===HILLS||t===MOUNT)s+=.1;if(dep[i]&&!isWaterT(t))s+=2.5}return s}
/* when one realm sends settlers out, its neighbours hear of it and hurry to the same country */
function raceCall(k,x,y){for(const o of kingdoms){if(o===k||(o.race&&year-o.race.yr<25)||(o.pop||0)<45)continue;const t=nearestTown(x,y,q=>q.k===o);if(!t||(t.x-x)**2+(t.y-y)**2>75*75)continue;
  o.race={x,y,yr:year,vs:k.id};t.settleCD=Math.min(t.settleCD,1+Math.random()*3);note(o,o.name+' hears that '+k.name+' is settling new country and sends its own people to claim a share.',true)}}
function landLine(x0,y0,x1,y1){const n=Math.ceil(Math.hypot(x1-x0,y1-y0)*2);for(let i=0;i<=n;i++)if(!isLand(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n))return false;return true}
function findSite(x,y,rad){let best=null,bs=-1e9;x=Math.floor(x);y=Math.floor(y);
 for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){const xx=x+dx,yy=y+dy;if(!siteOK(xx,yy))continue;const s=siteScore(xx,yy)-Math.hypot(dx,dy)*2.5;if(s>bs&&landLine(x+.5,y+.5,xx+.5,yy+.5)){bs=s;best=[xx,yy]}}return best}
function makeSlots(){const a=[];for(let i=0;i<120;i++){const an=i*2.39996+Math.random()*.3,r=.7*Math.sqrt(i+2.5)+Math.random()*.15;a.push({dx:Math.cos(an)*r,dy:Math.sin(an)*r*.78,v:Math.random()})}return a}
function defaultCrop(e){return e>=3?'wheat':'emmer'}
function foundTown(x,y,k,people){
 const isNew=!k;if(!k)k=newKingdom();
 const t={id:idc++,name:townName(k),x:x+.5,y:y+.5,k,prof:Object.assign({farmer:0,baker:0,smith:0,noble:0,common:0},people),K:20,np:0,crops:[defaultCrop(k.era)],buildings:[],slots:makeSlots(),
  metal:[0,0,0,0,0,0],boats:0,boat:null,sorc:false,minerN:0,lastMiner:-99,growth:0,hist:[],founded:year,lastH:Math.floor(year),aiT:1+Math.random()*3,scanT:0,settleCD:30,threat:-99,
  arable:0,wood:0,stone:0,fresh:0,dep:[0,0,0,0,0,0],ores:[],shore:null,forestT:-1,rad:5.5,limit:'',drawN:-1,drawList:null,amb:[],
  fields:Array.from({length:30},(_,i)=>{const an=i*.61*Math.PI+Math.random()*.5,r=3.2+(i%6)*.75+Math.random()*.5;return{dx:Math.cos(an)*r,dy:Math.sin(an)*r*.8,rot:(Math.random()-.5)*.9,w:1+Math.random()*.9,h:.7+Math.random()*.5}})};
 for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H&&dx*dx+dy*dy<=7)townMask[yy*W+xx]=1}
 k.towns.push(t);towns.push(t);scanTown(t);harvest(t);
 if(!k.capital)k.capital=t;
 if(isNew){note(k,'The people of '+k.name+' found their first settlement, '+t.name+', and govern themselves as a '+GOV[k.gov].n.toLowerCase()+'.',true);UI.toast(t.name+' is founded — '+kTitle(k));UI.sound('found')}
 else{note(k,'Settlers from '+k.name+' found '+t.name+'.',k.towns.length<=3);UI.toast('Settlers of '+k.name+' found '+t.name)}
 if(k.st)k.st.towns++;
 return t}
function scanTown(t){const p=tpop(t),R=t.rad=5.5+t.k.era*.55+Math.min(3,Math.log10(p+1))+(t.ext||0),R2=R*R,cx=Math.floor(t.x),cy=Math.floor(t.y),rr=Math.ceil(R)+7;
 let ar=0,wood=0,stone=0,fresh=0,shore=null,sd=1e9,ft=-1,fd=1e9;const d=[0,0,0,0,0,0],ores=[];
 for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H)continue;const i=y*W+x,ty=type[i],d2=dx*dx+dy*dy;
  if(dep[i]&&!isWaterT(ty)&&d2<=(R+7)*(R+7))ores.push({i,d:dep[i],r:d2});
  if(ty===FOREST&&d2<fd&&d2<=(R+4)*(R+4)){fd=d2;ft=i}
  if(d2>R2)continue;
  ar+=TERR[ty].ar;if(ty===FOREST)wood++;if(ty===HILLS||ty===MOUNT)stone++;if(ty===FRESH||ty===RAPIDS)fresh++;if(dep[i])d[dep[i]]++;
  if(!isWaterT(ty)&&d2>=9&&d2<sd){let w=false;for(let k=0;k<4;k++){const xx=x+DX[k],yy=y+DY[k];if(xx>=0&&yy>=0&&xx<W&&yy<H){const q=type[yy*W+xx];if(q===SEA||q===FRESH){w=true;break}}}if(w){sd=d2;shore=[x+.5,y+.5]}}}
 ores.sort((a,b)=>a.r-b.r);t.arable=ar;t.wood=wood;t.stone=stone;t.fresh=fresh;t.dep=d;t.ores=ores.slice(0,24);t.shore=shore;t.forestT=ft}
/* when fields are planted one by one, the town's crop list is whatever its working fields hold */
function syncCrops(t){const n=Math.max(1,t.nf||1),set=[];for(let i=0;i<Math.min(n,t.fields.length);i++){const id=t.fields[i].crop;if(id&&!set.includes(id))set.push(id)}if(set.length)t.crops=set}
function cropFactor(t,e){const cs=t.crops.map(id=>CROPS.find(c=>c.id===id)).filter(c=>c&&c.era<=e);if(!cs.length)return .8;let s=0;for(const c of cs)s+=c.y;return s/cs.length*(1+.06*(Math.min(cs.length,4)-1))}
function harvest(t){const k=t.k,e=k.era,cf=cropFactor(t,e),byF=t.prof.farmer*FEED[e],byL=t.arable*HA_TILE/happ(k); /* people the land in reach can feed = hectares of farmland / hectares one person needs in this age */
 const np=Math.min(byF,byL)*cf*(t.fresh>0?1.12:1)*(k.warT>0?.85:1);t.limit=byF<byL?'farmers':'land';t.np=np*(1-(t.worn||0));
 /* land that can feed almost no one has nothing left to give: the town loses the small store every settlement otherwise lives on, and its people starve */
 const bare=t.arable<Math.PI*(t.rad||6)*(t.rad||6)*.05&&(t.wood||0)<3&&year-t.founded>2; /* nothing but desert, rock and water in reach */if(bare&&!t.barren){t.barren=true;note(k,'The land around '+t.name+' has nothing left to give: no farmland and no forest. Its people begin to starve.',true);UI.toast(t.name+' has no resources left')}else if(!bare&&t.barren){t.barren=false;note(k,'There is land to farm around '+t.name+' again, and the starving ends.',true)}
 if(t.barren)t.np=0;t.K=(t.barren?0:20)+t.np;if(t.worn>.2)t.limit='worn-out land';if(t.barren)t.limit='no resources left';
 /* the most this landscape can carry: K_max = 20 + A x Y(age) x c x w  (A arable land in reach, Y yield per unit of land in this age, c crop factor, w 1.12 beside fresh water) */
 t.cf=cf;t.Kmax=t.barren?0:20+byL*cf*(t.fresh>0?1.12:1);t.press=tpop(t)/Math.max(t.Kmax,1);
 const cash=t.crops.filter(id=>{const c=CROPS.find(c=>c.id===id);return c&&c.cash&&c.era<=e}).length;if(cash)k.treasury+=cash*t.prof.farmer*.03*(1+e*.3)}
function townRad(t){const n=clamp(Math.ceil(tpop(t)/PERHOUSE[t.k.era]),1,110);return .7*Math.sqrt(n+12.5)+.7}
function tierOf(t){const p=tpop(t);return p<50?0:p<300?1:p<2000?2:p<20000?3:4}
const TIERN=['Hamlet','Village','Town','City','Metropolis'];
function addPeople(t,n){const S=SHARE[t.k.era],c=1-S[0]-S[1]-S[2]-S[3];t.prof.farmer+=n*S[0];t.prof.baker+=n*S[1];t.prof.smith+=n*S[2];t.prof.noble+=n*S[3];t.prof.common+=n*c}
function losePeople(t,n){const p=tpop(t);if(p<=0)return;const f=Math.max(0,1-n/p);for(const q in t.prof)t.prof[q]*=f}
function removeTown(t){let i=towns.indexOf(t);if(i>=0)towns.splice(i,1);const k=t.k,j=k.towns.indexOf(t);if(j>=0)k.towns.splice(j,1);
 const cx=Math.floor(t.x),cy=Math.floor(t.y);for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=cx+dx,yy=cy+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H)townMask[yy*W+xx]=0}
 for(const a of agents)if(a.town===t){if(a.kind==='civ'||a.kind==='beast')a.town=null;else a.dead=true}
 for(const a of armies)if(a.home===t)a.home=k.towns[0]||null;
 if(k.capital===t)k.capital=k.towns[0]||null;if(!k.towns.length)removeKingdom(k,'its last settlement was abandoned')}
function removeKingdom(k,why){const i=kingdoms.indexOf(k);if(i>=0)kingdoms.splice(i,1);for(const a of armies)if(a.k===k)a.dead=true;note(k,'The '+kTitle(k)+' is no more: '+why+'.',true);UI.toast('The '+kTitle(k)+' is no more')}
function hasB(k,n){return k.towns.some(t=>t.buildings.some(b=>b.done&&b.name===n))}
function eraReqs(k){const e=k.era,P=k.pop,T=k.towns.length,q=[],B=n=>q.push([n+' built',hasB(k,n)]),pop=n=>q.push(['Population of '+fmt(n),P>=n]),
  mine=(d,n)=>q.push([n+' loads of '+DEP[d].toLowerCase()+' mined and carried home ('+Math.min(n,k.metal[d])+' so far)',k.metal[d]>=n]),miners=n=>q.push([n+' dwarf miners at work ('+k.minerN+' now)',k.minerN>=n]);
 if(e<11){const need=Math.round(MINY[e]*(k.ruler?1.15-k.ruler.learn*.03:1));q.push([need+' years spent in the '+ERAS[e].n,year-k.eraStart>=need])}
 /* the Middle Ages, the Renaissance and the Industrial Age each ask for a hundred years of peace, counted within that age */
 if(e===4||e===5||e===6||e===8){const py=Math.max(0,Math.floor(year-k.eraStart-(k.eraWarY||0)));const sc=jobs(k,'scholar'),need=Math.max(50,100-10*sc);q.push([need+' years at peace during the '+ERAS[e].n+' ('+Math.min(need,py)+' so far'+(sc?', shortened by '+sc+' scholar'+(sc>1?'s':''):'')+')',py>=need])}
 switch(e){
 case 0:pop(40);miners(2);mine(1,8);mine(2,8);B('Standing stones');break;
 case 1:pop(120);miners(3);mine(3,20);q.push(['Woodland for smelting charcoal',k.towns.some(t=>t.wood>=5)]);B('Bronze smithy');break;
 case 2:pop(350);q.push(['At least 2 settlements',T>=2],['Stone to quarry (hills or mountains)',k.towns.some(t=>t.stone>0)],['Treasury of 150 to strike coinage',k.treasury>=150]);B('Hillfort');break;
 case 3:pop(600);B('Basilica church');break;
 case 4:pop(1200);q.push(['At least 3 settlements',T>=3]);B('Monastery');break;
 case 5:pop(2500);q.push(['Treasury of 1,500',k.treasury>=1500]);B('Cathedral');break;
 case 6:pop(4000);q.push(['Treasury of 4,000',k.treasury>=4000]);B('University');B('Printing house');break;
 case 7:pop(7000);miners(6);mine(4,60);mine(3,80);B('Academy of Sciences');B('Stock exchange');break;
 case 8:pop(15000);B('Factory');B('Railway station');break;
 case 9:pop(30000);q.push(['30 years of peace',k.peace>=30],['Treasury of 40,000',k.treasury>=40000]);B('Power station');break;
 case 10:pop(60000);q.push(['40 years of peace',k.peace>=40],['Treasury of 150,000',k.treasury>=150000]);B('Research campus');break}
 return q}
function neededOre(k){return k.era===0?[1,2]:k.era===1?[3]:k.era===7?[4,3]:[5,3,1,2,4]}

function townAI(t){const k=t.k,p=tpop(t);
 /* dwarf miners: sent out when there is ore worth having */
 if(t.ores.length&&p>=20&&t.minerN<Math.min(5,1+Math.floor(p/50))&&year-t.lastMiner>12&&t.prof.common+t.prof.farmer>6){
  if(t.prof.common>=1)t.prof.common-=1;else t.prof.farmer-=1;t.lastMiner=year;agents.push({kind:'miner',town:t,x:t.x,y:t.y+.6,state:'seek',t:0,ph:Math.random()*9,dir:1});
  note(k,'A dwarf miner sets out from '+t.name+' to work the nearby ore.',false)}
 /* boats: built when there is shore and forest */
 if(!t.boat&&t.shore&&t.forestT>=0&&p>=((t.press||0)>=.85?16:25)&&t.boats<1+(p>300?1:0)+(p>3000?1:0)){t.boat={prog:0};
  for(let i=0;i<2;i++)agents.push({kind:'wood',town:t,x:t.x,y:t.y+.5,state:'seek',t:i*.6,ph:Math.random()*9,dir:1});
  note(k,t.name+' begins felling trees to build a boat.',false)}
 /* daughter settlements */
 t.settleCD-=3;
 if(t.settleCD<=0){t.settleCD=18;const hun=(t.press||0)>=.85,rc=k.race&&year-k.race.yr<25?k.race:null;
  /* a realm always wants more land, timber and ore; a full one wants it urgently, and one that sees a rival moving wants it now */
  if(((p>.5*t.K&&p>45)||((hun||rc)&&p>30))&&k.towns.length<3+Math.floor(k.era*1.5)+(hun?4:0)&&!agents.some(a=>a.kind==='settler'&&a.k===k)){
   const f=getField(t,k.boats?1:0),far=k.boats?80:hun?36:24;let bx=-1,by=0,bs=0,br=false;
   for(let i=0;i<(hun?110:80);i++){let x,y;const nr=rc&&i<30;if(nr){x=rc.x+Math.round((Math.random()-.5)*(i?22:0));y=rc.y+Math.round((Math.random()-.5)*(i?22:0))}else{const an=Math.random()*6.283,r=14+Math.random()*far;x=Math.floor(t.x+Math.cos(an)*r);y=Math.floor(t.y+Math.sin(an)*r)}
    if(!(x===x&&y===y)||!siteOK(x,y)||f[y*W+x]<0)continue;const sw=siteWorth(x,y);if(sw<(hun||nr?15:20))continue;const sc=sw/(1+Math.hypot(x-t.x,y-t.y)/90)*(nr?1.6:1);if(sc>bs){bs=sc;bx=x;by=y;br=!!nr}}
   if(bx>=0){const n=clamp(Math.floor(p*.08),10,300),path=pathBetween(t,by*W+bx,k.boats?1:0);if(path){losePeople(t,n);
     agents.push({kind:'settler',k,town:t,x:t.x,y:t.y,tx:bx,ty:by,n,path,pi:path.length-1,ph:Math.random()*9,dir:1});t.settleCD=hun||rc?30:45;
     const sea=path.some(q=>isWaterT(type[q]));
     if(hun)note(k,n+' settlers leave crowded '+t.name+(sea?' and set sail to found a colony '+(contName(bx,by)&&contName(bx,by)!==contName(t.x,t.y)?'in '+contName(bx,by)+'.':'across the water.'):' to break new ground.'),sea);
     else note(k,n+' settlers leave '+t.name+(sea?' by sea':'')+' to claim '+(br?'land '+(contName(bx,by)?'in '+contName(bx,by)+' ':'')+'that '+((kingdoms.find(q=>q.id===rc.vs)||{}).name||'a rival')+' also wants.':'new land and its resources'+(contName(bx,by)&&contName(bx,by)!==contName(t.x,t.y)?' in '+contName(bx,by):'')+'.'),sea||br);
     if(rc)k.race=null;else raceCall(k,bx,by)}}}}
}
function updateTown(t,dtY){const k=t.k,E=ERAS[k.era],G=GOV[k.gov];let p=tpop(t);
 const yi=Math.floor(year);if(yi>t.lastH){t.lastH=yi;harvest(t)}
 /* a town with open land beside it spreads out and takes that land for its own */
 t.exT=(t.exT||0)+dtY;if(t.exT>=4){t.exT=0;const pp=tpop(t),want=Math.min(8,1.2*Math.log2(Math.max(1,pp/12))); /* the more people, the more land it takes */if(pp>=15&&(t.ext||0)+.5<=want){const R=(t.rad||6)+1.5;let free=0;
   for(let i=0;i<20;i++){const an=i/20*6.283,x=t.x+Math.cos(an)*R,y=t.y+Math.sin(an)*R;if(x<1||y<1||x>=W-1||y>=H-1)continue;const q=type[Math.floor(y)*W+Math.floor(x)];if(isWaterT(q)||q===MOUNT)continue;
    let taken=false;for(const o of towns)if(o!==t&&(o.x-x)**2+(o.y-y)**2<(o.rad||6)**2){taken=true;break}if(!taken)free++}
   if(free>=5){const first=!t.ext;t.ext=Math.min(8,(t.ext||0)+.5);scanTown(t);harvest(t);
    if(first){note(k,t.name+' has open land beside it and spreads out to take it. The new ground becomes part of the town.',false)}else if(t.ext%2===0)note(k,t.name+' grows again, taking more of the open land around it.',false)}}}
 /* overshoot: a paved-over land pressed to its limit wears out; then it feeds fewer, people die or leave, and the town decays until the land rests */
 if(k.era>=10){const w0=t.worn||0;const landRes=t.arable+(t.wood||0)*.4; /* farmland, plus woodland that can be cleared and worked */
  if((t.press||0)>=.86){if(!t.wearing)t.wornA=landRes;t.wearing=true}else if((t.press||0)<.5&&!(t.decY>30))t.wearing=false; /* past thirty years of decay only new land can save it */
  /* fresh farmland is the cure: give a worn-out town at least a sixth more arable land and it stops decaying and mends quickly */
  if(w0>0&&t.wornA&&landRes>t.wornA*1.16){if(t.wearing||!t.mend){note(k,'New grassland and forest open around '+t.name+'. Its people begin to clear and cultivate the fresh ground; the decay ends and the town begins to mend.',w0>=.2);if(w0>=.2)UI.toast(t.name+' has new land and recovers')}t.wearing=false;t.mend=true;t.wornA=landRes}
  if(t.wearing){t.mend=false;t.worn=Math.min(.65,w0+.012*dtY)}else if(w0>0)t.worn=Math.max(0,w0-(t.mend?.09:.006)*dtY);if(!t.worn)t.mend=false;
  if(w0<.2&&t.worn>=.2){note(k,t.name+' has paved over and used up its land. Harvests fail, people die or leave, and its buildings begin to fall into disrepair.',true);UI.toast(t.name+' is in decay')}
  if(w0>=.2&&t.worn<.2&&t.worn<w0){note(k,'The land around '+t.name+' has rested and recovers; the town rebuilds.',true);for(const b of t.buildings)b.ruin=false}
  /* decay left too long: the dead ground turns to desert, tile by tile, and in the end no one is left alive */
  if(t.worn>=.2){t.decY=(t.decY||0)+dtY;
   /* a hundred years in decay is the end: everyone left is dead and all of its land goes back to desert */
   if(t.decY>=100){const R=Math.ceil((t.rad||6)+1),dead=Math.round(tpop(t));for(let y=Math.floor(t.y-R);y<=t.y+R;y++)for(let x=Math.floor(t.x-R);x<=t.x+R;x++){if(x<0||y<0||x>=W||y>=H||(x-t.x)**2+(y-t.y)**2>R*R)continue;const q=type[y*W+x];if(q!==DESERT&&!isWaterT(q)&&q!==MOUNT){townMask[y*W+x]=0;setTile(x,y,DESERT)}}
    note(k,'After a hundred years of decay '+t.name+' is destroyed. Its last '+fmt(dead)+' people are dead, and the land where it stood is desert again.',true);UI.toast(t.name+' is destroyed after a century of decay');removeTown(t);return}
   if(t.decY>30){const pp=tpop(t);losePeople(t,pp*.09*dtY);t.dsT=(t.dsT||0)+dtY;
    if(!t.dsTold){t.dsTold=1;note(k,'After thirty years of decay the ground around '+t.name+' is dying. Desert begins to spread through its fields and streets.',true);UI.toast('Desert spreads around '+t.name)}
    if(t.dsT>=1){t.dsT-=1;const R=t.rad||6,n=Math.ceil(R*R*.14);for(let i=0;i<n;i++){const an=Math.random()*6.283,r=R*Math.sqrt(Math.random()),x=Math.floor(t.x+Math.cos(an)*r),y=Math.floor(t.y+Math.sin(an)*r);if(x<0||y<0||x>=W||y>=H)continue;const q=type[y*W+x];if(q!==DESERT&&!isWaterT(q)&&q!==MOUNT&&!townMask[y*W+x])setTile(x,y,DESERT)}
     scanTown(t);harvest(t);t.wornA=Math.min(t.wornA||1e9,t.arable+(t.wood||0)*.4)}
    if(tpop(t)<12){note(k,'The last people of '+t.name+' are dead. Sand covers what they built.',true);UI.toast(t.name+' is lost to the desert');removeTown(t);return}}}
  else{t.decY=0;t.dsTold=0}
  if(t.worn>=.2){t.ruT=(t.ruT||0)+dtY;if(t.ruT>=5){t.ruT=0;const ok=t.buildings.filter(b=>b.done&&!b.ruin);if(ok.length&&ok.length>Math.round(t.buildings.length*(1-t.worn*1.4))){const b=pick(ok);b.ruin=true;note(k,'The '+b.name.toLowerCase()+' of '+t.name+' falls into disrepair.',false)}}}}
 else if(t.worn)t.worn=Math.max(0,t.worn-.005*dtY);
 const peaceF=k.warT>0?.3:1,resF=(t.wood>0?1:.6)*(k.era>=2&&t.stone===0?.8:1);let g=0;
 if(p>=2)g=p<=t.K?E.r*peaceF*resF*G.gr*(k.wel||1)*(1-p/t.K):Math.max(t.barren?-.3:-.12,-.06*(p/Math.max(t.K,.5)-1)-.004);
 if(t.barren&&p<6){note(k,t.name+' dies out. Its land had nothing left, and the last of its people are gone.',true);UI.toast(t.name+' dies out');removeTown(t);return}
 t.growth=g;const d=p*g*dtY;if(d>0)addPeople(t,d);else if(d<0)losePeople(t,-d);
 p=tpop(t);if(p<1&&year-t.founded>3){note(k,t.name+' is abandoned.',true);removeTown(t);return}
 t.scanT-=dtY;if(t.scanT<=0){t.scanT=2+Math.random();scanTown(t)}
 const b=t.buildings.find(b=>!b.done);
 if(b){b.prog+=dtY/b.time;if(b.prog>=1){b.done=true;b.prog=1;note(k,b.name+' completed in '+t.name+'.',false);if(k.st)k.st.blds.push(b.name)}}
 else if(p>=12){out:for(let e=Math.max(0,k.era-1);e<=k.era;e++)for(const def of ERAS[e].bld){if(t.buildings.some(x=>x.name===def[0]))continue;
   const cost=COST[e]*def[2];if(k.treasury>=cost){k.treasury-=cost;t.buildings.push({name:def[0],shape:def[1],era:e,prog:0,done:false,time:(6+e)*def[3]})}break out}}
 t.aiT-=dtY;if(t.aiT<=0){t.aiT=3;townAI(t)}
}

/* ---------- kingdoms ---------- */
function updateKingdom(k,dtY){
 let p=0;const m=[0,0,0,0,0,0];let boats=false;for(const t of k.towns){p+=tpop(t);for(let i=1;i<6;i++)m[i]+=t.metal[i];if(t.boats>0)boats=true}k.pop=p;k.metal=m;k.boats=boats;
 {let cap=0;for(const t of k.towns)cap+=t.Kmax||t.K||20;futureStep(k);diploStep(k,dtY);/* a Future society that has been attacked does not let it rest: it keeps its grudge, raises armies and takes the attacker's towns until none are left */if(k.era>=11&&k.grudge){const fo=kingdoms.find(q=>q.id===k.grudge.id);if(fo&&fo.towns.length&&!friends(k,fo))k.grudge.y=Math.max(k.grudge.y,year-8)}k.nuke=k.era>=11&&k.fut===3; /* nuclear weapons belong to Future III alone */
  if(k.mad&&k.mad<=year){k.mad=0;note(k,'The madness of '+k.name+' burns itself out. Its armies go home.',true)}
  k.cap=cap;k.press=cap?p/cap:0;k.decay=k.towns.some(t=>(t.worn||0)>=.2);const h=(k.press>=.85||k.decay)&&p>30;
  if(h&&!k.hungry&&year-(k.hungerY===undefined?-99:k.hungerY)>40){k.hungerY=year;note(k,k.name+' has filled its land: '+Math.round(p)+' people on ground that can feed '+Math.round(cap)+'. Its people look abroad for more.',true)}k.hungry=h}
 const E=ERAS[k.era],G=GOV[k.gov],r=k.ruler;
 /* yearly output = people's work + what the land and mines yield + trade between towns and across the sea */
 {const rm=r?.8+r.stew*.04:1;let rent=0;for(const t of k.towns){const tp=tpop(t),rr=((t.arable||0)*.004+(t.wood||0)*.02+(t.stone||0)*.02+(t.fresh||0)*.01+t.dep.reduce((s,v,i)=>s+v*i*.12,0))*(1+k.era*.6)*Math.min(1,tp/40);t.rent=rr;t.out=(tp*E.tax*G.tx+rr)*rm;rent+=rr}
  const base=p*E.tax*G.tx*rm,tr=Math.min(.6,(k.towns.length-1)*.05+(boats?.1:0));const sy=sysFx(k,dtY);k.work=base*sy.eco;k.rent=rent*rm*sy.eco;k.trade=(base*sy.eco+k.rent)*(tr+Math.min(.5,.05*jobs(k,'merchant')));k.gross=k.work+k.rent+k.trade;
  k.wealth=Math.max(0,(k.wealth||0)+(k.gross*1.5-(k.wealth||0)*.015)*dtY)}
 /* the crown taxes only part of what the land and trade bring in; the rest stays in private hands as the realm's wealth */
 k.income=k.work+(k.rent+k.trade)*.25-k.army*.1*(1+k.era*.3);k.treasury=Math.max(0,k.treasury+k.income*dtY);
 /* unpaid soldiers drift home */
 if(k.treasury<=0&&k.income<0&&k.warT<=0)for(const a of armies)if(a.k===k&&!a.pack&&!a.dead&&a.state!=='battle'&&a.home&&towns.includes(a.home))for(const u in a.units){if(UNITS[u].keep)continue;const n=a.units[u]*.08*dtY;a.units[u]-=n;a.home.prof.common+=n}
 if(k.warT>0){k.warT-=dtY;k.peace=0;k.eraWarY+=dtY;if(k.warT<=0)note(k,'Peace returns to '+k.name+'.',false)}else k.peace+=dtY;
 if(!k.st)k.st={y0:year,pop0:p,wars:0,towns:0,won:0,lost:0,blds:[]};
 if(k.era>=8&&GOV[k.gov].mon&&!k.choosing){k.revCD=(k.revCD===undefined?25:k.revCD)-dtY;if(k.revCD<=0){k.revCD=25;const abs=k.gov!=='constitutional',ch=(abs?.55:k.era>=10?.8:k.era===9?.35:.1)+(k.warT>0?.2:0);
   if(Math.random()<ch){const g=abs?(Math.random()<.5||k.era>=9?'republic2':'constitutional'):(k.era>=10?'parliamentary':'republic2');decideGov(k,g,abs?'after a revolution':'as the crown is set aside')}}}
 if(year>k.reignEnd&&!k.choosing){newRuler(k);if(k.gov!=='band')note(k,(GOV[k.gov].mon?'A new reign: ':'A new head of state: ')+leadTitle(k)+' '+k.ruler.full+' of '+k.name+'.',false)}
 /* a growing monarchy faces a choice of ruler */
 if(k.stage<POPTH.length&&p>=POPTH[k.stage]&&!k.choosing){k.stage++;
  if(G.mon){const c=makeCand(k);newRuler(k,c);note(k,leadTitle(k)+' '+k.ruler.full+' takes the throne of '+k.name+' ('+LEAN[c.lean].n.toLowerCase()+').',true)} /* the realm chooses its own ruler; the player is no longer asked */
  else{newRuler(k);note(k,'The '+G.n.toLowerCase()+' of '+k.name+' chooses '+leadTitle(k)+' '+k.ruler.full+'.',false)}}
 if(k.era<ERAS.length-1&&!k.choosing){const q=eraReqs(k);if(q.every(r=>r[1])){k.era++;k.eraStart=year;for(const t of k.towns){scanTown(t);t.drawN=-1;if(!t.crops.includes('wheat')&&k.era===3){t.crops.push('wheat');(t.cropY=t.cropY||{}).wheat=Math.floor(year);note(k,t.name+' takes up bread wheat',false)}}
   note(k,k.name+' enters '+(k.era>=11?'':'the ')+eraN(k)+'. '+ERAS[k.era].note,true);const g=chooseGov(k);k.eraWarY=0;decideGov(k,g,'',()=>{UI.age(k);UI.sound('age')})}}
 /* raise a general when there are rivals in reach, or when under threat */
 k.genCD-=dtY;
 if(k.genCD<=0&&k.capital){k.genCD=6+Math.random()*5;const mine=armies.filter(a=>a.k===k&&!a.pack&&!a.dead).length,c=k.capital;
  {const nb=new Set();for(const t of k.towns)for(const o of towns)if(o.k!==k&&(o.x-t.x)**2+(o.y-t.y)**2<30*30)nb.add(o.k.id);k.nbrN=nb.size;const was=k.crowded;k.crowded=nb.size>=3;
   if(k.crowded&&!was&&autoWar&&!k.crowdTold){k.crowdTold=1;note(k,k.name+' is hemmed in by '+nb.size+' neighbours with no room to grow. It arms against all of them.',true)}}
  const threatened=k.towns.find(t=>year-t.threat<8);
  const rival=nearestTown(c.x,c.y,t=>t.k!==k&&(t.x-c.x)**2+(t.y-c.y)**2<110*110);
  if((threatened&&mine<1+k.towns.length/3)||(autoWar&&rival&&p>18&&mine<1+Math.floor(k.towns.length/3))||(autoWar&&rival&&k.hungry&&p>40&&mine<1+Math.floor(k.towns.length/2))||(autoWar&&k.grudge&&year-k.grudge.y<40&&mine<(k.era>=11?3:1))||(autoWar&&k.crowded&&p>40&&mine<Math.min(3,k.nbrN))||(autoWar&&canRaid(k)&&mine<1+Math.floor(k.towns.length/2))||(k.mad>year&&p>12&&mine<Math.min(4,1+k.towns.length))){if(k.mad>year)k.genCD=3;const h=threatened||c;
   armies.push(newArmy(h.x+townRad(h)+1.5,h.y+1,k,h,false));note(k,'A general is appointed at '+h.name+'.',false)}}
}
function nearestTown(x,y,pred){let b=null,bd=1e9;for(const t of towns){if(pred&&!pred(t))continue;const d=(t.x-x)**2+(t.y-y)**2;if(d<bd){bd=d;b=t}}return b}

/* ---------- armies ---------- */
function newArmy(x,y,k,home,player){return{id:idc++,x,y,k,home,state:home?'muster':'idle',units:{},target:null,pack:false,player:!!player,pending:0,t:0,dt:0,ph:Math.random()*9,dir:1,lost:0}}
function armySize(a){let s=0;for(const u in a.units)s+=a.units[u];return s}
/* from the Modern Age armies strike from the air before they close: guns and bombers, then missiles, then drones */
const AIRR=[0,0,0,0,0,0,0,0,0,17,28,40],strikes=[];
function pushStrike(x0,y0,x1,y1,e){strikes.push({x0,y0,x1,y1,e,kind:e===9?(Math.random()<.55?'shell':'bomb'):e===10?'missile':'drone'});if(strikes.length>70)strikes.shift()}
function airStrike(a,t){const e=a.k.era,pow=armyPower(a)*.02*(e>=10?1.6:1),defs=armies.filter(d=>!d.dead&&d.k===t.k&&(d.x-t.x)**2+(d.y-t.y)**2<64);
 for(const d of defs)hurt(d,pow/defs.length);losePeople(t,Math.min(tpop(t)*(defs.length?.003:.01),pow*(defs.length?.08:.3)));
 pushStrike(a.x,a.y,t.x+(Math.random()-.5)*3.4,t.y+(Math.random()-.5)*2.6,e);
 /* a defender of the same ages answers with his own guns */
 if(t.k.era>=9&&defs.length){let dp=0;for(const d of defs)dp+=armyPower(d);hurt(a,dp*.014*(t.k.era>=10?1.6:1));pushStrike(t.x,t.y,a.x+(Math.random()-.5)*1.6,a.y+(Math.random()-.5)*1.2,t.k.era)}
 if(!a.airTold){a.airTold=1;note(a.k,(e===9?'The guns and bombers':e===10?'The missiles':'The drone swarms')+' of '+a.k.name+' strike '+t.name+' from afar before the army closes.',true)}}
/* animals are stronger than every soldier: head for head they match the weapons of the most advanced people in the world, and their own strength is higher than any soldier's (bear > tiger > lion > puma > crocodile > eagle > wolf) */
let _btY=-1,_btV=1.8;function beastTech(){if(_btY!==year){_btY=year;let e=0;for(const k of kingdoms)if(k.towns.length&&!k.rogue&&k.era>e)e=k.era;_btV=Math.max(1.8,tech(e))}return _btV}
function armyPower(a){let p=0;for(const u in a.units){const n=a.units[u];if(n>0){const U=UNITS[u];p+=n*U.atk*(U.beast?beastTech():tech(a.k.era))}}const r=a.k.ruler;return p*(r?.85+r.war*.03:1)*GOV[a.k.gov].ar}
function hurt(a,dmg){const tot=armySize(a);if(tot<=0)return 0;let killed=0;for(const u in a.units){const n=a.units[u];if(n<=0)continue;const U=UNITS[u],kl=Math.min(n,dmg*(n/tot)/(U.hp*(U.beast?beastTech():tech(a.k.era))));a.units[u]=n-kl;killed+=kl}a.lost+=killed;return killed}
/* one soldier drawn at random from a side, and how strong that soldier is in single combat */
function jobs(k,j){let n=0;for(const t of k.towns)n+=t.jobs&&t.jobs[j]||0;return n}
/* how many fighters an army amounts to in a battle: a giant counts for ten */
function armyHeads(a){let s=0;for(const u in a.units)s+=a.units[u]*(UNITS[u].worth||1);return s}
function duelPick(list){let tot=0;for(const a of list)for(const u in a.units)if(a.units[u]>0)tot+=a.units[u]*(UNITS[u].worth||1);if(tot<=0)return null;let r=Math.random()*tot;
 let last=null;for(const a of list)for(const u in a.units){const n=a.units[u]*(UNITS[u].worth||1);if(n<=0)continue;last=[a,u];r-=n;if(r<=0)return last}return last}
function duelStr(p){const a=p[0],U=UNITS[p[1]],r=a.k.ruler;return Math.sqrt(U.atk*U.hp)/(U.worth||1)*(U.beast?beastTech():tech(a.k.era))*(r?.85+r.war*.03:1)*GOV[a.k.gov].ar}
function sidePower(list){let p=0;for(const a of list)p+=armyPower(a);return p}
function sideSize(list){let p=0;for(const a of list)p+=armyHeads(a);return p}
function defendersAt(t){const R=townRad(t)+6;return armies.filter(a=>!a.dead&&a.k===t.k&&a.state!=='battle'&&a.state!=='march'&&a.state!=='retreat'&&(a.x-t.x)**2+(a.y-t.y)**2<R*R&&armySize(a)>=.5)}
function declare(a,t){const k=a.k,o=t.k;addRel(o,k,-30);if(pactOn(k,o)){delete k.pact[o.id];if(o.pact)delete o.pact[k.id];note(k,k.name+' tears up its trade agreement with '+o.name+'.',true)}if(k.warT<=0&&a.revenge){if(k.st)k.st.wars++;if(o.st)o.st.wars++}else if(k.warT<=0){note(k,k.name+' goes to war against '+o.name+': '+(a.pack?'a host of enchanted beasts':'an army')+' marches on '+t.name+'.'+(a.raid&&!a.pack?' It needs more land and minerals, and takes them from a less developed people.':k.hungry&&!a.pack?' Its own land can feed no more, and it wants theirs.':''),true);UI.toast(k.name+' marches to war against '+o.name);if(k.st)k.st.wars++;if(o.st)o.st.wars++}
 if(a.revenge&&k.grudge&&!k.grudge.told){k.grudge.told=1;note(k,k.grudge.town?k.name+' strikes back at '+o.name+' for the attack on '+k.grudge.town+': an army marches on '+t.name+'.':k.name+' goes to war against '+o.name+' alongside its ally: an army marches on '+t.name+'.',true);UI.toast(k.name+' retaliates against '+o.name)}
 k.warT=6;o.warT=6;t.threat=year;
 /* whoever is attacked remembers it and will answer: an attack that is itself an answer starts no new grudge */
 if(!a.revenge&&k!==o&&!(o.grudge&&o.grudge.id===k.id&&year-o.grudge.y<40)){o.grudge={id:k.id,y:year,town:t.name};o.genCD=Math.min(o.genCD,1.5)}
 /* the defenders' armies turn for home */
 for(const d of armies)if(d.k===o&&!d.dead&&d.state!=='battle'&&d.state!=='defend'&&d.state!=='march'&&d.state!=='hunt'&&d.state!=='ship'&&armySize(d)>=.5){ /* an army already on the attack presses on; only those at home turn out to defend */const mode=(o.boats?1:0);if(reachable(d.x,d.y,t,mode)){if(d.state==='march')note(o,'The army of '+o.name+' turns back to defend '+t.name+'.',false);d.state='defend';d.target=t;d.f=null}}}
function capture(town,byK){const old=town.k;addRel(old,byK,-40);const j=old.towns.indexOf(town);if(j>=0)old.towns.splice(j,1);town.k=byK;byK.towns.push(town);if(byK.grudge&&byK.grudge.id===old.id){note(byK,byK.name+' has its revenge on '+old.name+': '+town.name+' is taken.',true);byK.grudge=null}{const sh=Math.min(.6,tpop(town)/Math.max(1,old.pop||1)*.6),lw=(old.wealth||0)*sh,lt=(old.treasury||0)*sh;old.wealth=(old.wealth||0)-lw;old.treasury-=lt;byK.wealth=(byK.wealth||0)+lw;byK.treasury+=lt;town.loot=lw+lt}if(byK.claim&&byK.claim.town===town)byK.claim=null;
 const reb=byK.rebelOf===old.id;losePeople(town,tpop(town)*(reb?.06:.25));town.drawN=-1;
 /* the victors pull down what stood there, give the place a name of their own and start building their own town on the site */
 const was=town.name;if(!reb){if(!town.names)town.names=[];town.names.push({n:was,k:old.id,kn:old.name,y:Math.floor(year)});const back=town.names.find(q=>q.k===byK.id);
  if(back){town.name=back.n;town.names=town.names.filter(q=>q!==back)}else town.name=townName(byK);
  const keep=town.buildings.filter(b=>b.done),lost=town.buildings.length-Math.floor(keep.length/2);town.buildings=keep.filter((b,i)=>i%2===0);town.razed=lost;town.refounded=year;
  const def=(ERAS[byK.era].bld||[])[0];if(def&&!town.buildings.some(b=>b.name===def[0]))town.buildings.push({name:def[0],shape:def[1],era:byK.era,prog:0,done:false,time:(6+byK.era)*def[3]})}
 if(!byK.capital)byK.capital=town;flashes.push({x:town.x,y:town.y,r:(town.rad||8)+2,c:byK.color,p:curP?curP.id:0});
 if(byK.rogue){const s=agents.find(q=>q.kind==='sorc'&&q.k===byK&&!q.dead&&!q.town);if(s){for(const q of agents)if(q.kind==='sorc'&&q.town===town)q.dead=true;s.town=town;s.x=town.x+2;s.y=town.y+1;s.wx=undefined;town.sorc=true;
   byK.gov='sorcery';byK.boats=false;byK.name=town.name;const r=byK.ruler||{};r.name=byK.sname;byK.regnal={};newRuler(byK,r);byK.reignEnd=year+40+Math.random()*30;
   note(byK,'The sorcerer '+byK.sname+' takes '+was+' with his beasts and installs himself as its ruler, '+leadTitle(byK)+' '+byK.ruler.full+' of '+town.name+'.',true);UI.toast('The sorcerer '+byK.sname+' now rules '+town.name);town.quiet=1}}
 scanTown(town);byK.conq++;
 if(reb){byK.exp=false;const whole=!old.towns.length;town.quiet=0;
  note(byK,'The rebellion in '+town.name+' succeeds. '+(whole?'The old order of '+old.name+' is overthrown':town.name+' breaks away from '+old.name)+' and a new society, '+byK.name+', is born.',true);UI.toast('The rebels win: '+byK.name+' is born');UI.sound('found');
  /* the victors may take any form of government that was open to the society they broke from, including its own */
  {const o=[...new Set([...(GOVOPT[old.era]||[]),old.gov,byK.gov])].filter(g=>GOV[g]),why='its form of government after its rebellion against '+old.name,after=()=>note(byK,byK.name+' will be governed as a '+GOV[byK.gov].n.toLowerCase()+'.',true);
   byK.pop=tpop(town);if(askGov&&UI.govern&&!bgSim&&o.length>1){byK.choosing=true;UI.govern(byK,o,byK.gov,why,g=>{byK.choosing=false;setGov(byK,g,why);after()})}else after()}}
 else if(town.quiet){town.quiet=0;note(byK,was+' is renamed '+town.name+', and the sorcerer begins to rebuild it as his own.',false)}else note(byK,byK.name+' takes '+was+' from '+old.name+(town.name!==was?', renames it '+town.name+' and begins to rebuild it as its own':'')+(town.loot>=1?', and with it wealth worth '+Math.round(town.loot)+' '+ERAS[byK.era].cur:'')+'.',true);UI.toast(byK.name+' conquers '+was+(town.name!==was?', now '+town.name:''));if(byK.st)byK.st.won++;if(old.st)old.st.lost++;
 for(const a of armies)if(a.k===old&&a.home===town)a.home=old.towns[0]||null;
 if(old.capital===town)old.capital=old.towns[0]||null;if(!old.towns.length)removeKingdom(old,'conquered by '+byK.name)}
function arrive(a){const t=a.target;
 const b=battles.find(b=>b.town===t);
 if(b){if(b.att[0].k===a.k){b.att.push(a);a.state='battle';a.battle=b}return} /* someone else is already storming the town: wait at the edge and attack whoever holds it afterwards */
 const defs=defendersAt(t);
 if(!defs.length){note(t.k,t.name+' has no army to guard it and falls to '+a.k.name+' without a fight.',true);capture(t,a.k);a.home=t;a.state='garrison';a.t=0;holdAndGo(a,t);return}
 const nb={id:idc++,town:t,x:t.x+townRad(t)+3.8,y:t.y+.8,att:[a],def:defs,t:0,n:0,fa:0,fd:0,seed:Math.random()*1e6};battles.push(nb);a.state='battle';a.battle=nb;for(const d of defs){d.state='battle';d.battle=nb}
 note(t.k,'Battle is joined at '+t.name+' between '+a.k.name+' and '+t.k.name+'.',false);UI.sound('battle')}
/* a big army that has just taken a town leaves a quarter of its men to hold it and is soon on the march again */
function holdAndGo(a,t){if(a.pack||a.player||armySize(a)<40)return;const g=newArmy(t.x+townRad(t)+1.5,t.y+1.6,a.k,t,false);g.units={};for(const u in a.units){const n=Math.floor(a.units[u]*.25);if(n>0){g.units[u]=n;a.units[u]-=n}}g.state='garrison';g.t=0;if(armySize(g)>=1)armies.push(g);a.t=1}
function goHome(a){const h=a.home&&towns.includes(a.home)&&a.home.k===a.k?a.home:nearestTown(a.x,a.y,q=>q.k===a.k);if(h){a.home=h;a.state='retreat';a.f=null}else if(a.k&&a.k.rogue){a.state='guard';a.t=-6}else a.dead=true}
function resume(a){const p=a.prev||{};a.prev=null;a.f=null;a.cool=year+4;if(p.state==='march'&&p.target&&towns.includes(p.target)&&p.target.k!==a.k){a.state='march';a.target=p.target}else if(p.state==='defend'&&p.target&&towns.includes(p.target)&&p.target.k===a.k){a.state='defend';a.target=p.target}else goHome(a)}
/* two armies that meet on the march fight where they stand */
function fieldBattle(a,o){for(const q of[a,o]){q.prev={state:q.state,target:q.target};q.state='battle'}
 const near=nearestTown((a.x+o.x)/2,(a.y+o.y)/2),nb={id:idc++,town:null,field:true,name:near?'near '+near.name:'in the open',x:(a.x+o.x)/2,y:(a.y+o.y)/2,att:[a],def:[o],t:0,n:0,fa:0,fd:0,seed:Math.random()*1e6};
 battles.push(nb);a.battle=nb;o.battle=nb;a.k.warT=6;o.k.warT=6;note(a.k,'The armies of '+a.k.name+' and '+o.k.name+' meet on the march and give battle '+nb.name+'.',true);UI.toast(a.k.name+' and '+o.k.name+' clash '+nb.name);UI.sound('battle')}
function contacts(){const mv=s=>s==='march'||s==='defend'||s==='retreat';
 for(let i=0;i<armies.length;i++){const a=armies[i];if(a.dead||!a.k||!mv(a.state)||armySize(a)<.5)continue;
  /* join a field battle already under way */
  for(const b of battles)if(b.field&&(b.x-a.x)**2+(b.y-a.y)**2<9){if(b.att[0]&&b.att[0].k===a.k){a.prev={state:a.state,target:a.target};a.state='battle';a.battle=b;b.att.push(a);break}if(b.def[0]&&b.def[0].k===a.k){a.prev={state:a.state,target:a.target};a.state='battle';a.battle=b;b.def.push(a);break}}
  if(a.state==='battle'||(a.cool||0)>year)continue;
  for(let j=0;j<armies.length;j++){const o=armies[j];if(o===a||o.dead||!o.k||o.k===a.k||friends(a.k,o.k)||!mv(o.state)||armySize(o)<.5||(o.cool||0)>year)continue;
   if((a.x-o.x)**2+(a.y-o.y)**2>5)continue;
   const hostile=(a.target&&a.target.k===o.k)||(o.target&&o.target.k===a.k)||(a.k.warT>0&&o.k.warT>0);if(!hostile)continue;
   if(a.state==='retreat'&&o.state==='retreat')continue;
   fieldBattle(a.state==='retreat'?o:a,a.state==='retreat'?a:o);break}}}
function endBattle(b,res){const i=battles.indexOf(b);if(i>=0)battles.splice(i,1);const t=b.town;
 const ka=b.att[0]&&b.att[0].k,kd=b.def[0]&&b.def[0].k;
 for(const a of b.att.concat(b.def)){a.battle=null;if(armySize(a)<.5)a.dead=true}
 if(!t){const win=res==='att'?b.att:b.def,lose=res==='att'?b.def:b.att,kw=res==='att'?ka:kd,kl=res==='att'?kd:ka;
  for(const a of lose)a.dead=true;for(const a of win)if(!a.dead)resume(a);
  if(kw&&kl)note(kw,res==='ret'?'Outmatched in the field '+b.name+', the army of '+kl.name+' breaks off and retreats.':'The army of '+kw.name+' defeats '+kl.name+' in the field '+b.name+'.',true);return}
 /* the attackers may already be gone (wiped out or struck from the fight): then the town simply holds */
 if(!b.att.length||!b.att[0].k){for(const d of b.def)if(!d.dead){d.home=t;d.state='garrison';d.t=0}return}
 const att=b.att.filter(a=>!a.dead),def=b.def.filter(a=>!a.dead),ak=b.att[0].k,dk=t.k;
 if(res==='att'){for(const d of def){const h=nearestTown(d.x,d.y,q=>q.k===d.k&&q!==t);if(h){d.home=h;d.state='retreat'}else d.dead=true}
  if(towns.includes(t)&&t.k!==ak&&kingdoms.includes(ak)){capture(t,ak)}for(const a of att){a.home=t;a.state='garrison';a.t=0}{const bigA=att.slice().sort((p,q)=>armySize(q)-armySize(p))[0];if(bigA&&t.k===ak)holdAndGo(bigA,t)}}
 else{for(const a of att){if(a.k&&a.k.rogue&&!a.k.towns.length&&armySize(a)>=.5){a.state='guard';a.t=-6}else a.dead=true} /* a beaten attacker is gone */
  for(const d of def){d.home=t;d.state='garrison';d.t=0}
  note(dk,t.name+' holds. The attacking army of '+ak.name+' is destroyed.',true)}}
function updateBattle(b,dtY){b.t+=dtY;
 for(const a of b.att.concat(b.def)){if(a.k)a.k.warT=6}
 /* reinforcements who have reached the town join the defence */
 if(b.town)for(const d of armies)if(!d.dead&&d.k===b.town.k&&d.state==='garrison'&&d.home===b.town&&!b.def.includes(d)&&armySize(d)>=.5){b.def.push(d);d.state='battle';d.battle=b}
 /* at the slower game speeds a battle is held to the pace of the eye: one round of duels at a time, with a pause between, so each fight can be followed.
    At the fast speeds, and on worlds that are not being watched, battles run at full pace */
 const sp=typeof speed==='number'?speed:99,gap=bgSim?0:sp<=1?.85:sp<=5?.6:sp<=10?.35:0,now=Date.now()/1000;
 while(b.t>=.15){if(gap){if(b.rt!==undefined&&now>=b.rt&&now-b.rt<gap){b.t=.15;break}b.rt=now}b.t-=.15;b.n++;const ea=b.att[0]&&b.att[0].k?b.att[0].k.era:0,ed=b.def[0]&&b.def[0].k?b.def[0].k.era:(b.town?b.town.k.era:0);
  const pa=sidePower(b.att)*(b.n<=3||ea>=9?1+.6*archShare(b.att):1),pd=sidePower(b.def)*(!b.town?1:b.town.k.era>=2?1.2:1.08)*(b.n<=3||ed>=9?1+.6*archShare(b.def):1);
  if(ea>=9&&b.n%2===0)pushStrike(b.x-5-Math.random()*3,b.y-1+Math.random()*2,b.x+1+Math.random()*2.5,b.y-.8+Math.random()*1.8,ea);if(ed>=9&&b.def.length&&b.n%2===1)pushStrike(b.x+5+Math.random()*3,b.y-1+Math.random()*2,b.x-1-Math.random()*2.5,b.y-.8+Math.random()*1.8,ed);
  if(pa<=0){endBattle(b,'def');return}if(pd<=0){endBattle(b,'att');return}
  /* a battle is fought man against man. Each round a number of soldiers pair off, one from each side picked at random, and each pair fights its own duel.
     The stronger fighter usually wins, and the side with more soldiers crowds each opponent, but any single duel can go either way:
     a small or weak army sometimes wins against the odds, the more often the smaller the battle */
  {const sa0=sideSize(b.att),sd0=sideSize(b.def);if(sd0<.5){endBattle(b,'att');return}if(sa0<.5){endBattle(b,'def');return}
   const mA=pa/Math.max(.01,sidePower(b.att)),mD=pd/Math.max(.01,sidePower(b.def)),crowd=clamp(Math.sqrt(sa0/sd0),.55,1.8);
   if(!b.luck||b.n%4===1)b.luck=[.8+Math.random()*.4,.8+Math.random()*.4]; /* the fortune of the hour swings for each side */
   const nd=Math.max(1,Math.round((Math.min(sa0,sd0)*.09+Math.max(sa0,sd0)*.02)*(gap?.5:1)));
   const fA=b.att.find(q=>q.fate),fD=b.def.find(q=>q.fate),fix=fA?fA.fate:fD?-fD.fate:0; /* a rebellion's fight goes the way its one-in-four chance already fell */
   for(let i=0;i<nd;i++){const A=duelPick(b.att),D=duelPick(b.def);if(!A||!D)break;
    const SA=duelStr(A)*mA*crowd*b.luck[0],SD=duelStr(D)*mD*b.luck[1],p=Math.pow(SA,1.5)/(Math.pow(SA,1.5)+Math.pow(SD,1.5));
    const L=(fix?fix>0:Math.random()<p)?D:A,kl=Math.min(1/(UNITS[L[1]].worth||1),L[0].units[L[1]]);L[0].units[L[1]]-=kl;L[0].lost+=kl;if(L===D)b.fd+=kl;else b.fa+=kl}}
  const sa=sideSize(b.att),sd=sideSize(b.def);
  if(sd<.5){endBattle(b,'att');return}if(sa<.5){endBattle(b,'def');return}
  /* battles are fought to the finish: nobody withdraws. The side that is wiped out is gone, and the winner holds the ground */
 }}
function archShare(list){let a=0,s=0;for(const x of list){a+=x.units.archer||0;s+=armySize(x)}return s>0?a/s:0}
const RORDER=['smith','baker','noble','common','farmer'],RFRAC={smith:.6,baker:.6,noble:.6,common:.3,farmer:.12};
function recruitOne(a){const t=a.home,k=a.k,p=tpop(t),size=armySize(a)+a.pending,cap=Math.max(3,(p+size)*.15);if(size>=cap||p<8)return false;
 if(!a.player&&k.warT<=0&&size>=3&&k.income<k.gross*.45)return false; /* a realm at peace keeps only the army it can pay for */
 for(const pr of RORDER){const u=PROF[pr].unit,have=(a.units[u]||0)+(a.pend&&a.pend[u]||0),left=t.prof[pr];if(left<1)continue;
  if(have<RFRAC[pr]*(left+have)){t.prof[pr]-=1;a.pending++;a.pend=a.pend||{};a.pend[u]=(a.pend[u]||0)+1;
   agents.push({kind:'recruit',army:a,u,pr,town:t,x:t.x+(Math.random()-.5)*2,y:t.y+(Math.random()-.5)*1.5,ph:Math.random()*9,dir:1});return true}}
 return false}
/* how tempting a town is because it is poorly defended: its garrison measured against the attacker */
function weakF(t,mp){let dp=0;for(const d of armies)if(d.k===t.k&&!d.dead&&(d.x-t.x)**2+(d.y-t.y)**2<49)dp+=armyPower(d);return dp<=0?2.4:mp>dp*2.2?2:mp>dp*1.3?1.3:1}

/* ---------- the ages beyond today: Future I, II and III ---------- */
function eraN(k){return k.era>=11?'Future '+['I','II','III'][(k.fut||1)-1]:ERAS[k.era].n}
function happ(k){return k.era>=11?HAPPF[(k.fut||1)-1]:HAPP[k.era]}
function lin(k){return k.origin?k.origin.k:k.id}
const FUTNEED=[[60,3000],[80,8000]]; /* years in the stage, and people, before the next one */
function futureStep(k){if(k.era<11)return;if(!k.fut){k.fut=1;k.futY=k.eraStart||year}const yrs=year-k.futY;
 if(k.fut===1&&yrs>=FUTNEED[0][0]&&k.pop>=FUTNEED[0][1]){k.fut=2;k.futY=year;for(const t of k.towns)harvest(t);note(k,k.name+' enters Future II. Its farms now feed a person from '+HAPPF[1]+' hectares, so the same land carries more people.',true);UI.toast(k.name+' enters Future II');UI.sound('age')}
 else if(k.fut===2&&yrs>=FUTNEED[1][0]&&k.pop>=FUTNEED[1][1]){k.fut=3;k.futY=year;for(const t of k.towns)harvest(t);note(k,k.name+' enters Future III. It now holds nuclear weapons, and a single one can wipe out a whole settlement.',true);UI.toast(k.name+' enters Future III');UI.sound('age')}
 k.pbomb=false} /* the Planetary Bomb no longer exists; a saved kingdom that held one loses it */
/* a Future society short of land or minerals takes them from peoples less developed than itself */
function needsLand(k){return!!(k.hungry||k.decay||(k.press||0)>=.85||k.towns.some(t=>t.barren||(t.worn||0)>=.2))}
function dev(k){return k.era*10+(k.era>=11?(k.fut||1):0)}
function canRaid(k){return k.era>=11&&needsLand(k)&&kingdoms.some(q=>q!==k&&q.towns.length&&!friends(k,q)&&dev(q)<dev(k))}
/* is there any other Future society, on this world or another, for a Future III society to fight? */
function futRivals(k){const me=lin(k);if(kingdoms.some(q=>q!==k&&q.towns.length&&q.era>=11&&lin(q)!==me))return true;
 for(const p of planets)if(p!==curP&&!p.dead&&p.st&&p.st.kingdoms&&p.st.kingdoms.some(q=>q.towns&&q.towns.length&&q.era>=11&&lin(q)!==me))return true;return false}
/* the Planetary Bomb: a kingdom on the world now loaded destroys another planet outright */
const booms=[];
function planetBomb(k,p){return false}

function reapPlanets(){for(let i=planets.length-1;i>=0;i--){const p=planets[i];if(!p.dead)continue;
  if(p===curP){const to=planets.find(q=>q.kind==='rocky'&&!q.dead);if(!to){p.dead=false;continue}loadWorld(to);curP=to;if(UI.planetLost)UI.planetLost(p,to)}
  planets.splice(planets.indexOf(p),1);for(let j=planets.length-1;j>=0;j--)if(planets[j].kind==='hab'&&planets[j].parent===p.id)planets.splice(j,1);
  for(let j=missions.length-1;j>=0;j--)if(missions[j].to===p.id||missions[j].from===p.id)missions.splice(j,1);i=Math.min(i,planets.length)}}
/* ---------- diplomacy: gifts are remembered, trade agreements keep the peace, and friends ally against a third ---------- */
function rel(a,b){return(a.rel&&a.rel[b.id])||0}
function addRel(a,b,v){if(!a||!b||a===b)return;a.rel=a.rel||{};a.rel[b.id]=clamp((a.rel[b.id]||0)+v,-100,100)}
function pactOn(a,b){return!!(a&&b&&a.pact&&a.pact[b.id]>year)}
function allied(a,b){return!!(a&&b&&a.ally&&a.ally.id===b.id&&a.ally.until>year)}
function friends(a,b){return allied(a,b)||pactOn(a,b)}
function relWord(v){return v>=60?'warm friends':v>=30?'friendly':v>=10?'well disposed':v>-10?'neutral':v>-40?'resentful':'bitter enemies'}
function giveGift(a,b){if(!a||!b||a===b)return 0;const v=Math.max(5,Math.round((a.treasury||0)*.1));a.treasury=Math.max(0,(a.treasury||0)-v);b.treasury=(b.treasury||0)+v;
 b.gifts=b.gifts||{};const n=b.gifts[a.id]=(b.gifts[a.id]||0)+1;addRel(b,a,Math.max(8,26-4*(n-1)));addRel(a,b,10);
 note(a,leadTitle(a)+' '+(a.ruler?a.ruler.full:'')+' of '+a.name+' sends a gift worth '+fmt(v)+' '+ERAS[a.era].cur+' to '+b.name+'. '+b.name+' will remember it.',false);return v}
function offerTrade(a,b){if(!a||!b||a===b)return'same';if(friends(a,b))return'already';if(a.mad>year||b.mad>year)return'mad';
 const war=(a.grudge&&a.grudge.id===b.id)||(b.grudge&&b.grudge.id===a.id)||armies.some(q=>!q.dead&&q.target&&((q.k===a&&q.target.k===b)||(q.k===b&&q.target.k===a)));
 const ch=clamp(.5+(rel(a,b)+rel(b,a))/120-(war?.35:0),.05,.97);if(Math.random()>ch){note(b,b.name+' turns down a trade agreement offered by '+a.name+'.',false);return'no'}
 a.pact=a.pact||{};b.pact=b.pact||{};a.pact[b.id]=b.pact[a.id]=year+40;addRel(a,b,12);addRel(b,a,12);if(a.grudge&&a.grudge.id===b.id)a.grudge=null;if(b.grudge&&b.grudge.id===a.id)b.grudge=null;
 for(const q of armies)if(!q.dead&&q.target&&(q.state==='march'||q.state==='hunt')&&((q.k===a&&q.target.k===b)||(q.k===b&&q.target.k===a))){q.hunt=null;goHome(q)}
 note(a,a.name+' and '+b.name+' sign a trade agreement. For forty years they trade freely and neither makes war on the other.',true);UI.toast(a.name+' and '+b.name+' sign a trade agreement');return'ok'}
function tryAlliance(k){if(k.rogue||!k.towns.length||k.mad>year||k.exp)return false;const live=kingdoms.filter(q=>q.towns.length&&!q.rogue);if(live.length<3)return false;
 /* the third party: whoever k already has a grudge against, or else the strongest rival that is not a friend */
 let C=k.grudge?live.find(q=>q.id===k.grudge.id):null;if(!C||friends(k,C)){C=null;for(const q of live)if(q!==k&&!friends(k,q)&&rel(k,q)+rel(q,k)<20&&(q.pop||0)>(k.pop||0)*.8&&(!C||(q.pop||0)>(C.pop||0)))C=q} /* never a people it is fond of */if(!C)return false;
 let B=null,bc=0;for(const q of live){if(q===k||q===C||q.mad>year||q.exp||(q.ally&&q.ally.until>year)||friends(q,C))continue;const sc=rel(k,q)+rel(q,k);if(sc<-30)continue;
  const ch=.04+Math.max(0,sc)/200*.9+(q.grudge&&q.grudge.id===C.id?.15:0)+(pactOn(k,q)?.1:0);if(ch>bc){bc=ch;B=q}}
 if(!B||Math.random()>bc)return false;const until=year+50,gf=(k.gifts&&k.gifts[B.id])||(B.gifts&&B.gifts[k.id]);
 k.ally={id:B.id,vs:C.id,until};B.ally={id:k.id,vs:C.id,until};k.grudge={id:C.id,y:year};B.grudge={id:C.id,y:year};k.genCD=0;B.genCD=0;addRel(k,B,15);addRel(B,k,15);addRel(C,k,-20);addRel(C,B,-20);
 note(k,k.name+' and '+B.name+' become allies against '+C.name+'.'+(gf?' The gifts that passed between them are not forgotten.':' A shared rival makes friends of them.'),true);UI.toast(k.name+' and '+B.name+' ally against '+C.name);return true}
function diploStep(k,dtY){k.dipT=(k.dipT||0)+dtY;if(k.dipT<1)return;const dy=k.dipT;k.dipT=0;
 if(k.rel)for(const id in k.rel){const fl=5*Math.min(6,(k.gifts&&k.gifts[id])||0),v=k.rel[id];if(v>fl)k.rel[id]=Math.max(fl,v-.3*dy);else if(v<fl)k.rel[id]=Math.min(fl,v+.5*dy)} /* feelings fade, but a gift is never quite forgotten */
 if(k.pact)for(const id in k.pact){if(k.pact[id]>year)k.treasury+=(k.gross||0)*.03*dy;else{delete k.pact[id];const o=kingdoms.find(q=>q.id===+id);if(o&&o.towns.length&&k.id<o.id)note(k,'The trade agreement between '+k.name+' and '+o.name+' runs out.',false)}}
 if(k.ally){const B=kingdoms.find(q=>q.id===k.ally.id),C=kingdoms.find(q=>q.id===k.ally.vs);
  if(!B||!B.towns.length||!C||!C.towns.length||k.ally.until<=year){if(B&&B.towns.length)note(k,'The alliance of '+k.name+' and '+B.name+' comes to an end'+(!C||!C.towns.length?': their common rival is gone.':'.'),true);if(B&&B.ally&&B.ally.id===k.id)B.ally=null;k.ally=null}
  else if(!k.grudge)k.grudge={id:C.id,y:year}}
 else{if(k.dipA===undefined)k.dipA=4+Math.random()*6;k.dipA-=dy;if(k.dipA<=0){k.dipA=6+Math.random()*5;tryAlliance(k)}}}
/* ---------- the star, and what its light does to each world ---------- */
let star={type:'G',n:1,T:5772,R:1,x:-640,y:-330};const STAR_D0=Math.hypot(640,330),fires=[];
function starLum(){return star.n*star.R*star.R*Math.pow(star.T/5772,4)}
function starColor(T){T=clamp(T===undefined?star.T:T,2400,50000);for(let i=1;i<STARC.length;i++)if(T<=STARC[i][0]){const a=STARC[i-1],b=STARC[i],u=(T-a[0])/(b[0]-a[0]);return'rgb('+Math.round(a[1]+(b[1]-a[1])*u)+','+Math.round(a[2]+(b[2]-a[2])*u)+','+Math.round(a[3]+(b[3]-a[3])*u)+')'}return'rgb(155,176,255)'}
function setStar(type){const S=STARS[type];if(!S)return;star.type=type;star.T=S.T;star.R=S.R}
/* mean surface temperature in degrees C. Every world is taken to sit where one Sun-like star keeps it at 15 C (288 K);
   a planet's temperature scales with the fourth root of the light it receives: T = 288 K x L^(1/4), L = stars x R^2 x (T/5772)^4 */
function planetTemp(p){return 288*Math.pow(starLum(),.25)-273}
let climT=0;
function climate(p,dy){const tc=planetTemp(p),arr=p===curP?type:(p.st&&p.st.type);if(!arr)return;const mode=tc<-5?'cold':tc>30?'hot':'';
 if(mode!==(p.clim||'')){p.clim=mode;const m=mode==='cold'?'The light that reaches '+p.name+' weakens and it grows cold, about '+Math.round(tc)+' \u00b0C. Forests and grassland begin to freeze into tundra.':mode==='hot'?'The planet '+p.name+' grows hot, about '+Math.round(tc)+' \u00b0C. Wildfires break out, and grass and forest begin to burn away to desert.':'The climate of '+p.name+' turns mild again, about '+Math.round(tc)+' \u00b0C. What was lost does not grow back by itself.';
  if(year>1){note(null,m,true);if(p===curP)UI.toast(mode==='cold'?p.name+' is freezing':mode==='hot'?p.name+' is burning':p.name+' is mild again')}}
 if(!mode)return;const sev=mode==='cold'?-5-tc:tc-30,n=Math.ceil(N*clamp(.004+sev*.0008,.004,.02)*Math.min(dy,3)),live=p===curP;let ch=0;
 for(let q=0;q<n;q++){const i=Math.floor(Math.random()*N),t=arr[i];let nt=-1;
  if(mode==='cold'){if(t===FOREST||t===GRASS||t===MARSH)nt=TUNDRA;else if(tc<-40&&(t===DESERT||t===SAND))nt=TUNDRA}
  else{if(t===GRASS)nt=DESERT;else if(t===FOREST||t===MARSH)nt=GRASS;else if(t===TUNDRA)nt=tc>45?DESERT:GRASS}
  if(nt<0)continue;ch++;if(live){const x=i%W,y=(i/W)|0;setTile(x,y,nt);if(mode==='hot'&&(t===GRASS||t===FOREST)&&fires.length<260)fires.push({x:x+.5,y:y+.5,p:p.id})}else arr[i]=nt}
 if(ch&&!live){p.st.terrV=(p.st.terrV||1)+1;p.tt=-9}}
function climateAll(dtY){climT+=dtY;if(climT<1)return;const dy=climT;climT=0;for(const p of planets)if(p.kind==='rocky'&&!p.dead)climate(p,dy)}
/* no more than ten kingdoms may share a world */
const MAXK=10;function liveKingdoms(){return kingdoms.filter(k=>k.towns.length).length}
/* war fever: when the land is crowded with armies, every one of them attacks all-out, whatever the odds */
let frenzy=false,frT=0;
function feverCheck(dtY){frT+=dtY;if(frT<1)return;frT=0;let n=0;for(const a of armies)if(!a.dead&&!a.pack&&a.k&&armySize(a)>=2)n++;
 if(!frenzy&&n>=10){frenzy=true;note(null,'War fever. With '+n+' armies crowding the land, every one of them attacks all-out. No one counts the odds any more.',true);UI.toast('War fever: every army attacks')}
 else if(frenzy&&n<=5){frenzy=false;note(null,'The war fever is spent. Only '+n+' armies are left standing.',true);UI.toast('The war fever is over')}}
/* madness: a kingdom driven mad attacks everyone it can reach, whatever the odds, until the fit passes */
function madden(k,years){const was=k.mad>year;k.mad=year+(years||30);k.genCD=0;
 /* the mad king empties his towns into the army: about one person in five is marched off to fight */
 if(!was){let made=0;for(const t of k.towns.slice().sort((a,b)=>tpop(b)-tpop(a))){if(made>=4)break;const p=tpop(t),n=Math.floor(p*.2);if(n<3)continue;losePeople(t,n);
   let a=armies.find(q=>q.k===k&&!q.dead&&!q.pack&&q.home===t&&q.state!=='battle');if(!a){a=newArmy(t.x+townRad(t)+1.5,t.y+1,k,t,false);a.state='garrison';armies.push(a)}
   a.units.inf=(a.units.inf||0)+Math.round(n*.45);a.units.brig=(a.units.brig||0)+Math.round(n*.3);a.units.archer=(a.units.archer||0)+Math.round(n*.25);a.t=9;made++}}if(!was){note(k,'A madness falls on '+k.name+'. Its rulers see enemies everywhere and send their armies against every neighbour.',true);UI.toast(k.name+' goes mad')}return!was}
function calm(k){if(!(k.mad>year))return false;k.mad=0;note(k,'The madness lifts from '+k.name+'. Its armies are called home.',true);for(const a of armies)if(a.k===k&&!a.dead&&(a.state==='march'||a.state==='hunt')){a.hunt=null;goHome(a)}return true}
/* in a two-player game the two sides are out to defeat each other */
function mpRiv(a,b){return typeof MP!=='undefined'&&MP.on()&&!!a.owner&&!!b.owner&&a.owner!==b.owner}
function considerAttack(a){const k=a.k;if(a.pack)return false;/* Future societies make war like anyone else and are never limited to defending; attacked, they strike back and overrun the attacker */const mad=!a.player&&(k.mad>year||frenzy);if(!mad&&(a.player?!genAttack:!autoWar)){a.why=a.player?'waiting: "My generals attack" is switched off':'waiting: wars are switched off';return false}if(armySize(a)<(mad?1:2)){a.why='too few soldiers to attack';return false}
 if(mad){let best=null,bd=1e9;const mode=((k.noBoat||0)>year?0:1)|2 /* any army may cross water if it can build boats at the shore */,busy=new Set();for(const o of armies)if(o!==a&&o.k===k&&!o.dead&&o.target)busy.add(o.target.id);
  /* nearest first, and only the closest few are checked for a route: checking every town for every army froze big worlds */
  const cand=[];for(const t of towns){if(t.k===k||(allied(k,t.k)&&!(k.mad>year)))continue;const d=(t.x-a.x)**2+(t.y-a.y)**2;if(d<140*140)cand.push([d*(busy.has(t.id)?6:1),t])}cand.sort((p,q)=>p[0]-q[0]);
  for(let i=0;i<cand.length&&i<5;i++)if(canReach(a,cand[i][1],mode)){best=cand[i][1];break}
  if(!best){a.why='no town it can reach';return false}a.revenge=false;a.target=best;a.state='march';a.f=null;a.why='';declare(a,best);return true}
 if(k.grudge&&(year-k.grudge.y>=40||!kingdoms.some(q=>q.id===k.grudge.id)))k.grudge=null;const gr=!a.player&&k.grudge?k.grudge.id:0;a.revenge=false;
 const cl=!a.player&&!gr&&k.claim&&year-k.claim.y<30&&towns.includes(k.claim.town)&&k.claim.town.k.id===k.claim.id?k.claim.town:null;if(k.claim&&!cl&&!a.player&&!gr)k.claim=null;
 /* a big army goes looking for a rival army it thinks it can beat */
 if(!a.player&&armySize(a)>=12){let foe=null,fd=28*28;const mp0=armyPower(a);for(const o of armies){if(o.dead||o.pack||!o.k||o.k===k||friends(k,o.k)||o.state==='battle'||armySize(o)<6)continue;if(gr&&o.k.id!==gr)continue;const d=(o.x-a.x)**2+(o.y-a.y)**2;if(d<fd&&mp0>armyPower(o)*(.9+Math.random()*.5)&&landLine(a.x,a.y,o.x,o.y)){fd=d;foe=o}}
  if(foe&&Math.random()<GOV[k.gov].ag*.45*(k.crowded?2:1)*(k.hungry?1.6:1)*(k.warT>0||gr?1.8:1)){a.hunt=foe;a.state='hunt';a.t=0;a.f=null;k.warT=6;foe.k.warT=6;
   if(!foe.k.grudge&&!gr)foe.k.grudge={id:k.id,y:year,town:(foe.home&&foe.home.name)||'its army',told:0};
   const nt=nearestTown(foe.x,foe.y);note(k,'The army of '+k.name+', '+Math.round(armySize(a))+' strong, marches out to destroy the army of '+foe.k.name+(nt?' near '+nt.name:'')+'.',true);return true}}
 const busy=new Set();if(k.crowded)for(const o of armies)if(o!==a&&o.k===k&&!o.dead&&o.target&&o.target.k)busy.add(o.target.k.id);
 const raid=!a.player&&!gr&&canRaid(k);a.raid=raid;
 const mode=((k.noBoat||0)>year?0:1)|2 /* any army may cross water if it can build boats at the shore */,mpw=armyPower(a);let best=null,bd=1e9,bestR=null,bdR=1e9;for(const t of towns){if(t.k===k||friends(k,t.k))continue;if(gr&&t.k.id!==gr)continue;if(raid&&dev(t.k)>=dev(k))continue;const d=(t.x-a.x)**2+(t.y-a.y)**2;if(d<120*120&&canReach(a,t,mode)){let sc=a.player||gr?d:k.hungry||raid?-((t.Kmax||t.K||20)+(t.ores?t.ores.length*40:0))/(Math.sqrt(d)+25):-((t.out||.1)+tpop(t)*.002)*(t===cl?3:1)*weakF(t,mpw)*(busy.has(t.k.id)?.35:1)/(Math.sqrt(d)+25); /* the unprovoked go for the richest prize within reach, and above all a weak one; a crowded realm spreads its armies over every neighbour */if(!a.player&&!gr&&mpRiv(k,t.k)){if(sc<bdR){bdR=sc;bestR=t}}if(sc<bd){bd=sc;best=t}}}
 if(bestR)best=bestR; /* two-player: the other side's towns come first */
 if(!best){a.why='no enemy town it can reach';return false}
 let dp=0;for(const d of armies)if(d.k===best.k&&!d.dead)dp+=armyPower(d)*((d.x-best.x)**2+(d.y-best.y)**2<36?1.2:.5);
 const mp=armyPower(a);dp*=.6+Math.random()*.8; /* scouts' reports are never exact */
 const rv=!a.player&&!gr&&mpRiv(k,best.k);
 if(mp<dp*(gr?.95:raid?.8:rv?1:!a.player&&armySize(a)>=40?1:(k.hungry||k.crowded)&&!a.player?1.05:1.15)){a.why='thinks '+best.k.name+' is too strong';if(a.player&&!a.warned){a.warned=1;UI.status('The general at '+a.home.name+' judges '+best.k.name+' too strong and holds his ground.')}return false}
 const big=(!a.player&&armySize(a)>=40)||raid; /* a really big army does not sit at home: it always marches on another town */
 if(!a.player&&!gr&&!big&&!rv){const r=k.ruler,ag=GOV[k.gov].ag*(r?1.25-r.dip*.08:1)*(k.hungry?2.4:1)*(best===cl?2.2:1)*((best.k.wealth||0)>(k.wealth||0)?1.3:1)*(k.crowded?2.4:1)*(mp>dp*2.2?2.2:1)*(year-best.founded<40||tpop(best)<80?1.5:1);if(Math.random()>ag*1.1){a.why='getting ready to attack '+best.name;return false}if(best===cl&&!k.claim.told){k.claim.told=1;note(k,k.name+' presses its claim to '+best.name+' by force.',true)}}
 a.revenge=!!gr;a.target=best;a.state='march';a.f=null;a.why='';declare(a,best);return true}
/* ---------- boats: an army that must cross water stops at the shore, fells trees from forest close by and builds its own boats ---------- */
const chops=[];
function boatKind(k){return k.era<=3?'canoes':k.era<=8?'warships':'battleships'}
function wetT(x,y){x|=0;y|=0;if(x<0||y<0||x>=W||y>=H)return false;const t=type[y*W+x];return t===SEA||t===FRESH}
function needBoat(a){if(a.fleet||a.pack)return false;if(wetT(a.x,a.y)){a.fleet={kind:boatKind(a.k),n:1};return false}if(a.wp&&wetT(a.wp[0],a.wp[1]))return true;
 /* look one tile ahead along the route, the same way the next step will be chosen */
 const f=a.f;if(!f)return false;const cx=clamp(a.x|0,0,W-1),cy=clamp(a.y|0,0,H-1);let b=-1,bd=f[cy*W+cx];if(bd<0)return false;for(let k=0;k<8;k++){const x=cx+DX[k],y=cy+DY[k];if(x<0||y<0||x>=W||y>=H)continue;const v=f[y*W+x];if(v>=0&&v<bd){bd=v;b=k}}
 return b>=0&&wetT(cx+DX[b],cy+DY[b])}
function shipStep(a,dtY){const k=a.k,t=a.target,s=a.ship;if(!s||!t||!towns.includes(t)||t.k===k){a.ship=null;a.state=a.home?'retreat':'idle';return}k.warT=6;s.t+=dtY;
 if(s.cut<s.need&&s.t>=(s.cut+1)*.35){let bx=-1,by=-1,bd=13*13;const cx=a.x|0,cy=a.y|0;for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H||type[y*W+x]!==FOREST)continue;const d=dx*dx+dy*dy;if(d<bd){bd=d;bx=x;by=y}}
  if(bx<0){note(k,'The army of '+k.name+' reaches the water on its way to '+t.name+', but there is no forest near the shore to build boats from. It turns back.',false);a.why='no forest near the shore to build boats';a.ship=null;a.cool=year+10;k.noBoat=year+25;goHome(a);return}
  setTile(bx,by,GRASS);s.cut++;s.cx=bx+.5;s.cy=by+.5;if(chops.length<300)chops.push({x:bx+.5,y:by+.5,p:curP?curP.id:0})}
 if(s.cut>=s.need&&s.t>=s.need*.35+.5){const kind=boatKind(k);a.fleet={kind,n:s.need};a.ship=null;a.state='march';a.f=null;a.dt=0;k.boatTold=k.boatTold||{};const first=!k.boatTold[kind];k.boatTold[kind]=1;
  note(k,'The army of '+k.name+' fells '+s.need+' tree'+(s.need>1?'s':'')+' and builds '+kind+' to cross the water to '+t.name+'.',first)}}
/* ---------- mer-warriors: they live in the water, guard the coast of the nearest civilization, and grow in number by themselves ---------- */
const MERCAP=60;
/* mer-warriors never turn on their own side: the same kingdom, its friends, or (two players) any kingdom of the same player */
function merSide(k,o){return k===o||friends(k,o)||(typeof MP!=='undefined'&&MP.on()&&!!k.owner&&k.owner===o.owner)}
function updateMer(a,dtY){a.mv=0;let k=a.k&&kingdoms.includes(a.k)&&a.k.towns.length?a.k:null;
 if(!k){const t=(a.own&&nearestTown(a.x,a.y,q=>q.k.owner===a.own))||nearestTown(a.x,a.y);if(t){a.k=t.k;a.town=t;k=t.k}else{a.n-=dtY*.5;if(a.n<1)a.dead=true;return}}
 if(a.n>=2)a.n=Math.min(MERCAP,a.n+a.n*.035*(1-a.n/MERCAP)*dtY); /* their own logistic growth, about 3.5% a year toward 60 a pod */
 let foe=null,bd=20*20;if(k.owner)a.own=k.owner;for(const o of armies){if(o.dead||!o.k||merSide(k,o.k)||!o.target||o.target.k!==k||(o.state!=='march'&&o.state!=='ship'))continue;const d=(o.x-a.x)**2+(o.y-a.y)**2;if(d>=bd)continue;
  let wet=false;for(let dy=-3;dy<=3&&!wet;dy++)for(let dx=-3;dx<=3;dx++)if(wetT(o.x+dx,o.y+dy)){wet=true;break}if(wet){bd=d;foe=o}}
 const swim=(tx,ty,sp)=>{const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy);if(d<.05)return;const st=Math.min(sp,d),nx=a.x+dx/d*st,ny=a.y+dy/d*st;a.dir=dx<0?-1:1;if(wetT(nx,ny)){a.x=nx;a.y=ny;a.mv=1}else if(wetT(nx,a.y)){a.x=nx;a.mv=1}else if(wetT(a.x,ny)){a.y=ny;a.mv=1}};
 if(foe){swim(foe.x,foe.y,3.6*dtY);a.foe=year;const d=Math.hypot(foe.x-a.x,foe.y-a.y);
  /* at the water's edge the army is held while the fight lasts. Mer-warrior and soldier fight one against one: a mer-warrior is worth about one and a half
     foot soldiers, so a few of them stop a small force, but an army with the numbers or the stronger troops cuts them down and passes */
  if(d<4.2){foe.merHold=year+.5;a.fight=year;a.acc=(a.acc||0)+Math.max(1,Math.min(a.n,armySize(foe))*.35)*2*dtY;
   while(a.acc>=1&&a.n>=.5&&armySize(foe)>=.5){a.acc--;const P=duelPick([foe]);if(!P)break;
    const SM=1.5*Math.sqrt(UNITS.inf.atk*UNITS.inf.hp)*tech(foe.k.era)*clamp(Math.sqrt(a.n/armySize(foe)),.55,1.8),SS=duelStr(P),pw=Math.pow(SM,1.5)/(Math.pow(SM,1.5)+Math.pow(SS,1.5));
    if(Math.random()<pw){const kl=Math.min(1/(UNITS[P[1]].worth||1),foe.units[P[1]]);foe.units[P[1]]-=kl;foe.lost=(foe.lost||0)+kl}else a.n-=1}
   if(!a.told){a.told=1;note(k,'Mer-warriors rise from the water to defend the coast of '+k.name+' against the army of '+foe.k.name+'.',false)}
   if(armySize(foe)<1){foe.dead=true;a.told=0;note(k,'The mer-warriors of '+k.name+' destroy the army of '+foe.k.name+' at the water’s edge'+(a.town&&towns.includes(a.town)?' near '+a.town.name:'')+'.',true)}
   if(a.n<.5){a.dead=true;foe.merHold=0;note(k,'The mer-warriors guarding '+k.name+' are cut down by the army of '+foe.k.name+', which passes on.',true)}}return}
 a.told=0;
 /* rival pods that meet fight each other, and luck decides a great deal: one side may be destroyed, driven off, or both may break away */
 if(!(a.flee>year)){let riv=null,rd=14*14;for(const o of agents){if(o===a||o.kind!=='mer'||o.dead||!o.k||merSide(k,o.k)||o.flee>year)continue;const d=(o.x-a.x)**2+(o.y-a.y)**2;if(d<rd){rd=d;riv=o}}
  if(riv){swim(riv.x,riv.y,2.4*dtY);if(rd<3.4*3.4){if(!(year-a.duelY<2)){a.luck=.7+Math.random()*.6;a.n0=a.n}a.duelY=year;a.fight=year;if(!riv.n0||!(year-riv.duelY<2))riv.n0=riv.n;
    riv.n-=Math.min(riv.n,a.n*.45*a.luck*(.75+Math.random()*.5)*dtY);const at=a.town&&towns.includes(a.town)?' off '+a.town.name:'';
    if(riv.n<1){riv.dead=true;note(k,'The mer-warriors of '+k.name+' destroy a rival pod from '+riv.k.name+at+'.',true)}
    else if(riv.n<riv.n0*.45&&Math.random()<1.2*dtY){riv.flee=year+15;note(k,'The mer-warriors of '+k.name+' drive off a pod from '+riv.k.name+at+'.',false)}
    else if(Math.random()<.05*dtY){riv.flee=year+10;a.flee=year+10;note(k,'Mer-warriors of '+k.name+' and '+riv.k.name+' clash'+at+' and break away, neither side the winner.',false)}}
   return}}
 a.t-=dtY;if(a.t<=0||!a.go){a.t=1.5+Math.random()*2;for(let i=0;i<8;i++){const x=(a.hx||a.x)+(Math.random()-.5)*10,y=(a.hy||a.y)+(Math.random()-.5)*10;if(wetT(x,y)){a.go=[x,y];break}}}
 if(a.go)swim(a.go[0],a.go[1],1.1*dtY)}
function updateArmy(a,dtY){if(a.merHold>year&&a.state!=='battle'){a.mv=0;return}if(a.state==='garrison'&&a.fleet)a.fleet=null;if(a.state==='ship'){a.mv=0;shipStep(a,dtY);return}
 const k=a.k,sp=(a.units.cav&&armySize(a)===a.units.cav?4.6:3.4)*dtY;a.mv=0;
 if(k&&!kingdoms.includes(k)){a.dead=true;return}
 if(k&&(k.rogue||k.exp)&&!k.towns.length&&a.state!=='march'&&a.state!=='battle')a.state='guard';
 switch(a.state){
 case 'guard':{const s=agents.find(q=>q.kind==='sorc'&&q.k===k&&!q.dead);if(!s||k.towns.length){if(k.towns.length){a.home=k.towns[0];a.state='retreat'}else a.dead=true;return}
  if((a.x-s.x-2)**2+(a.y-s.y)**2>6)stepTo(a,s.x+2,s.y,sp);a.t+=dtY;if(a.t>=4){a.t=0;const b=armySize(a)>=1?rogueTarget(a):null;if(b){a.target=b;a.state='march';a.f=null;declare(a,b)}}break}
 case 'idle':{const t=nearestTown(a.x,a.y);if(t){a.home=t;a.k=t.k;a.state='muster'}break}
 case 'hunt':{const o=a.hunt;a.t+=dtY;if(!o||o.dead||!armies.includes(o)||o.k===k||a.t>14||(o.x-a.x)**2+(o.y-a.y)**2>50*50||!landLine(a.x,a.y,o.x,o.y)){a.hunt=null;a.t=0;a.state=a.home?'retreat':'idle';return}
  k.warT=6;o.k.warT=6;if(o.home)o.home.threat=year;
  if((o.x-a.x)**2+(o.y-a.y)**2<=3.2){if(o.state==='battle'){const b=o.battle;if(b&&b.att&&b.def){a.prev={state:'retreat',target:null};a.state='battle';a.battle=b;(b.att[0]&&b.att[0].k===o.k?b.def:b.att).push(a)}else{a.state='retreat'}}else{const ht=o.home&&towns.includes(o.home)&&o.home.k===o.k?o.home:nearestTown(o.x,o.y,q=>q.k===o.k);fieldBattle(a,o);if(ht)a.prev={state:'march',target:ht}} /* if it wins the field, it goes on to take the beaten army's town */a.hunt=null;return}
  stepTo(a,o.x,o.y,sp);break}
 case 'muster':{const t=a.home;if(!t||!towns.includes(t)||t.k!==k){const h=k&&nearestTown(a.x,a.y,q=>q.k===k);if(h)a.home=h;else a.dead=true;return}
  {const ox=townRad(t)+1.5;if((a.x-t.x-ox)**2+(a.y-t.y-1)**2>2){const r=nav(a,t,k.boats?1:0,sp,ox,1);if(r<0)stepTo(a,t.x+ox,t.y+1,sp);return}}
  if(year-(a.try||0)>(k.mad>year||frenzy?1:3)&&armySize(a)>=(k.mad>year||frenzy?1:2)){a.try=year;if(considerAttack(a))return}
  a.t+=dtY;if(a.t>=.6){a.t=0;if(!recruitOne(a)&&a.pending===0){a.state='garrison';a.t=6}}break}
 case 'garrison':{const t=a.home;if(!t||!towns.includes(t)||t.k!==k){a.state='muster';return}
  {const ox=townRad(t)+1.5;if((a.x-t.x-ox)**2+(a.y-t.y-1)**2>2){const r=nav(a,t,k.boats?1:0,sp,ox,1);if(r<0)stepTo(a,t.x+ox,t.y+1,sp);return}}
  a.t+=dtY;if(a.t>=(k.mad>year||frenzy?1.5:armySize(a)>=40?2:4)){a.t=0;if(a.pack)return;if(!considerAttack(a)&&k.warT<=0)a.state='muster'}break}
 case 'march':{const t=a.target;if(!t||!towns.includes(t)||t.k===k){a.state=a.home?'retreat':'idle';return}k.warT=6;t.k.warT=6;t.threat=year;
  if(needBoat(a)){a.state='ship';a.ship={t:0,cut:0,need:clamp(Math.ceil(armySize(a)/12),1,10)};a.why='';return} /* water ahead: build boats first */
  if(k.nuke&&!a.pack&&a.nukeT!==t.id&&year>=(k.nukeCD||0)&&(a.x-t.x)**2+(a.y-t.y)**2<AIRR[Math.max(9,k.era)]**2){a.nukeT=t.id;askNuke(k,t,'war');if(!towns.includes(t)){a.state=a.home?'retreat':'idle';return}}
  if(k.era>=9&&!a.pack){const R=AIRR[k.era];if((a.x-t.x)**2+(a.y-t.y)**2<R*R){a.air=(a.air||0)+dtY;if(a.air>=.35){a.air=0;airStrike(a,t)}}}
  const r=nav(a,t,1|2,sp,townRad(t)+5.5,.8);if(r<0){a.dt+=dtY;if(a.dt>4){a.dt=0;note(k,'The army of '+k.name+' finds no way through to '+t.name+' and turns back.',false);a.state='retreat'}}else if(r>0)arrive(a);break}
 case 'defend':{const t=a.target;if(!t||!towns.includes(t)||t.k!==k){a.state='retreat';return}
  const r=nav(a,t,k.boats?1:0,sp,townRad(t)+1.5,1);if(r>0||r<0){a.home=t;a.state='garrison';a.t=0}break}
 case 'retreat':{let t=a.home;if(!t||!towns.includes(t)||t.k!==k){t=a.home=nearestTown(a.x,a.y,q=>q.k===k);if(!t){a.dead=true;return}}
  const ox=townRad(t)+1.5,r=nav(a,t,k.boats?1:0,sp,ox,1);if(r>0){a.state='garrison';a.t=0}else if(r<0)stepTo(a,t.x+ox,t.y+1,sp);break}
 case 'battle':break}
}
/* a sorcerer placed far from any settlement serves no one: he is a rogue power of his own, with no town until he takes one */
function lonely(x,y){const t=nearestTown(x,y);if(!t)return true;const d=Math.hypot(t.x-x,t.y-y);if(d>30)return true;const a=contAt(x,y),b=contAt(t.x,t.y);return d>8&&a!==b}
function rogueSorcerer(x,y){const k=newKingdom();k.rogue=true;k.boats=true;k.sname=k.ruler?k.ruler.name:'the Nameless';usedNames.delete(k.name);k.name=k.sname+"'s host";
 const s={kind:'sorc',k,town:null,hx:x,hy:y,x,y,t:0,ph:Math.random()*9,dir:1};agents.push(s);
 note(k,'A sorcerer named '+k.sname+' appears alone in the wilds'+(contName(x,y)?' of '+contName(x,y):'')+', answering to no settlement.',true);return s}
function rogueTarget(a){const k=a.k;let best=null,bd=1e9;for(const o of towns){if(o.k===k)continue;const d=(o.x-a.x)**2+(o.y-a.y)**2;if(d<bd&&reachable(a.x,a.y,o,3)){bd=d;best=o}}return best}
/* the woodland sorcerer's spell */
function enchant(s){const t=s.town,k=t?t.k:s.k,who=t?'The sorcerer of '+t.name:'The sorcerer '+k.sname,units={};let n=0,sx=0,sy=0;
 for(const b of agents)if(b.kind==='beast'&&!b.dead&&(b.x-s.x)**2+(b.y-s.y)**2<=16*16){units[b.b]=(units[b.b]||0)+1;n++;sx+=b.x;sy+=b.y;b.dead=true}
 if(!n){UI.status('No wild beasts are within reach of '+who.replace(/^T/,'t')+'. Place some within about 16 tiles of him.');return false}
 const a=newArmy(sx/n,sy/n,k,t,true);a.pack=true;a.units=units;a.state='garrison';armies.push(a);s.cast=year;UI.sound('spell');
 const mode=((k.noBoat||0)>year?0:1)|2 /* any army may cross water if it can build boats at the shore */;let best=null,bd=1e9;for(const o of towns){if(o.k===k)continue;const d=(o.x-a.x)**2+(o.y-a.y)**2;if(d<bd&&reachable(a.x,a.y,o,mode)){bd=d;best=o}}
 if(!t){a.state='guard';if(best){a.target=best;a.state='march';declare(a,best);note(k,who+' enchants '+n+' wild beasts and leads them against '+best.name+'.',true)}else{note(k,who+' enchants '+n+' wild beasts. They gather around him.',true);UI.status('No settlement can be reached yet, so the beasts stay with the sorcerer and will march when one appears.')}return true}
 if(best){a.target=best;a.state='march';declare(a,best);note(k,'The sorcerer of '+t.name+' enchants '+n+' wild beasts and sends them against '+best.name+'.',true)}
 else{note(k,'The sorcerer of '+t.name+' enchants '+n+' wild beasts to guard the settlement.',false);UI.status('No rival settlement can be reached, so the beasts will guard '+t.name+'.')}
 return true}

/* ---------- people and animals ---------- */
/* a healer, merchant or scholar goes about the town they serve */
function updateJob(a,dtY){a.mv=0;const t=a.town;if(!t||!towns.includes(t)){a.dead=true;return}a.t-=dtY;if(a.t<=0||a.gx===undefined){a.t=1+Math.random()*2.5;const an=Math.random()*6.283,r=Math.random()*Math.max(1.2,t.rad*.6);a.gx=t.x+Math.cos(an)*r;a.gy=t.y+Math.sin(an)*r*.8}
 if((a.gx-a.x)**2+(a.gy-a.y)**2>.02)stepTo(a,a.gx,a.gy,1.1*dtY)}
/* placed by hand: the nearest army takes in a giant, elf archers, spearmen or siege engineers */
function joinArmy(u,wx,wy,own){const J=JOIN[u];let best=null,bd=1e9;for(const o of armies){if(o.dead||o.pack||!o.k||!o.k.towns.length)continue;if(own&&o.k.owner!==own)continue;const d=(o.x-wx)**2+(o.y-wy)**2;if(d<bd){bd=d;best=o}}
 if(!best)return null;best.units[u]=(best.units[u]||0)+J.n;note(best.k,J.one+' join'+(J.n===1?'s':'')+' the army of '+best.k.name+'.',u==='giant');return best}
function updateAgent(a,dtY){if(a.kind==='mer'){updateMer(a,dtY);return}if(a.kind==='job'){updateJob(a,dtY);return}const sp=2.6*dtY;a.mv=0;
 switch(a.kind){
 case 'founder':{if(!a.site){a.t-=dtY;if(a.t<=0){a.t=2;a.site=findSite(a.x,a.y,14)}return}
  if(stepTo(a,a.site[0]+.5,a.site[1]+.5,sp)){if(siteOK(a.site[0],a.site[1])){const k=a.k&&kingdoms.includes(a.k)?a.k:null;if(k||liveKingdoms()<MAXK)foundTown(a.site[0],a.site[1],k,{farmer:2});a.dead=true}else a.site=null}break}
 case 'settler':{if(followPath(a,-1,sp)){const ppl={farmer:a.n*.85,common:a.n*.15},live=kingdoms.includes(a.k);
   const rv=live&&!siteOK(a.tx,a.ty)?nearestTown(a.tx+.5,a.ty+.5,q=>q.k!==a.k&&year-q.founded<20&&(q.x-a.tx)**2+(q.y-a.ty)**2<150):null;
   if(live&&siteOK(a.tx,a.ty))foundTown(a.tx,a.ty,a.k,ppl);
   else if(rv){const alt=findSite(a.tx,a.ty,16);a.k.claim={id:rv.k.id,town:rv,y:year};
    if(alt){foundTown(alt[0],alt[1],a.k,ppl);note(a.k,'Settlers of '+a.k.name+' arrive to find '+rv.k.name+' already at '+rv.name+'. They build beside it and dispute the claim.',true)}
    else{const t=nearestTown(a.x,a.y,q=>q.k===a.k);if(t)addPeople(t,a.n);note(a.k,rv.k.name+' reached the new land first and founded '+rv.name+'. The settlers of '+a.k.name+' turn back, and their rulers dispute the claim.',true)}}
   else{const t=nearestTown(a.x,a.y,q=>q.k===a.k)||nearestTown(a.x,a.y);if(t)addPeople(t,a.n)}a.dead=true}break}
 case 'civ':{ /* a farmer who meets a general is pressed into service as a brigand */
  if(a.pr==='farmer')for(const g of armies)if(!g.pack&&!g.dead&&g.k&&(g.x-a.x)**2+(g.y-a.y)**2<2.6){g.units.brig=(g.units.brig||0)+1;a.dead=true;return}
  if(!a.town||!towns.includes(a.town)){a.t-=dtY;if(a.t<=0){a.t=3;a.town=nearestTown(a.x,a.y);if(!a.town){const an=Math.random()*6.283,nx=a.x+Math.cos(an)*3,ny=a.y+Math.sin(an)*3;if(isLand(nx,ny)){a.wx=nx;a.wy=ny}}}
   if(!a.town&&a.wx!==undefined)stepTo(a,a.wx,a.wy,sp*.4);return}
  const r=nav(a,a.town,a.town.k.boats?1:0,sp,0,.5);if(r>0){a.town.prof[a.pr]+=1;a.dead=true}else if(r<0){a.stuck=1}else a.stuck=0;break}
 case 'recruit':{const g=a.army;if(g.dead||g.state==='battle'&&0){a.town&&towns.includes(a.town)&&(a.town.prof[a.pr]+=1);a.dead=true;return}
  if(stepTo(a,g.x,g.y+.5,sp*2.2)){g.units[a.u]=(g.units[a.u]||0)+1;g.pending--;if(g.pend)g.pend[a.u]--;a.dead=true}break}
 case 'miner':{const t=a.town;if(!t||!towns.includes(t)){a.town=nearestTown(a.x,a.y);if(!a.town){a.t-=dtY;return}a.state='seek';return}
  const mode=t.k.boats?1:0;
  if(a.state==='seek'){a.t-=dtY;if(a.t>0)return;a.t=4;if((a.x-t.x)**2+(a.y-t.y)**2>9){const r=nav(a,t,mode,sp,0,.6);a.t=0;if(r<0)a.t=4;return}
   const need=neededOre(t.k);let best=null,bs=1e9;for(const o of t.ores){const pr=need.indexOf(o.d);const s=o.r*.15+(pr<0?5000:t.k.metal[o.d]*12+pr)+Math.random()*6;if(s<bs){bs=s;best=o}}
   if(!best)return;const p=pathBetween(t,best.i,mode);if(!p)return;a.path=p;a.pi=p.length-1;a.ore=best;a.state='out'}
  else if(a.state==='out'){if(followPath(a,-1,sp)){a.state='mine';a.t=1.6}}
  else if(a.state==='mine'){a.t-=dtY;a.swing=1;if(a.t<=0){a.swing=0;a.carry=a.ore.d;a.state='back';a.pi=0}}
  else if(a.state==='back'){if(followPath(a,1,sp)){t.metal[a.carry]++;if(t.metal[a.carry]===1)note(t.k,'The first load of '+DEP[a.carry].toLowerCase()+' is carried into '+t.name+'.',false);a.carry=0;a.state='seek';a.t=.3}}
  break}
 case 'wood':{const t=a.town;if(!t||!towns.includes(t)||!t.boat||!t.shore){a.dead=true;return}
  if(a.state==='seek'){a.t-=dtY;if(a.t>0)return;if(t.forestT<0){a.t=3;return}const p=pathBetween(t,t.forestT,0);if(!p){a.t=3;return}a.path=p;a.pi=p.length-1;a.tree=t.forestT;a.state='out'}
  else if(a.state==='out'){if(followPath(a,-1,sp)){a.state='chop';a.t=1}}
  else if(a.state==='chop'){a.t-=dtY;a.swing=1;if(a.t<=0){a.swing=0;a.log=1;a.state='back';a.pi=0;if(type[a.tree]===FOREST&&Math.random()<.3){setTile(a.tree%W,(a.tree/W)|0,GRASS);scanTown(t)}}}
  else if(a.state==='back'){if(followPath(a,1,sp))a.state='haul'}
  else if(a.state==='haul'){if(stepTo(a,t.shore[0]+.3,t.shore[1],sp)){a.log=0;t.boat.prog+=1/8;a.state='home';
    if(t.boat.prog>=1){t.boats++;t.boat=null;const first=!t.k.boats;t.k.boats=true;note(t.k,first?'The people of '+t.k.name+' launch their first boat at '+t.name+' and can now cross water.':'Another boat is launched at '+t.name+'.',first);UI.toast('A boat is launched at '+t.name)}}}
  else if(a.state==='home'){if(stepTo(a,t.x,t.y+.5,sp)){a.state='seek';a.t=.2}}
  break}
 case 'sorc':{if(!a.town&&a.k&&a.k.rogue){if(!kingdoms.includes(a.k)){a.dead=true;return}a.t-=dtY;if(a.t<=0){a.t=2+Math.random()*3;const an=Math.random()*6.283,r=1+Math.random()*2.5,nx=a.hx+Math.cos(an)*r,ny=a.hy+Math.sin(an)*r;if(isLand(nx,ny)){a.wx=nx;a.wy=ny}}
   if(a.wx!==undefined&&stepTo(a,a.wx,a.wy,1.2*dtY))a.wx=undefined;break}
  const t=a.town;if(!t||!towns.includes(t)){a.dead=true;return}a.t-=dtY;
  if(a.t<=0){a.t=2+Math.random()*3;const an=Math.random()*6.283,r=3+Math.random()*2.5,nx=t.x+Math.cos(an)*r,ny=t.y+Math.sin(an)*r;if(isLand(nx,ny)){a.wx=nx;a.wy=ny}}
  if(a.wx!==undefined&&Math.hypot(a.wx-a.x,a.wy-a.y)>.1)stepTo(a,a.wx,a.wy,sp*.3);break}
 case 'beast':{a.t-=dtY;const U=UNITS[a.b];
  if(a.t<=0){a.t=1+Math.random()*3;const an=Math.random()*6.283,r=1+Math.random()*4,nx=a.hx+Math.cos(an)*r,ny=a.hy+Math.sin(an)*r;
   if(a.b==='eagle'||(a.b==='croc'?tAt(nx,ny)!==MOUNT:isLand(nx,ny))){a.wx=nx;a.wy=ny}}
  if(a.wx!==undefined&&Math.hypot(a.wx-a.x,a.wy-a.y)>.1)stepTo(a,a.wx,a.wy,U.spd*.35*dtY*(a.b==='eagle'?2:1));break}}
}
function digest(){const y1=Math.floor(year);
 for(const k of kingdoms){const s=k.st;if(!s)continue;const bits=[];const p0=Math.round(s.pop0),p1=Math.round(k.pop);
  bits.push(p1>p0*1.15?'grew from '+fmt(p0)+' to '+fmt(p1)+' people':p1<p0*.9?'shrank from '+fmt(p0)+' to '+fmt(p1)+' people':'held steady at about '+fmt(p1)+' people');
  if(s.towns)bits.push('founded '+s.towns+(s.towns===1?' settlement':' settlements'));if(s.won)bits.push('conquered '+s.won+(s.won===1?' settlement':' settlements'));if(s.lost)bits.push('lost '+s.lost);
  if(s.wars)bits.push('fought '+s.wars+(s.wars===1?' war':' wars'));
  if(s.blds.length)bits.push('raised '+[...new Set(s.blds)].slice(-2).join(' and ').toLowerCase());
  if((Math.abs(p1-p0)>=25&&(p1>p0*1.15||p1<p0*.9))||s.towns||s.won||s.lost||s.wars||s.blds.length>1)note(k,'Years '+Math.floor(s.y0)+'–'+y1+': the '+GOV[k.gov].n.toLowerCase()+' of '+k.name+' ('+eraN(k)+') '+bits.join(', ')+'.',true);
  k.st={y0:year,pop0:k.pop,wars:0,towns:0,won:0,lost:0,blds:[]}}}
let histT=0;
function sim(dtY){
 year+=dtY;histT+=dtY;
 for(const k of kingdoms){k.minerN=0;k.army=0}for(const t of towns)t.minerN=0;
 for(const a of agents)if(a.kind==='miner'&&!a.dead&&a.town){a.town.minerN++;a.town.k.minerN++}
 for(const a of armies)if(!a.dead&&a.k)a.k.army+=armySize(a);
 for(let i=towns.length-1;i>=0;i--){if(towns[i].plague)updatePlague(towns[i],dtY);updateTown(towns[i],dtY)}
 for(let i=kingdoms.length-1;i>=0;i--){const k=kingdoms[i];if((k.rogue||k.exp)&&!k.towns.length){k.pop=0;k.warT=Math.max(0,(k.warT||0)-dtY);if(k.rogue?!agents.some(q=>q.kind==='sorc'&&q.k===k&&!q.dead):!armies.some(q=>q.k===k&&!q.dead)){kingdoms.splice(i,1);if(k.rebelOf){note(null,'The rebellion at '+k.rebT+' is crushed. Its leader '+k.rebLead+' is taken and the rising is over.',true);UI.toast('The rebellion at '+k.rebT+' is crushed')}}continue}updateKingdom(k,dtY)}
 for(let i=battles.length-1;i>=0;i--)updateBattle(battles[i],dtY);
 for(let i=0,n=agents.length;i<n;i++)if(!agents[i].dead)updateAgent(agents[i],dtY);
 for(let i=0,n=armies.length;i<n;i++)if(!armies[i].dead)updateArmy(armies[i],dtY);
 contacts();
 for(let i=agents.length-1;i>=0;i--)if(agents[i].dead)agents.splice(i,1);
 for(let i=armies.length-1;i>=0;i--){const a=armies[i];if(a.dead||(a.state!=='muster'&&a.state!=='idle'&&a.state!=='battle'&&armySize(a)<.5&&!a.pending&&a.state!=='garrison')){if(a.battle){const b=a.battle;b.att=b.att.filter(x=>x!==a);b.def=b.def.filter(x=>x!==a)}armies.splice(i,1)}}
 for(let i=battles.length-1;i>=0;i--){const b=battles[i];if((b.town&&!towns.includes(b.town))||!b.att.length)endBattle(b,'def');else if(!b.def.length)endBattle(b,'att')}
 if(histT>4){histT=0;for(const k of kingdoms){k.hist.push(k.pop);if(k.hist.length>240)k.hist.splice(0,2)}for(const t of towns){t.hist.push(tpop(t));if(t.hist.length>240)t.hist.splice(0,2)}}
 if(year>=digestY){digestY+=50;if(kingdoms.length)digest()}
}
if(typeof module!=='undefined')module.exports={};

const flashes=[];
/* ================= how modern systems fare ================= */
/* From the Enlightenment on, the way a society is run decides how its economy does. Each system has a typical course:
   market democracies grow fastest but suffer crashes; planned economies surge and then stall; dictatorships burn bright and short. */
function sysFx(k,dtY){const S=GSYS[k.gov];if(!S||k.era<7){k.wel=1;k.sysN=null;return{eco:1}}if(k.govY===undefined)k.govY=year;const a=year-k.govY,st=k.sys||(k.sys={});let eco=S.eco,wel=S.wel,say='';
 if(k.gov==='communist'){ /* a surge of forced industry, then a long slide */
  eco=a<25?1.25:Math.max(.68,1.25-(a-25)*.0125);wel=a<25?1.04:Math.max(.8,1.04-(a-25)*.006);say=a<25?'Forced industry is in full swing: output is surging.':eco>.95?'The surge is over and growth is slowing.':'Shortages and stagnation: the plan no longer matches what people need.';
  if(eco<.95&&!st.short){st.short=1;note(k,'Queues form outside the shops of '+k.name+'. The planned economy, once the fastest-growing of its day, can no longer supply what its people need.',true)}
  if(eco<.8&&a>55){st.T=(st.T||0)+dtY;if(st.T>=1){st.T-=1;if(Math.random()<.07){const to=k.era>=10?(Math.random()<.5?'parliamentary':'socialdem'):Math.random()<.6?'parliamentary':'dictatorship';note(k,'After '+Math.round(a)+' years the one-party state of '+k.name+' collapses under empty shelves and lost belief.',true);UI.toast('The planned economy of '+k.name+' collapses');setGov(k,to,'after the fall of its communist government')}}}}
 else if(k.gov==='dictatorship'){eco=a<15?1.14:Math.max(.8,1.14-(a-15)*.017);say=a<15?'Rearmament and great works keep everyone busy.':'The treasury is spent on arms and the economy is hollow.';
  if(a>22){st.T=(st.T||0)+dtY;if(st.T>=1){st.T-=1;if(Math.random()<(k.towns.length<(st.n0||k.towns.length)?.3:.06)){note(k,'The dictatorship of '+k.name+' falls after '+Math.round(a)+' years, worn out by war and fear.',true);setGov(k,k.era>=10?'parliamentary':'republic2','after the fall of its dictator')}}}if(!st.n0)st.n0=k.towns.length}
 else if(S.crash){ /* market economies: long booms broken by crashes */
  if(st.next===undefined)st.next=year+18+Math.random()*25;
  if(st.until&&year<st.until){eco*=S.crash;wel*=.97;say='In a slump after a market crash; it will pass.'}
  else{if(st.until){st.until=0;note(k,'Work and trade return to '+k.name+'. The slump is over, and its factories are busier than before.',false)}
   if(year>=st.next){st.until=year+4+Math.random()*4;st.next=year+22+Math.random()*28;note(k,'A market crash shakes '+k.name+': banks fail and many lose their work. '+(S.crash>=.88?'Its public safety net softens the blow.':'Free markets grow fast, but they also fall hard.'),true)}
   else say='Business is good.'}}
 else if(k.gov==='technocracy'){if(a>30){st.T=(st.T||0)+dtY;if(st.T>=1){st.T-=1;if(Math.random()<.025){note(k,'The people of '+k.name+', tired of being managed by experts they never chose, demand a vote.',true);setGov(k,'federal','by popular demand')}}}say='Run by experts and data.'}
 else if(k.gov==='absolute')say='The court resists change, and the economy falls behind its neighbours.';
 k.wel=wel;k.sysN={eco,wel,say,a};return{eco}}
/* ================= rebellion ================= */
/* A rebel leader raises the people of the nearest settlement. How many follow him is a matter of chance: usually few, sometimes most of the town. */
function startRebellion(t,x,y){const k=t.k,p=tpop(t);if(p<12)return{fail:'small'};if(liveKingdoms()>=MAXK&&k.towns.length>1)return{fail:'full'};if(kingdoms.some(q=>q.rebelOf===k.id&&q.rebT===t.name&&!q.towns.length))return{fail:'busy'};
 /* one rebellion in four overthrows the old order; the other three fail, some before a blow is struck and the rest in the fight for the town */
 const fated=Math.random()<.25,s=Math.pow(Math.random(),1.5),frac=fated?.22+Math.random()*.33:.03+s*.52,n=Math.max(3,Math.round(p*frac)),cand=makeCand(k),lead=cand.name;
 let guard=0;for(const a of armies)if(a.k===k&&!a.dead&&(a.x-t.x)**2+(a.y-t.y)**2<64)guard+=armySize(a);
 const str=frac<.1?'a handful':frac<.22?'a determined band':frac<.38?'a great part of the town':'most of the town';
 /* with too few behind him the rising never starts */
 if(frac<.1&&Math.random()>frac*5){note(k,'A rebel leader, '+lead+', calls on '+t.name+' to rise against '+leadTitle(k)+' '+(k.ruler?k.ruler.full:'')+'. Only '+n+' answer; he is seized before a blow is struck.',true);return{fail:'fizzle',n,frac,lead}}
 losePeople(t,n);const r=newKingdom();usedNames.delete(r.name);r.cult=k.cult;r.name=freshName(k.cult.k);r.era=k.era;r.eraStart=year;r.exp=true;r.rebelOf=k.id;r.rebT=t.name;r.rebLead=lead;
 const opts=(GOVOPT[k.era]||[]).filter(g=>g!==k.gov&&GOV[g]);r.gov=opts.length?pick(opts):k.gov;r.regnal={};newRuler(r,cand);
 let px=x,py=y;if(!isLand(px,py)||Math.hypot(px-t.x,py-t.y)>townRad(t)+8){px=t.x+townRad(t)+2;py=t.y+1}
 const a=newArmy(px,py,r,null,false);a.units={brig:Math.round(n*.6),inf:Math.round(n*.3),archer:Math.round(n*.1)};a.target=t;a.state='march';a.fate=fated?1:-1;armies.push(a);r.warT=6;k.warT=Math.max(k.warT,6);t.threat=year;
 /* loyal townsfolk take up arms for the old order when the garrison is thin */
 {const loyal=Math.max(fated||guard>=2?0:2,Math.round(Math.max(0,tpop(t)*(.1+Math.random()*.25)-guard)));if(loyal>=2){losePeople(t,loyal);const m=newArmy(t.x+townRad(t)+1.5,t.y+1,k,t,false);m.units={inf:Math.round(loyal*.6),brig:Math.round(loyal*.4)};m.state='garrison';m.militia=true;armies.push(m);guard+=loyal}}
 note(k,'A rebel leader, '+lead+', raises '+t.name+' against '+leadTitle(k)+' '+(k.ruler?k.ruler.full:'')+' of '+k.name+': '+str+', '+n+' people, take up arms'+(guard?' against '+Math.round(guard)+' soldiers and loyal townsfolk':'; no one stands against them')+'.',true);
 return{n,frac,lead,str,guard,r}}
/* ================= a nuclear weapon ================= */
const nukes=[];
function nukeTown(k,t,why){const o=t.k,p=tpop(t),dead=p*(.85+Math.random()*.13),nm=t.name,lead=leadTitle(k)+' '+(k.ruler?k.ruler.full:'');nukes.push({x:t.x,y:t.y,p:curP?curP.id:0});
 k.nukeUsed=(k.nukeUsed||0)+1;if(k.st)k.st.wars=k.st.wars||0;
 note(k,(why==='ret'?lead+' of '+k.name+' answers in kind: a nuclear weapon falls on '+nm+'.':lead+' of '+k.name+' orders a nuclear weapon dropped on '+nm+'.')+' The settlement vanishes in a single flash; about '+Math.round(dead)+' of its '+Math.round(p)+' people are killed.',true);UI.toast('An nuclear weapon destroys '+nm);UI.sound('age');
 /* blast and fire flatten everything near; fallout sickens the country around */
 for(const a of armies){if(a.dead||a.pack)continue;const d=Math.hypot(a.x-t.x,a.y-t.y);if(d<8){const f=a.k===k?.6:.15;for(const u in a.units)a.units[u]*=f}}
 for(const q of towns){if(q===t)continue;const d=Math.hypot(q.x-t.x,q.y-t.y);if(d<10){losePeople(q,tpop(q)*.18*(1-d/10));q.worn=Math.max(q.worn||0,.3)}}
 const cx=Math.floor(t.x),cy=Math.floor(t.y);
 const wipe=p-dead<40||p<600;if(wipe){removeTown(t);note(o,nm+' is wiped from the map. Nothing remains but ash.',true)}
 else{losePeople(t,dead);t.buildings=[];t.worn=.65;t.wearing=false;t.nuked=year;t.drawN=-1;for(const b of t.buildings)b.ruin=true}
 for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H||dx*dx+dy*dy>14)continue;const q=type[y*W+x];if(!isWaterT(q)&&q!==MOUNT&&!(townMask[y*W+x]&&!wipe))setTile(x,y,DESERT)}
 if(kingdoms.includes(o)){o.grudge={id:k.id,y:year,town:nm,told:0};
  /* deterrence: a victim that also holds the bomb may strike back at once */
  if(o.nuke&&why!=='ret'&&k.towns.length&&year-(o.retY||-99)>3){o.retY=year;const tg=k.towns.slice().sort((a,b)=>tpop(b)-tpop(a))[0];askNuke(o,tg,'ret')}}}
function askNuke(k,t,why){k.nukeCD=year+15;const go=yes=>{if(!towns.includes(t)||t.k===k||!kingdoms.includes(k))return;if(yes)nukeTown(k,t,why);else note(k,leadTitle(k)+' '+(k.ruler?k.ruler.full:'')+' of '+k.name+' holds back from using a nuclear weapon on '+t.name+'.',true)};
 go(Math.random()<GOV[k.gov].ag*.18*(t.k.nuke&&why!=='ret'?.35:1)*(why==='ret'?3.2:1))}
/* ================= planets and space ================= */
/* Every planet is a whole world of its own. Only one is loaded into the working arrays at a time; the others are kept aside and are
   swapped in briefly each step so that their peoples go on living while you look elsewhere. */
const PLN=shortNames(['Tellus','Kepra','Vesta','Oriel','Nym','Thalos','Ceres','Hydra','Icar','Selene','Aruna','Zarya','Pallas','Juno','Tethys','Rhea','Dione','Mimas','Phoebe','Triton','Oberon','Ariel','Umbra','Callis','Ganym','Lethe','Nyx','Hemera','Sedna','Eris','Varda','Ixion','Orcus','Quaoar','Maia','Kore']);
const planets=[],missions=[],launches=[];let curP=null,pidc=1,bgSim=false,misc=1;
function homePlanet(){if(!planets.length){curP={id:pidc++,name:freshName(PLN),kind:'rocky',x:0,y:0,size:1,water:70,home:true,hue:210,st:null};planets.push(curP)}return curP}
function stashWorld(p){let s=p.st;if(!s)s=p.st={type:new Uint8Array(N),dep:new Uint8Array(N),mask:new Uint8Array(N)};s.type.set(type);s.dep.set(dep);s.mask.set(townMask);
 s.towns=towns.slice();s.kingdoms=kingdoms.slice();s.agents=agents.slice();s.armies=armies.slice();s.battles=battles.slice();s.strikes=strikes.slice();s.continents=continents;s.terrV=terrV;s.digestY=digestY;s.histT=histT;let pp=0;for(const t of towns)pp+=tpop(t);s.pop=pp}
function loadWorld(p){const s=p.st,put=(a,b)=>{a.length=0;if(b)for(const q of b)a.push(q)};if(s){type.set(s.type);dep.set(s.dep);townMask.set(s.mask)}else{type.fill(0);dep.fill(0);townMask.fill(0)}
 put(towns,s&&s.towns);put(kingdoms,s&&s.kingdoms);put(agents,s&&s.agents);put(armies,s&&s.armies);put(battles,s&&s.battles);put(strikes,s&&s.strikes);continents=s&&s.continents?s.continents:[];contDone=false;
 terrV=s&&s.terrV?s.terrV:1;routeV++;digestY=s&&s.digestY?s.digestY:Math.ceil((year+1)/50)*50;histT=s&&s.histT?s.histT:0}
function switchPlanet(p){homePlanet();if(p===curP)return;stashWorld(curP);loadWorld(p);curP=p}
function planetPop(p){if(p.kind==='hab')return p.pop||0;if(p===curP){let s=0;for(const t of towns)s+=tpop(t);return s}return p.st?p.st.pop||0:0}
function planetTowns(p){return p===curP?towns.length:p.st&&p.st.towns?p.st.towns.length:0}
/* a new rocky world: bare rock and dust, with seas filling its low ground up to the share of water chosen */
function genSurface(water,seed){const v=new Float32Array(N),o=seed*37.7;for(let y=0;y<H;y++)for(let x=0;x<W;x++)v[y*W+x]=vnoise(x*.018+o,y*.018-o)*.55+vnoise(x*.05-o,y*.05+o)*.3+vnoise(x*.13+o*2,y*.13)*.15;
 const srt=Float32Array.from(v).sort(),th=water>=100?9:water<=0?-9:srt[Math.min(N-1,Math.floor(N*water/100))],top=srt[N-1];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,h=v[i];let t=SEA;if(h>=th){const r=(h-th)/Math.max(.001,top-th),pole=y<16||y>H-17;t=r>.82?MOUNT:r>.6?HILLS:pole?TUNDRA:r<.06&&water>0?SAND:DESERT}type[i]=t;dep[i]=(t===MOUNT||t===HILLS)&&hash2(x+seed,y)<.03?1+Math.floor(hash2(y,x+seed)*5):0;townMask[i]=0}
 terrV++;routeV++;contDone=false}
function addPlanet(kind,x,y,size,water){homePlanet();const p={id:pidc++,name:freshName(PLN),kind,x,y,size:clamp(size||1,.4,3),water:kind==='gas'?0:clamp(water===undefined?50:water,0,100),hue:Math.floor(Math.random()*360),ring:kind==='gas'&&Math.random()<.5,seed:Math.floor(Math.random()*1000),st:null};planets.push(p);
 if(kind==='rocky'){const act=curP;stashWorld(act);loadWorld(p);curP=p;genSurface(p.water,p.seed);stashWorld(p);loadWorld(act);curP=act}return p}
function reshapePlanet(p,water){if(p.kind!=='rocky'||planetTowns(p))return false;p.water=clamp(water,0,100);const act=curP;if(p!==act){stashWorld(act);loadWorld(p);curP=p}genSurface(p.water,p.seed||1);if(p!==act){stashWorld(p);loadWorld(act);curP=act}return true}
/* future societies look beyond their own world */
function buildHabitat(k){let src=k.capital,bw=-1;for(const t of k.towns)if((t.worn||0)>bw&&tpop(t)>400){bw=t.worn||0;src=t}const pc=tpop(src);if(pc<400)return false;
 const kid=k.origin?k.origin.k:k.id;let h=planets.find(p=>p.kind==='hab'&&p.parent===curP.id&&p.kid===kid);const n=Math.round(clamp(pc*.08,200,2500));losePeople(src,n);
 if(!h){h={id:pidc++,name:freshName(PLN),kind:'hab',parent:curP.id,kid,kn:k.name,col:k.color,orb:1.9+Math.random()*.9,ang:Math.random()*6.283,x:curP.x,y:curP.y,size:.22,water:0,hue:200,pop:n,cap:n*3,st:null};planets.push(h);
  note(k,k.name+' builds '+h.name+', a habitat in orbit above '+curP.name+': '+n+' people leave '+src.name+' to live in space.',true);UI.toast(k.name+' builds the orbital habitat '+h.name)}
 else{h.pop+=n;h.cap=Math.min(120000,h.cap+n*3);note(k,k.name+' enlarges its orbital habitat '+h.name+': '+n+' more people leave '+src.name+' for space. '+Math.round(h.pop)+' now live there.',h.pop>5000&&!h.told5&&(h.told5=1))}
 launches.push({p:curP.id,x:src.x,y:src.y});return true}
function spaceAI(dtY){homePlanet();for(const k of kingdoms){if(k.era<11||!k.capital)continue;if(k.spT===undefined)k.spT=5+Math.random()*6;k.spT-=dtY*(k.decay?2.5:1);if(k.spT>0)continue;k.spT=22+Math.random()*18;
  /* orbital habitats can no longer be built: a people that needs more must find more land and minerals */

  if(planets.length<2)continue;
  const cap=k.capital,pc=tpop(cap);if(pc<400)continue;const tg=planets.filter(p=>p!==curP&&p.kind==='rocky');if(!tg.length)continue;
  tg.sort((a,b)=>Math.hypot(a.x-curP.x,a.y-curP.y)-Math.hypot(b.x-curP.x,b.y-curP.y));const to=tg[Math.floor(Math.random()*Math.random()*tg.length)];
  const n=Math.round(clamp(pc*.05,120,600)),sol=Math.round(clamp(pc*.01,10,80));losePeople(cap,n+sol);const dist=Math.hypot(to.x-curP.x,to.y-curP.y);
  missions.push({own:k.owner||'',id:misc++,from:curP.id,to:to.id,kn:k.name,col:k.color,cult:CULT.indexOf(k.cult),gov:k.gov,kid:k.origin?k.origin.k:k.id,n,sol,t0:year,dur:clamp(3+dist/160,3,14)});launches.push({p:curP.id,x:cap.x,y:cap.y});
  note(k,k.name+' launches a starship from '+cap.name+' toward the planet '+to.name+', carrying '+n+' colonists and '+sol+' soldiers.',true);UI.toast(k.name+' launches a starship toward '+to.name);UI.sound('age')}}
function colonyKingdom(m){const k=newKingdom();usedNames.delete(k.name);k.name=m.kn;k.color=m.col;k.cult=CULT[m.cult]||k.cult;k.era=11;k.eraStart=year;k.gov=GOV[m.gov]?m.gov:k.gov;k.origin={k:m.kid,p:m.from};if(m.own)k.owner=m.own; /* a colony belongs to the same player as the people who sent it */k.regnal={};newRuler(k);return k}
function landMission(m){const from=planets.find(p=>p.id===m.from),fn=from?from.name:'another world';let kin=kingdoms.find(q=>(q.origin&&q.origin.k===m.kid)||q.id===m.kid);
 let site=null,bs=12;for(let i=0;i<400;i++){const x=3+Math.floor(Math.random()*(W-6)),y=3+Math.floor(Math.random()*(H-6));if(!siteOK(x,y))continue;const s=siteWorth(x,y);if(s>bs){bs=s;site=[x,y]}}
 const rivals=towns.filter(t=>t.k!==kin);let tgt=null,lx=0,ly=0;
 if(rivals.length&&!m.peace&&(!site||Math.random()<.45)){rivals.sort((a,b)=>tpop(b)-tpop(a));const cand=rivals[Math.floor(Math.random()*Math.min(3,rivals.length))];for(let i=0;i<40&&!tgt;i++){const an=Math.random()*6.283,r=7+Math.random()*4,x=cand.x+Math.cos(an)*r,y=cand.y+Math.sin(an)*r;if(isLand(x,y)&&landLine(x,y,cand.x,cand.y)){tgt=cand;lx=x;ly=y}}}
 if(tgt){if(!kin){kin=colonyKingdom(m);kin.exp=true}const a=newArmy(lx,ly,kin,null,false);a.units={inf:Math.round(m.sol*.55),archer:Math.round(m.sol*.3),cav:Math.round(m.sol*.15)};a.target=tgt;a.state='march';armies.push(a);
  note(kin,'A starship of '+m.kn+' from '+fn+' lands '+m.sol+' soldiers on '+curP.name+' and attacks '+tgt.name+'.',true);tgt.k.invBy={p:m.from,y:year};declare(a,tgt);UI.toast('Invaders from '+fn+' land near '+tgt.name);return 'attack'}
 if(site){if(!kin)kin=colonyKingdom(m);const t=foundTown(site[0],site[1],kin,{farmer:m.n*.5,common:m.n*.3+m.sol,baker:m.n*.1,smith:m.n*.07,noble:m.n*.03});note(kin,'Colonists of '+m.kn+' from '+fn+' land on '+curP.name+' and found '+t.name+'.',true);UI.toast(m.kn+' founds '+t.name+' on '+curP.name);return 'colony'}
 note(null,'A starship of '+m.kn+' reaches '+curP.name+' but finds no dry land fit to settle, and is lost.',true);return 'lost'}
function arriveMissions(){for(let i=missions.length-1;i>=0;i--){const m=missions[i];if(year<m.t0+m.dur)continue;missions.splice(i,1);const p=planets.find(q=>q.id===m.to);if(!p||p.kind!=='rocky')continue;
  const act=curP,sd=dirty;if(p!==act){stashWorld(act);loadWorld(p);curP=p;bgSim=true}try{landMission(m)}finally{if(p!==act){stashWorld(p);loadWorld(act);curP=act;bgSim=false;dirty=sd}}}}
/* one step of time for every world */
function simAll(dtY){homePlanet();const y0=year;sim(dtY);feverCheck(dtY);spaceAI(dtY);const y1=year;
 for(const p of planets)if(p.kind==='hab'){p.ang+=dtY*.12;const o=planets.find(q=>q.id===p.parent);if(o){const r=64*o.size*p.orb;p.x=o.x+Math.cos(p.ang)*r;p.y=o.y+Math.sin(p.ang)*r*.6}if(p.pop>0&&p.cap>0)p.pop+=.02*p.pop*(1-p.pop/p.cap)*dtY;p.size=clamp(.2+Math.log10(p.pop+10)*.05,.2,.5)}
 if(planets.length>1){const act=curP,sd=dirty,keep={toast:UI.toast,sound:UI.sound,status:UI.status,age:UI.age,monarch:UI.monarch,govern:UI.govern};
  let any=false;for(const p of planets){if(p===act||p.dead||p.kind!=='rocky'||!p.st||!p.st.towns||!(p.st.towns.length||p.st.armies.length))continue;
   if(!any){any=true;bgSim=true;UI.toast=UI.sound=UI.status=UI.age=()=>{};UI.monarch=(k,a,b,d)=>d(Math.random()<.5?a:b);UI.govern=null}
   stashWorld(curP);loadWorld(p);curP=p;year=y0;try{sim(dtY);spaceAI(dtY)}catch(e){if(typeof console!=='undefined')console.warn(e)}year=y1}
  if(any){if(curP!==act){stashWorld(curP);loadWorld(act);curP=act}bgSim=false;dirty=sd;Object.assign(UI,keep)}}
 reapPlanets();climateAll(dtY);arriveMissions()}
