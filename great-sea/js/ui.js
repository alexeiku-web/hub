'use strict';
/* ===== The Great Sea — interface: tools, input, screens, sound, saving, main loop ===== */
let speed=1,modal=false,tool={kind:'land',v:GRASS},brush=4,soundOn=true;
const ptr={x:0,y:0,in:false,down:false,pan:false,lx:0,ly:0,lw:null,dropT:0},pts=new Map();let spaceDown=false,pinch=null;
function status(m){$('status').textContent=m}
UI.status=status;
UI.toast=(m)=>{const d=document.createElement('div');d.className='toast';d.textContent=m;$('toasts').appendChild(d);setTimeout(()=>d.remove(),5000);while($('toasts').children.length>3)$('toasts').firstChild.remove()};

/* ---------- sound ---------- */
let AC=null;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f,t0,dur,type,vol,slide){const a=AC,o=a.createOscillator(),g=a.createGain(),lp=a.createBiquadFilter();o.type=type;o.frequency.setValueAtTime(f,t0);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t0+dur);
 lp.type='lowpass';lp.frequency.value=type==='sawtooth'?1800:6000;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+.03);g.gain.exponentialRampToValueAtTime(.001,t0+dur);o.connect(lp);lp.connect(g);g.connect(a.destination);o.start(t0);o.stop(t0+dur+.05)}
function noiseBurst(t0,dur,vol,freq){const a=AC,n=a.sampleRate*dur,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource(),g=a.createGain(),f=a.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=2;s.buffer=b;g.gain.value=vol;s.connect(f);f.connect(g);g.connect(a.destination);s.start(t0)}
UI.sound=(k)=>{if(!soundOn||!AC)return;try{const t=AC.currentTime+.02;
 if(k==='age'){[[392,0],[523,.16],[659,.32],[784,.48],[1047,.72]].forEach(([f,d],i)=>{tone(f,t+d,i===4?1.6:.34,'sawtooth',.11);tone(f/2,t+d,i===4?1.6:.34,'triangle',.09)});tone(131,t,2.2,'triangle',.1);noiseBurst(t+.72,.5,.05,5000)}
 else if(k==='battle'){for(let i=0;i<5;i++)noiseBurst(t+i*.13+Math.random()*.05,.09,.12,2500+Math.random()*2500);tone(98,t,.5,'sawtooth',.08)}
 else if(k==='spell'){tone(330,t,1.3,'sine',.1,1320);tone(495,t+.1,1.2,'sine',.07,1980);tone(660,t+.25,1.1,'triangle',.05,2640)}
 else if(k==='found'){tone(784,t,.9,'sine',.09);tone(1175,t+.12,1,'sine',.06)}
 else if(k==='crown'){tone(523,t,.5,'triangle',.09);tone(659,t+.18,.5,'triangle',.09);tone(784,t+.36,.9,'triangle',.1)}}catch(e){}};

/* ---------- the banner for a new Age ---------- */
let ageT=null;
UI.age=(k)=>{const E=ERAS[k.era],G=GOV[k.gov],el=$('age');
 el.innerHTML=`<div class="ak" style="color:${k.color}">${k.name}</div><div class="at">enters the</div><h1>${E.n}</h1><div class="as">${E.span}</div><p>${E.note}</p><div class="ag">Now governed as <b>${/^[AEIOU]/.test(G.n)?'an':'a'} ${G.n.toLowerCase()}</b></div><p class="ad">${G.d}</p>`;
 el.hidden=false;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(ageT);ageT=setTimeout(()=>el.hidden=true,7500)};
$('age').addEventListener('click',()=>$('age').hidden=true);

/* ---------- choosing a monarch ---------- */
const BAR=(l,v)=>`<div class="br"><span>${l}</span><i><b style="width:${v*10}%"></b></i><em>${v}</em></div>`;
/* photographs supplied for Stone Age men; everyone else is drawn */
const STONE=[1,2,3,4].map(i=>{const im=new Image();im.src='img/stone-'+i+'.jpg';return im});
const rset=(p,n)=>Array.from({length:n},(_,i)=>{const im=new Image();im.src='img/'+p+'-'+(i+1)+'.jpg';return im});
const RULERS={m:{0:[...STONE,...rset('rm0',8)],1:rset('rm1',12),2:rset('rm2',12)},f:{0:rset('rf0',4),1:rset('rf1',4),2:rset('rf2',4)}};
function portrait(cv,c,k){const g=cv.getContext('2d'),w=cv.width,h=cv.height,r=i=>hash2(c.seed,i),e=k.era;
 {const set=RULERS[c.female?'f':'m'][e],im=set&&set[Math.abs(c.seed|0)%set.length];if(im&&im.complete&&im.naturalWidth){const sc=h/im.naturalHeight,sw=w/sc;g.drawImage(im,(im.naturalWidth-sw)/2,0,sw,im.naturalHeight,0,0,w,h);return}}
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,['#3a2f4a','#2f3f4a','#4a3a2f','#2f4a3a'][(r(1)*4)|0]);bg.addColorStop(1,'#14181f');g.fillStyle=bg;g.fillRect(0,0,w,h);
 const skin=['#f1cfae','#e6b991','#d9a882','#c99670','#f5d9bd'][(r(2)*5)|0],sk2=shade(skin,.82),hair=['#2a1d14','#4a3220','#7a5230','#b08a4a','#8a8a8a','#a3472a','#d9d2c4'][(r(3)*7)|0],cx=w/2;
 const robe=['#6a1f2a','#1f3a6a','#4a2a6a','#2a5a3a','#6a4a1f'][(r(4)*5)|0];
 /* shoulders and robe */
 g.fillStyle=robe;g.beginPath();g.moveTo(cx-w*.46,h);g.quadraticCurveTo(cx-w*.42,h*.7,cx-w*.14,h*.66);g.lineTo(cx+w*.14,h*.66);g.quadraticCurveTo(cx+w*.42,h*.7,cx+w*.46,h);g.fill();
 g.fillStyle=e>=3?'#e9e2d0':'#8a6a45';g.beginPath();g.moveTo(cx-w*.14,h*.66);g.lineTo(cx,h*.82);g.lineTo(cx+w*.14,h*.66);g.lineTo(cx+w*.09,h*.63);g.lineTo(cx-w*.09,h*.63);g.fill();
 if(e>=1){g.strokeStyle='#e2b657';g.lineWidth=3;g.beginPath();g.moveTo(cx-w*.3,h*.78);g.quadraticCurveTo(cx,h*.98,cx+w*.3,h*.78);g.stroke();g.fillStyle='#e2b657';g.beginPath();g.arc(cx,h*.89,5,0,7);g.fill()}
 /* long hair behind */
 if(c.female||r(5)>.6){g.fillStyle=hair;g.beginPath();g.ellipse(cx,h*.46,w*.27,h*.3,0,0,7);g.fill()}
 /* neck, head */
 g.fillStyle=sk2;g.fillRect(cx-w*.08,h*.52,w*.16,h*.14);
 const hg=g.createRadialGradient(cx-w*.06,h*.34,4,cx,h*.4,w*.28);hg.addColorStop(0,shade(skin,1.08));hg.addColorStop(1,sk2);g.fillStyle=hg;g.beginPath();g.ellipse(cx,h*.4,w*.19,h*.2,0,0,7);g.fill();
 g.fillStyle=sk2;g.beginPath();g.ellipse(cx-w*.19,h*.41,w*.025,h*.035,0,0,7);g.ellipse(cx+w*.19,h*.41,w*.025,h*.035,0,0,7);g.fill();
 /* hair on top */
 g.fillStyle=hair;g.beginPath();g.ellipse(cx,h*.27,w*.2,h*.1,0,Math.PI,0);g.fill();g.beginPath();g.moveTo(cx-w*.2,h*.27);g.quadraticCurveTo(cx-w*.22,h*.36,cx-w*.17,h*.4);g.lineTo(cx-w*.15,h*.28);g.moveTo(cx+w*.2,h*.27);g.quadraticCurveTo(cx+w*.22,h*.36,cx+w*.17,h*.4);g.lineTo(cx+w*.15,h*.28);g.fill();
 /* face */
 const ey=h*.39,ex=w*.075;g.fillStyle='#fff';g.beginPath();g.ellipse(cx-ex,ey,w*.032,h*.014,0,0,7);g.ellipse(cx+ex,ey,w*.032,h*.014,0,0,7);g.fill();
 g.fillStyle=['#3a2a1a','#3a5a7a','#4a6a3a','#5a4a3a'][(r(6)*4)|0];g.beginPath();g.arc(cx-ex,ey,w*.017,0,7);g.arc(cx+ex,ey,w*.017,0,7);g.fill();g.fillStyle='#111';g.beginPath();g.arc(cx-ex,ey,w*.008,0,7);g.arc(cx+ex,ey,w*.008,0,7);g.fill();
 g.strokeStyle=shade(hair,.8);g.lineWidth=c.female?1.6:2.6;const br=c.war>6?-.012:.002;g.beginPath();g.moveTo(cx-ex-w*.04,ey-h*.03+h*br);g.lineTo(cx-ex+w*.04,ey-h*.035-h*br);g.moveTo(cx+ex-w*.04,ey-h*.035-h*br);g.lineTo(cx+ex+w*.04,ey-h*.03+h*br);g.stroke();
 g.strokeStyle=shade(skin,.68);g.lineWidth=1.6;g.beginPath();g.moveTo(cx+w*.005,ey+h*.01);g.quadraticCurveTo(cx+w*.035,h*.46,cx,h*.47);g.stroke();
 g.strokeStyle=c.female?'#a8483f':'#7a4038';g.lineWidth=c.female?2.6:2;g.beginPath();const sm=(c.dip-5)*.0025;g.moveTo(cx-w*.055,h*.515-h*sm);g.quadraticCurveTo(cx,h*.52+h*sm*2,cx+w*.055,h*.515-h*sm);g.stroke();
 g.fillStyle='rgba(180,90,70,.14)';g.beginPath();g.ellipse(cx-w*.11,h*.46,w*.04,h*.025,0,0,7);g.ellipse(cx+w*.11,h*.46,w*.04,h*.025,0,0,7);g.fill();
 if(!c.female&&r(7)>.35){g.fillStyle=hair;g.beginPath();g.moveTo(cx-w*.17,h*.44);g.quadraticCurveTo(cx-w*.16,h*.62,cx,h*.64+(e<5?h*.04:0));g.quadraticCurveTo(cx+w*.16,h*.62,cx+w*.17,h*.44);g.quadraticCurveTo(cx+w*.1,h*.535,cx,h*.535);g.quadraticCurveTo(cx-w*.1,h*.535,cx-w*.17,h*.44);g.fill();g.strokeStyle='#7a4038';g.lineWidth=1.6;g.beginPath();g.moveTo(cx-w*.04,h*.52);g.lineTo(cx+w*.04,h*.52);g.stroke()}
 if(c.age>38){g.strokeStyle='rgba(90,50,30,.3)';g.lineWidth=1;g.beginPath();g.moveTo(cx-w*.1,h*.32);g.lineTo(cx+w*.1,h*.32);g.moveTo(cx-w*.13,h*.41);g.lineTo(cx-w*.15,h*.43);g.moveTo(cx+w*.13,h*.41);g.lineTo(cx+w*.15,h*.43);g.stroke()}
 /* what they wear on their head, by era */
 const ty=h*.235;
 if(e===0){g.strokeStyle='#8a6a45';g.lineWidth=5;g.beginPath();g.moveTo(cx-w*.19,ty+8);g.quadraticCurveTo(cx,ty-2,cx+w*.19,ty+8);g.stroke();g.fillStyle='#e9e2d0';for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(cx+i*12-3,ty+3);g.lineTo(cx+i*12,ty-9);g.lineTo(cx+i*12+3,ty+3);g.fill()}}
 else if(e===3){g.strokeStyle='#6f8f3a';g.lineWidth=3;for(let i=-4;i<=4;i++){g.beginPath();g.ellipse(cx+i*w*.045,ty+8-Math.abs(i)*-1.5,6,3,i*.3,0,7);g.stroke()}}
 else if(e>=9){/* modern heads of state go bare-headed */}
 else{g.fillStyle='#e2b657';g.beginPath();g.moveTo(cx-w*.18,ty+12);g.lineTo(cx-w*.19,ty-8);g.lineTo(cx-w*.1,ty+2);g.lineTo(cx-w*.05,ty-14);g.lineTo(cx,ty+2);g.lineTo(cx+w*.05,ty-14);g.lineTo(cx+w*.1,ty+2);g.lineTo(cx+w*.19,ty-8);g.lineTo(cx+w*.18,ty+12);g.fill();g.fillStyle='#b8862f';g.fillRect(cx-w*.18,ty+8,w*.36,5);g.fillStyle=['#c33','#36c','#3a6'][(r(8)*3)|0];for(const o of[-.05,.05]){g.beginPath();g.arc(cx+w*o,ty-8,3,0,7);g.fill()}}
 const v=g.createRadialGradient(cx,h*.45,w*.3,cx,h*.5,w*.8);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.45)');g.fillStyle=v;g.fillRect(0,0,w,h)}
UI.govern=(k,opts,lean,why,done)=>{modal=true;const el=$('mon'),E=ERAS[k.era],pc=v=>(v>=1?'+':'\u2212')+Math.abs(Math.round((v-1)*100))+'%';
 const card=g=>{const G=GOV[g];return`<div class="mc gv${g===lean?' ln':''}"><h3>${G.n}</h3><div class="ma">led by a ${G.lead[0].toLowerCase()}${G.mon?' \u00b7 hereditary':''}</div><div class="gd">${G.d}</div>
  <div class="ge"><span>Taxes ${pc(G.tx)}</span><span>Growth ${pc(G.gr)}</span><span>Armies ${pc(G.ar)}</span><span>${G.ag>=.7?'Warlike':G.ag>=.4?'Assertive':G.ag>=.2?'Cautious':'Peaceable'}</span></div>
  ${g===lean?'<div class="gl">Where its own history is heading</div>':''}<button data-g="${g}">${g===k.gov?'Keep the ':'Become a '}${G.n.toLowerCase()}</button></div>`};
 el.innerHTML=`<div class="mw" style="max-width:1100px"><h2>How shall ${k.name} be governed?</h2><p>${why?k.name+' is changing '+why+'. ':k.name+' enters the '+E.n+' ('+E.span+'). '}It has been a ${GOV[k.gov].n.toLowerCase()} of ${fmt(k.pop)} people. These are the forms of government that societies of this age took.</p><div class="mr">${opts.map(card).join('')}</div></div>`;
 el.hidden=false;UI.sound('crown');el.onclick=e=>{const bt=e.target.closest('button');if(!bt)return;el.hidden=true;modal=false;done(bt.dataset.g)}};
UI.nuke=(k,t,why,done)=>{modal=true;const el=$('mon'),o=t.k,ld=leadTitle(k)+' '+(k.ruler?k.ruler.full:''),p=tpop(t);
 el.innerHTML=`<div class="mw"><h2 style="color:#ff8a5c">${why==='ret'?'Answer with the atomic bomb?':'Use the atomic bomb?'}</h2>
 <p>${why==='ret'?`${o.name} has just destroyed a settlement of ${k.name} with an atomic bomb. ${ld} can strike back at ${t.name}, their largest settlement.`:`${k.name} is at war with ${o.name}, and its army is within reach of ${t.name}. ${ld} of the ${kTitle(k).toLowerCase()} must decide.`}</p>
 <p><b>${t.name}</b> · ${fmt(p)} people · ${eraN(o)} ${GOV[o.gov].n.toLowerCase()} of ${o.name}</p>
 <p>The bomb would kill nearly everyone in ${t.name} in a single flash${p<600?' and wipe it from the map':''}, destroy every building, burn the land around it and poison neighbouring settlements with fallout. ${o.nuke&&why!=='ret'?`<b>${o.name} also holds the bomb</b> and may answer in kind against ${k.name}'s largest settlement.`:why==='ret'?'':`${o.name} has no such weapon and cannot answer.`}</p>
 <div style="display:flex;gap:14px;justify-content:center;margin-top:16px"><button data-n="1" style="padding:12px 22px;font-size:16px;border-radius:10px;border:1px solid #ff8a5c;background:#3a1810;color:#ffd9c7;cursor:pointer">Drop the bomb</button><button data-n="0" style="padding:12px 22px;font-size:16px;border-radius:10px;border:1px solid #7fb08a;background:#12261a;color:#d6f0dc;cursor:pointer">Hold back</button></div></div>`;
 el.hidden=false;UI.sound('crown');el.onclick=e=>{const bt=e.target.closest('button');if(!bt)return;el.hidden=true;modal=false;done(bt.dataset.n==='1')}};
UI.monarch=(k,a,b,done)=>{modal=true;const el=$('mon');const card=(c,i)=>{const t=GOV[k.gov].lead[c.female?1:0];return`<div class="mc"><canvas width="200" height="230" id="pc${i}"></canvas><h3>${t} ${c.name}</h3><div class="ma">aged ${c.age}, ${c.trait}</div>
 ${BAR('Warfare',c.war)}${BAR('Stewardship',c.stew)}${BAR('Diplomacy',c.dip)}${BAR('Learning',c.learn)}
 <div class="ml"><b>${LEAN[c.lean].n}</b> — ${LEAN[c.lean].d}.</div><button data-i="${i}">Crown ${c.name}</button></div>`};
 el.innerHTML=`<div class="mw"><h2>Who shall rule ${k.name}?</h2><p>The ${GOV[k.gov].n.toLowerCase()} has grown to ${fmt(k.pop)} people and the succession is open. Warfare strengthens armies, stewardship fills the treasury, diplomacy keeps the peace, and learning shortens the road to the next age. What a ruler favours will shape how the realm is governed later.</p><div class="mr">${card(a,0)}${card(b,1)}</div></div>`;
 el.hidden=false;portrait($('pc0'),a,k);portrait($('pc1'),b,k);UI.sound('crown');
 el.onclick=e=>{const bt=e.target.closest('button');if(!bt)return;el.hidden=true;modal=false;done(bt.dataset.i==='0'?a:b)}};

/* ---------- tools ---------- */
const PEOPLE=[['founder','Founder','#f4c430'],['general','General','#b02a2a'],['farmer','Farmer','#8a7a3a'],['baker','Baker','#e9e2d0'],['smith','Blacksmith','#5a5d66'],['noble','Nobleman','#7a2f8f'],['common','Commoner','#4f7f9f'],['miner','Dwarf miner','#c9722a'],['mer','Mer-warriors','#1f9e93'],['sorc','Sorcerer','#2f8f5a'],['rebel','Rebel leader','#d0402b'],['healer','Healer','#f3f3ee'],['merchant','Merchant','#b0449a'],['scholar','Scholar','#3a66c9']];
const BCOL={bear:'#5a3d28',lion:'#c9973f',tiger:'#e08a2a',wolf:'#7d8186',puma:'#b98a5a',eagle:'#4a3424',croc:'#5a7a40',elephant:'#8b8f96',boar:'#4a3628',snake:'#6f9a2a'};
function iconCv(kind,col){const c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d'),R0=ROLE[kind]||{s:'circle',c:'#1f9e93'};if(kind==='mer'){g.fillStyle='#1f9e93';g.beginPath();g.ellipse(18,21,7,9,0,0,7);g.fill();g.fillStyle='#bfeee6';g.beginPath();g.arc(18,10,5,0,7);g.fill();g.strokeStyle='#e2c66a';g.lineWidth=2.5;g.beginPath();g.moveTo(29,32);g.lineTo(29,5);g.moveTo(25,11);g.lineTo(25,5);g.moveTo(33,11);g.lineTo(33,5);g.moveTo(25,11);g.lineTo(33,11);g.stroke();g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.ellipse(18,30,11,3,0,0,7);g.stroke();return c.toDataURL()}shapePath(g,R0.s,18,18,10.5);g.fillStyle=col||R0.c;g.fill();g.lineWidth=3;g.lineJoin='round';g.strokeStyle=kind==='smith'?'#f3ead6':'#0c1620';g.stroke();return c.toDataURL()}
function buildTools(){const el=$('tools');let h='<h3>Landforms</h3><div class="g2">';
 [GRASS,FOREST,HILLS,MOUNT,DESERT,MARSH,TUNDRA,SAND,FRESH,RAPIDS,SEA].forEach(t=>{const c=TERR[t].c;h+=`<button class="tb" data-k="land" data-v="${t}"><i class="sw" style="background:rgb(${c})"></i>${t===SEA?'Sea':t===FRESH?'Lake, river':TERR[t].n}</button>`});
 h+='</div><h3>Brush size</h3><input type="range" id="bs" min=".6" max="12" step=".2" value="4">';
 h+='<h3>Ore deposits</h3><div class="g2">';for(let d=1;d<=5;d++)h+=`<button class="tb" data-k="ore" data-v="${d}" title="Place on hills or mountains"><i class="sw" style="background:${DEPC[d]}"></i>${DEP[d].split(' ')[0]}</button>`;h+='</div>';
 h+='<h3>People</h3><div class="g2">';for(const p of PEOPLE)h+=`<button class="tb" data-k="${p[0]}"><img class="ic" src="${iconCv(p[0])}" alt="">${p[1]}</button>`;h+='</div>';
 h+='<h3>Join an army</h3><div class="g2">';for(const u in JOIN)h+=`<button class="tb" data-k="${u}" title="${JOIN[u].one} with each click. They join the nearest army."><img class="ic" src="${iconCv(u)}" alt="">${u==='giant'?'Giant':u==='siege'?'Engineers':UNITS[u].n}</button>`;h+='</div>';
 h+='<h3>Crops</h3><div class="g2">';CROPS.forEach((c,i)=>h+=`<button class="tb" data-k="crop" data-v="${i}" title="${c.note}"><i class="sw" style="background:${c.c}"></i>${c.n.split(' ')[0]}</button>`);h+='</div>';
 h+='<h3>Plagues</h3><div class="g2">';PLAGUES.forEach((p,i)=>h+=`<button class="tb" data-k="plague" data-v="${i}"><span class="ic" style="display:inline-block;border-radius:50%;background:${p.col};box-shadow:0 0 0 2px rgba(255,255,255,.25) inset"></span>${p.n.replace('Pandemic ','').replace('Bubonic ','').replace(/^./,m=>m.toUpperCase())}</button>`);h+='<button class="tb" data-k="cure" data-v="0" title="Click a sick settlement to end its plague"><span class="ic" style="display:inline-block;border-radius:50%;background:#e9f7ee;box-shadow:0 0 0 2px #3fae6a inset"></span>Cure one</button><button class="tb" id="cureall" title="End every plague everywhere, now"><span class="ic" style="display:inline-block;border-radius:50%;background:#3fae6a"></span>End all</button></div>';
 h+='<h3>Diplomacy</h3><div class="g2"><button class="tb" data-k="gift" data-v="0" title="Click a settlement of the giver, then a settlement of the kingdom that receives the gift"><span class="ic" style="display:inline-block;border-radius:3px;background:#e2b657;box-shadow:0 0 0 2px #8a5a12 inset"></span>Gift</button><button class="tb" data-k="pact" data-v="0" title="Click a settlement of one kingdom, then one of another, to offer a trade agreement that keeps them from war"><span class="ic" style="display:inline-block;border-radius:3px;background:#7fd0a8;box-shadow:0 0 0 2px #1f6a4a inset"></span>Trade deal</button></div>';
 h+='<h3>Powers</h3><div class="g2"><button class="tb" data-k="mad" data-v="0" title="Click a settlement: its whole kingdom goes mad and attacks everybody"><span class="ic" style="display:inline-block;border-radius:50%;background:#c23bd6;box-shadow:0 0 0 2px #ffd0ff inset"></span>Madness</button><button class="tb" data-k="calm" data-v="0" title="Click a settlement to end its kingdom\'s madness"><span class="ic" style="display:inline-block;border-radius:50%;background:#e9f1ff;box-shadow:0 0 0 2px #6aa0e8 inset"></span>Calm</button></div>';
 h+='<h3>Wild beasts</h3><div class="g2">';BEASTS.forEach((b,i)=>h+=`<button class="tb" data-k="beast" data-v="${i}"><img class="ic" src="${iconCv('beast',BEASTC[b])}" alt="">${UNITS[b].n.replace(/s$/,'').replace('Wolve','Wolf')}</button>`);h+='</div>';
 h+='<h3>Soldiers (key)</h3><div class="g2 key">';for(const u of['knight','archer','cav','inf','brig'])h+=`<span><img class="ic" src="${iconCv(u)}" alt="">${ROLE[u].n}</span>`;h+='</div>';
 h+='<h3>Look</h3><div class="g2"><button class="tb" data-k="inspect"><i class="sw" style="background:#f3ead6"></i>Inspect</button><button class="tb" data-k="hand"><i class="sw" style="background:#888"></i>Move map</button></div>';
 h+='<h3>World</h3><label><input type="checkbox" id="ga" checked>My generals attack when they have the advantage</label><label><input type="checkbox" id="aw" checked>Realms raise armies and wage war on their own</label><label><input type="checkbox" id="ag" checked>Ask me how each society is governed in a new age</label><div id="build" style="font-size:11px;color:#8fa0b8;margin:6px 0 2px">Game version: 1 Jan, 2:00 pm</div><label><input type="checkbox" id="fq" checked>Quick facts (short explanations as new things appear)</label><label><input type="checkbox" id="snd" checked>Sound</label><button class="tb" id="nw">Start a new world</button>';
 el.innerHTML=h;markTool();
 $('nw').addEventListener('click',e=>{e.stopPropagation();const b=$('nw');if(b.dataset.sure){try{localStorage.removeItem(SAVE_KEY);localStorage.removeItem(OLD_KEY)}catch(x){}resetWorld();if(typeof SAVES!=='undefined')SAVES.newGame();b.textContent='Start a new world';delete b.dataset.sure;$('intro').hidden=false}else{b.dataset.sure=1;b.textContent='Click again to erase this world';setTimeout(()=>{b.textContent='Start a new world';delete b.dataset.sure},4000)}});
 el.addEventListener('click',e=>{const b=e.target.closest('.tb');if(!b||b.id==='nw')return;if(b.id==='cureall'){const n=endAllPlagues();status(n?'Every plague is ended: '+n+' settlement'+(n>1?'s':'')+' freed.':'No settlement is sick right now.');if(n)UI.toast('All plagues are lifted');return}tool={kind:b.dataset.k,v:+b.dataset.v||0};markTool();tip()});
 $('bs').addEventListener('input',e=>brush=+e.target.value);$('ga').addEventListener('change',e=>genAttack=e.target.checked);$('aw').addEventListener('change',e=>autoWar=e.target.checked);$('ag').addEventListener('change',e=>askGov=e.target.checked);$('snd').addEventListener('change',e=>soundOn=e.target.checked)}
function markTool(){document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.k===tool.kind&&(+b.dataset.v||0)===tool.v))}
function tip(){const k=tool.kind;status(k==='land'?(tool.v===FRESH?'Draw lakes and rivers with a small brush. People need boats to cross them.':tool.v===RAPIDS?'Rapids: white water that even boats cannot pass.':tool.v===MOUNT?'Mountains: invading armies cannot cross them.':'Draw '+TERR[tool.v].n.toLowerCase()+' onto the map.'):
 k==='ore'?'Place '+DEP[tool.v].toLowerCase()+' on hills or mountains. Dwarf miners will carry it home.':k==='founder'?'A founder starts a settlement at once where you click. Every founder begins a new people of his own, separate from all others.':
 k==='general'?'A general joins the nearest settlement and turns its people into soldiers, one by one.':k==='farmer'?'Farmers grow the food. A farmer who meets a general becomes a brigand.':k==='baker'?'Bakers become archers when a general recruits them.':
 k==='smith'?'Blacksmiths become knights when a general recruits them.':k==='noble'?'Noblemen become cavalry when a general recruits them.':k==='common'?'Commoners become foot soldiers when a general recruits them.':k==='miner'?'Dwarf miners cut ore near their settlement and carry it home. A realm needs them to reach the metal ages.':
 JOBS[k]?JOBS[k].n+': click in or beside a settlement. '+JOBS[k].tip:JOIN[k]?UNITS[k].n+': click anywhere. '+JOIN[k].one+' join the nearest army with each click.'+(k==='giant'?' A giant is worth ten soldiers.':''):k==='mer'?'Mer-warriors live only in water. Place them in the sea, a lake or a river: each click adds one. They guard the coast of the nearest civilization against attacking armies. Each is worth about one and a half soldiers, so a bigger or stronger army can cut them down and pass.':k==='gift'?'Gift: click a settlement of the kingdom that gives, then a settlement of the kingdom that receives. A tenth of the giver\'s treasury changes hands. Gifts are remembered, and make an alliance between the two more likely.':k==='pact'?'Trade deal: click a settlement of one kingdom, then one of another. If they accept, they trade and cannot make war on each other for forty years. Friendly kingdoms nearly always accept; enemies often refuse.':k==='rebel'?'Rebel leader: place him and the nearest settlement rises against its rulers. One rising in four overthrows the old order and founds a new society, and you choose its government; the other three fail.':k==='sorc'?'One woodland sorcerer per settlement, or place one alone in the wilds or on an empty island to make a rogue sorcerer who rules himself. Select him with Inspect, then press Enchant beasts.':k==='crop'?CROPS[tool.v].n+': '+CROPS[tool.v].note+' Click a field beside a settlement to sow it there; each field keeps its own crop.':k==='mad'?'Madness: click any settlement and its whole kingdom goes mad for 30 years. It raises armies and attacks everybody it can reach, even when it cannot win.':k==='calm'?'Calm: click a settlement to end the madness of its kingdom and send its armies home.':k==='cure'?'Cure: click a sick settlement to end its plague at once. Use End all to stop every plague everywhere.':k==='plague'?PLAGUES[tool.v].n+' ('+PLAGUES[tool.v].ag+'): '+PLAGUES[tool.v].note+' Click a settlement to release it.':k==='beast'?'Wild '+UNITS[BEASTS[tool.v]].n.toLowerCase()+' roam where you place them until a sorcerer enchants them.':
 k==='inspect'?'Click a settlement for its details, or a sorcerer to select him.':'Drag to move the map.')}
function paintAt(wx,wy){if(typeof MP!=='undefined'&&MP.on()){if(MP.guest()){if(MP.check(MP.me(),{kind:'land'},wx,wy)){MP.act('paint',wx,wy);return}MP.act('paint',wx,wy);MP.painted() /* the guest sees its own brush at once; the host's copy follows */}else if(MP.check(MP.who(),{kind:'land'},wx,wy))return}
 const r=brush,rr=Math.ceil(r)+1,cx=Math.floor(wx),cy=Math.floor(wy);
 for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H)continue;const d2=dx*dx+dy*dy;if(d2<=r*r*(r<1.5?1:.55+.6*vnoise(x*.35+tool.v*13,y*.35))){if(tool.v>=FRESH&&type[y*W+x]===SEA)continue;setTile(x,y,tool.v)}}}
function paintLine(a,b){const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/Math.max(.4,brush*.5)));for(let i=1;i<=n;i++)paintAt(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)}
let dipFrom=null,dipKind='';
/* a kingdom's friends and enemies, for its panel */
function dipRows(k){const st=(a,b,c)=>`<div class="stat"><div class="l">${a}</div><div class="v">${b}</div><div class="s">${c}</div></div>`;let h='';const nm=id=>{const q=kingdoms.find(o=>o.id===+id);return q&&q.towns.length?q:null};
 if(k.ally&&k.ally.until>year){const B=nm(k.ally.id),C=nm(k.ally.vs);if(B)h+=st('Alliance','With '+B.name,(C?'against '+C.name+' \u00b7 ':'')+Math.ceil(k.ally.until-year)+' years left')}
 const pc=[];if(k.pact)for(const id in k.pact){const q=nm(id);if(q&&k.pact[id]>year)pc.push(q.name+' ('+Math.ceil(k.pact[id]-year)+' y)')}if(pc.length)h+=st('Trade agreements',pc.length,pc.join(', ')+' \u00b7 no war between them');
 const fr=[];if(k.rel)for(const id in k.rel){const q=nm(id),v=k.rel[id];if(q&&Math.abs(v)>=10)fr.push([v,q.name+': '+relWord(v)+((k.gifts&&k.gifts[id])?' ('+k.gifts[id]+' gift'+(k.gifts[id]>1?'s':'')+' received)':'')])}fr.sort((a,b)=>b[0]-a[0]);
 if(fr.length)h+=st('Feelings toward others',fr.length,fr.slice(0,6).map(f=>f[1]).join(' \u00b7 '));return h}
function place(wx,wy){if(typeof MP!=='undefined'&&MP.on()){if(MP.guest()){MP.act('down',wx,wy);return}const why=MP.check(MP.who(),tool,wx,wy);if(why){status(why);return}}
 if(wx<0||wy<0||wx>=W||wy>=H)return;const k=tool.kind,land=isLand(wx,wy),near=nearestTown(wx,wy);
 if(k==='gift'||k==='pact'){if(!near||Math.hypot(near.x-wx,near.y-wy)>Math.max(8,near.rad)){status('Click on or beside a settlement.');return}const K=near.k;
  if(!dipFrom||!kingdoms.includes(dipFrom)||dipKind!==k){dipFrom=K;dipKind=k;status(k==='gift'?K.name+' will give the gift. Now click a settlement of the kingdom that should receive it.':K.name+' makes the offer. Now click a settlement of the kingdom it is offered to.');return}
  const A=dipFrom;dipFrom=null;if(A===K){status('Choose a different kingdom: '+K.name+' cannot deal with itself.');return}
  if(k==='gift'){const v=giveGift(A,K);status(A.name+' gives '+K.name+' a gift worth '+fmt(v)+' '+ERAS[A.era].cur+'. '+K.name+' now feels '+relWord(rel(K,A))+' toward '+A.name+'. Gifts are remembered.');UI.sound('found')}
  else{const r=offerTrade(A,K);status(r==='ok'?A.name+' and '+K.name+' sign a trade agreement. For forty years neither will attack the other.':r==='already'?A.name+' and '+K.name+' are already bound by an agreement or an alliance.':r==='mad'?'A kingdom in the grip of madness signs nothing.':K.name+' refuses the trade agreement. A gift or two might change its mind.');if(r==='ok')UI.sound('found')}return}
 if(k==='mad'||k==='calm'){if(!near||Math.hypot(near.x-wx,near.y-wy)>Math.max(8,near.rad)){status('Click on or beside a settlement.');return}const K=near.k;if(k==='mad'){const nw=madden(K,30);status(nw?K.name+' goes mad. For 30 years it will attack every kingdom it can reach.':K.name+' was already mad; the madness is renewed for another 30 years.');UI.sound('crown')}else status(calm(K)?K.name+' is calm again.':K.name+' is not mad.');return}
 if(k==='cure'){let b=null,bd=1e9;for(const t of towns)if(t.plague){const d=Math.hypot(t.x-wx,t.y-wy);if(d<Math.max(8,t.rad)&&d<bd){bd=d;b=t}}if(b){const n=PLAGUES.find(q=>q.id===b.plague.id).n;endPlague(b);status(n+' is ended in '+b.name+'. Its people are now resistant to it for 40 years.');UI.toast(n+' is lifted from '+b.name)}else status(towns.some(t=>t.plague)?'Click on or beside a settlement that is sick.':'No settlement is sick right now.');return}
 if(k==='plague'){const D=PLAGUES[tool.v];if(!near||Math.hypot(near.x-wx,near.y-wy)>Math.max(6,near.rad)){status('Click on or beside a settlement to release '+D.n.toLowerCase()+' there.');return}
  const m=plagueToll(near,D),r=infect(near,D.id);status(r==='ok'?D.n+' is loose in '+near.name+'. It is expected to kill about '+Math.round(m*100)+'% of its '+fmt(tpop(near))+' people over '+D.dur+' years, and may spread to neighbours.':r==='busy'?near.name+' is already in the grip of '+PLAGUES.find(q=>q.id===near.plague.id).n.toLowerCase()+'.':r==='dry'?'Malaria needs marsh, a lake or a river near the settlement for its mosquitoes to breed.':ERAS[near.k.era].n+' '+near.name+' is protected against '+D.n.toLowerCase()+': it has no effect.');return}
 if(k==='beast'){const b=BEASTS[tool.v];if(!land&&b!=='croc'&&b!=='eagle'){status('Only crocodiles and eagles can be placed over water.');return}agents.push({kind:'beast',b,x:wx,y:wy,hx:wx,hy:wy,t:0,ph:Math.random()*9,dir:1});return}
 if(JOIN[k]){const a=joinArmy(k,wx,wy,typeof MP!=='undefined'&&MP.on()?MP.who():'');status(a?JOIN[k].one+' join'+(JOIN[k].n===1?'s':'')+' the army of '+a.k.name+'.':'There is no army for them to join yet. Place a general beside a settlement first.');return}
 if(JOBS[k]){if(!near||Math.hypot(near.x-wx,near.y-wy)>Math.max(8,near.rad+3)){status('Click in or beside a settlement: a '+JOBS[k].n.toLowerCase()+' needs a town to serve.');return}
  near.jobs=near.jobs||{};near.jobs[k]=(near.jobs[k]||0)+1;const an=Math.random()*6.283;agents.push({kind:'job',j:k,town:near,x:near.x+Math.cos(an)*1.5,y:near.y+Math.sin(an)*1.2,t:0,ph:Math.random()*9,dir:1});status('A '+JOBS[k].n.toLowerCase()+' settles in '+near.name+' (now '+near.jobs[k]+'). '+JOBS[k].tip);return}
 if(k==='mer'){if(land){status('Mer-warriors live only in water. Place them in the sea, a lake or a river.');return}if(!near){status('There is no civilization for mer-warriors to defend yet.');return}
  const mt=typeof MP!=='undefined'&&MP.on()?nearestTown(wx,wy,q=>q.k.owner===MP.who())||near:near;
  /* one mer-warrior for each click; a click beside a group that already guards the same realm adds one to that group */
  const pod=agents.find(q=>q.kind==='mer'&&!q.dead&&q.k===mt.k&&(q.x-wx)**2+(q.y-wy)**2<9);
  if(pod){pod.n+=1;status('Another mer-warrior joins the '+Math.round(pod.n)+' guarding the coast of '+mt.k.name+'.')}
  else{agents.push({kind:'mer',k:mt.k,town:mt,x:wx,y:wy,hx:wx,hy:wy,n:1,t:0,ph:Math.random()*9,dir:1});status('A mer-warrior takes up the water near '+mt.name+'. Click again to add more: each is worth about one and a half soldiers.')}return}
 if(!land){status('People need land to stand on. Draw some first.');return}
 const ph=Math.random()*9;
 if(k==='founder'){/* every founder begins a people of his own, at once, on the nearest free ground */
  const netK=typeof MP!=='undefined'&&MP.on()?MP.founderK(wx,wy):null;
  if(!netK&&liveKingdoms()>=MAXK){status('There are already '+MAXK+' kingdoms, and that is the most this world can hold. One has to fall before a new one can begin.');return}
  const s=siteOK(Math.floor(wx),Math.floor(wy))?[Math.floor(wx),Math.floor(wy)]:findSite(wx,wy,18);
  if(!s){status(near&&Math.hypot(near.x-wx,near.y-wy)<14?'Too close to '+near.name+'. A founder needs open ground of his own, about a dozen tiles from any other settlement.':'No good ground here for a settlement. Try open grassland away from water and mountains.');return}
  const t=foundTown(s[0],s[1],netK,{farmer:8,baker:1,smith:1,common:2});status(netK?t.name+' is founded: a new settlement of '+t.k.name+'.':t.name+' is founded: the first settlement of '+t.k.name+', a new people separate from every other.');if(typeof MP!=='undefined'&&!netK)MP.founded(t.k)}
 else if(k==='general'){const a=newArmy(wx,wy,near?near.k:null,near,true);armies.push(a);status(near?'The general joins '+near.name+' and begins to raise an army.':'The general waits for a settlement to serve.')}
 else if(k==='miner'){agents.push({kind:'miner',town:near,x:wx,y:wy,state:'seek',t:0,ph,dir:1});if(near)status('The dwarf joins '+near.name+(near.ores.length?'.':'. There is no ore near it yet.'))}
 else if(k==='rebel'){if(!near){status('There is no settlement for him to raise.');return}const r=startRebellion(near,wx,wy);status(r.fail==='full'?'There are already '+MAXK+' kingdoms. A rebellion here would make an eleventh, so it cannot start.':r.fail==='small'?near.name+' is too small to rebel.':r.fail==='busy'?near.name+' is already in revolt.':r.fail==='fizzle'?'The rising in '+near.name+' fizzles: only '+r.n+' followed '+r.lead+', and he is seized.':r.lead+' raises '+r.str+' in '+near.name+': '+r.n+' rebels'+(r.guard?' against '+Math.round(r.guard)+' soldiers and loyalists.':' and no one to stop them.')+' If they win you will choose how the new society is governed.');if(!r.fail)UI.sound('crown');return}
 else if(k==='sorc'){if(!land){status('Place the sorcerer on land.');return}if(lonely(wx,wy)){const s=rogueSorcerer(wx,wy);selSorc=s;status('The sorcerer '+s.k.sname+' answers to no settlement. Place wild beasts near him and press Enchant beasts: he will lead them against the nearest settlement, crossing the sea if he must, and rule whatever he takes.');return}if(near.sorc){status(near.name+' already has its sorcerer.');return}const s={kind:'sorc',town:near,x:wx,y:wy,t:0,ph,dir:1};agents.push(s);near.sorc=true;selSorc=s;status('The sorcerer of '+near.name+' is selected. Place wild beasts near him, then press Enchant beasts.')}
 else{agents.push({kind:'civ',pr:k,town:near,x:wx+(Math.random()-.5)*.8,y:wy+(Math.random()-.5)*.8,t:0,ph,dir:1})}}
function cropClick(wx,wy){const t=nearestTown(wx,wy);if(!t||Math.hypot(t.x-wx,t.y-wy)>14){status('Click a field beside a settlement to choose what grows there.');return}const c=CROPS[tool.v],e=t.k.era;
 if(c.era>e){status(c.n+' is not known until the '+ERAS[c.era].n+'. '+t.name+' cannot grow it yet.');return}
 const nf=Math.max(1,t.nf||1);let bi=0,bd=1e9;for(let i=0;i<Math.min(nf,t.fields.length);i++){const f=t.fields[i],d=Math.hypot(t.x+f.dx-wx,t.y+f.dy-wy);if(d<bd){bd=d;bi=i}}
 if(!t.fc){t.fc=true;const cs=t.crops.slice();t.fields.forEach((f,i)=>{if(!f.crop)f.crop=cs[i%cs.length]})}
 const f=t.fields[bi],was=f.crop;if(was===c.id){status('That field of '+t.name+' already grows '+c.n.toLowerCase()+'.');return}
 f.crop=c.id;f.cy=Math.floor(year);t.nfc=-1;syncCrops(t);t.cropY=t.cropY||{};if(t.cropY[c.id]===undefined)t.cropY[c.id]=Math.floor(year);
 const wn=(CROPS.find(q=>q.id===was)||{n:'its old crop'}).n.toLowerCase();
 note(t.k,t.name+' sows '+c.n.toLowerCase()+' in a field that grew '+wn,false);UI.toast('Year '+Math.floor(year)+': '+c.n+' sown in a field of '+t.name);
 status(t.name+' now grows '+t.crops.map(id=>CROPS.find(q=>q.id===id).n.toLowerCase()).join(', ')+' across '+nf+' field'+(nf>1?'s':'')+'. Each field keeps its own crop; more kinds make the harvest more reliable.')}
function hoverInfo(wx,wy){const x=Math.floor(wx),y=Math.floor(wy);if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;let s=type[i]===SEA?'The Great Sea':TERR[type[i]].n;if(dep[i]&&!isWaterT(type[i]))s+=' · '+DEP[dep[i]]+' deposit';
 const t=nearestTown(wx,wy);if(t&&Math.hypot(t.x-wx,t.y-wy)<t.rad)s+=' · lands of '+t.name+' ('+kTitle(t.k)+')';status(s)}
function actDown(sx,sy,rwx,rwy){const wx=rwx!==undefined?rwx:cam.x+sx/cam.s,wy=rwy!==undefined?rwy:cam.y+sy/cam.s;if(rwx===undefined){$('intro').hidden=true;ac()}
 const k=tool.kind;
 /* two players: a guest's click goes to the host; everyone may act only for their own side */
 if(typeof MP!=='undefined'&&MP.on()){if(MP.guest()&&k!=='inspect'){if(k==='land'){ptr.lw=[wx,wy];paintAt(wx,wy)}else MP.act('down',wx,wy);return}if(MP.host()){const why=MP.check(MP.who(),tool,wx,wy);if(why){status(why);return}}}
 if(k==='land'){paintAt(wx,wy);ptr.lw=[wx,wy]}
 else if(k==='ore'){const x=Math.floor(wx),y=Math.floor(wy);if(x>=0&&y>=0&&x<W&&y<H){const t=type[y*W+x];if(t===HILLS||t===MOUNT){dep[y*W+x]=tool.v;status(DEP[tool.v]+' deposit placed.')}else status('Ore lies in hills and mountains. Draw some, then place the deposit on them.')}}
 else if(k==='inspect'){let s=null,bd=2.2;for(const a of agents)if(a.kind==='sorc'){const d=(a.x-wx)**2+(a.y-wy)**2;if(d<bd){bd=d;s=a}}
  if(s){selSorc=s;status(s.town?'The sorcerer of '+s.town.name+' is selected.':'The rogue sorcerer '+s.k.sname+' is selected.')}else{const t=nearestTown(wx,wy);if(t&&Math.hypot(t.x-wx,t.y-wy)<4.5){sel={type:'t',id:t.id};openPanel('k')}}}
 else if(k==='crop')cropClick(wx,wy);
 else place(wx,wy)}
function actMove(sx,sy){const wx=cam.x+sx/cam.s,wy=cam.y+sy/cam.s,k=tool.kind;
 if(k==='land'&&ptr.lw){paintLine(ptr.lw,[wx,wy]);ptr.lw=[wx,wy]}
 else if(PROF[k]||k==='beast'){const n=performance.now();if(n-ptr.dropT>90){ptr.dropT=n;place(wx,wy)}}}
lc.addEventListener('pointerdown',e=>{lc.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);ptr.x=e.clientX;ptr.y=e.clientY;ptr.lx=e.clientX;ptr.ly=e.clientY;
 if(pts.size===2){ptr.down=false;ptr.pan=false;ptr.lw=null;const a=[...pts.values()];pinch={d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),cx:(a[0][0]+a[1][0])/2,cy:(a[0][1]+a[1][1])/2};return}
 if(e.button===1||e.button===2||tool.kind==='hand'||spaceDown){ptr.pan=true;return}
 ptr.down=true;actDown(e.clientX,e.clientY)});
lc.addEventListener('pointermove',e=>{ptr.in=true;ptr.x=e.clientX;ptr.y=e.clientY;if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(pinch&&pts.size===2){const a=[...pts.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]),cx=(a[0][0]+a[1][0])/2,cy=(a[0][1]+a[1][1])/2;cam.x-=(cx-pinch.cx)/cam.s;cam.y-=(cy-pinch.cy)/cam.s;zoomAt(cx,cy,d/pinch.d);pinch={d,cx,cy};return}
 if(ptr.pan){cam.x-=(e.clientX-ptr.lx)/cam.s;cam.y-=(e.clientY-ptr.ly)/cam.s;clampCam();ptr.lx=e.clientX;ptr.ly=e.clientY;return}
 if(ptr.down)actMove(e.clientX,e.clientY);else if(tool.kind==='inspect'||tool.kind==='hand')hoverInfo(cam.x+e.clientX/cam.s,cam.y+e.clientY/cam.s)});
const up=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;ptr.down=false;ptr.pan=false;ptr.lw=null};
lc.addEventListener('pointerup',up);lc.addEventListener('pointercancel',up);lc.addEventListener('pointerleave',()=>ptr.in=false);
lc.addEventListener('contextmenu',e=>e.preventDefault());
lc.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*.0015))},{passive:false});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='Space'){spaceDown=true;e.preventDefault()}if(e.key==='Escape')closePanel();
 const st=40/cam.s;if(e.key==='ArrowLeft'||e.key==='a')cam.x-=st;if(e.key==='ArrowRight'||e.key==='d')cam.x+=st;if(e.key==='ArrowUp'||e.key==='w')cam.y-=st;if(e.key==='ArrowDown'||e.key==='s')cam.y+=st;clampCam()});
addEventListener('keyup',e=>{if(e.code==='Space')spaceDown=false});
addEventListener('resize',resize);
$('zoom').addEventListener('click',e=>{const b=e.target.closest('button');if(b)zoomAt(vw/2,vh/2,+b.dataset.z)});
function setSpeed(v){if(typeof MP!=='undefined'&&MP.guest()){status('Only the host sets the speed in a two-player game.');return}speed=v;try{localStorage.setItem('great-sea-speed',String(v))}catch(e){}document.querySelectorAll('.sp').forEach(x=>x.classList.toggle('on',+x.dataset.s===v))}
$('top').addEventListener('click',e=>{const b=e.target.closest('.sp');if(b){setSpeed(+b.dataset.s);ac()}});
$('cast').addEventListener('click',()=>{ac();if(!selSorc||selSorc.dead||!agents.includes(selSorc)){selSorc=null;status('Choose Inspect and click a sorcerer first.');return}if(enchant(selSorc))selSorc.fx=time});
$('ibegin').onclick=()=>{$('intro').hidden=true;ac()};
$('idemo').onclick=()=>{$('intro').hidden=true;ac();sampleWorld()};

function resetWorld(){annals.length=0;star={type:'G',n:1,T:5772,R:1,x:-640,y:-330};fires.length=0;booms.length=0;type.fill(0);dep.fill(0);elev.fill(0);elevS.fill(0);townMask.fill(0);towns.length=kingdoms.length=agents.length=armies.length=battles.length=major.length=minor.length=0;usedNames.clear();continents=[];contDone=false;planets.length=0;missions.length=0;launches.length=0;curP=null;fieldCache.clear();year=0;digestY=50;selSorc=null;terrV++;tctx.clearRect(0,0,tcv.width,tcv.height);chunks.clear();stripQ.length=0;markDirty(0,0,W-1,H-1)}
function sampleWorld(){const lands=[[130,120,62,44,1],[275,140,58,46,9]];
 for(const[cx,cy,rx,ry,sd]of lands)for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x-cx)/rx,dy=(y-cy)/ry,d=Math.sqrt(dx*dx+dy*dy)+(vnoise(x*.05+sd,y*.05)-.5)*.7+(vnoise(x*.15,y*.15+sd)-.5)*.25;if(d>1)continue;
  const m=vnoise(x*.045+40+sd,y*.045),f=vnoise(x*.07+90,y*.07+7+sd);let t=GRASS;if(m>.74)t=MOUNT;else if(m>.63)t=HILLS;else if(f>.6)t=FOREST;else if(d>.92)t=SAND;else if(vnoise(x*.06+200,y*.06+sd)>.76)t=MARSH;setTile(x,y,t)}
 /* a river with a stretch of rapids, and a lake */
 for(let i=0;i<70;i++){const x=Math.round(118+Math.sin(i*.14)*7+i*.25),y=78+i;if(isLand(x,y)){setTile(x,y,i>30&&i<36?RAPIDS:FRESH);setTile(x+1,y,i>30&&i<36?RAPIDS:FRESH)}}
 for(let dy=-4;dy<=4;dy++)for(let dx=-6;dx<=6;dx++)if(dx*dx/36+dy*dy/16<1&&isLand(290+dx,150+dy))setTile(290+dx,150+dy,FRESH);
 const start=(cx,cy,first)=>{const s=findSite(cx,cy,26);if(!s)return;[[3,-2,1],[-3,2,2],[4,3,3],[-4,-3,4]].forEach(q=>{setTile(s[0]+q[0],s[1]+q[1],HILLS,q[2]);setTile(s[0]+q[0]+1,s[1]+q[1],HILLS,0)});setTile(s[0]-2,s[1]+4,FOREST);setTile(s[0]-3,s[1]+4,FOREST);
  agents.push({kind:'founder',x:s[0]+3.5,y:s[1]+2.5,site:s,t:0,ph:1,dir:1,k:null});for(let i=0;i<8;i++)agents.push({kind:'civ',pr:i<5?'farmer':i<7?'common':'smith',town:null,x:s[0]+4+Math.random()*2,y:s[1]+3+Math.random()*2,t:1.2,ph:Math.random()*9,dir:1});
  if(first){cam.s=Math.max(13,minZ());cam.x=s[0]-vw/cam.s/2;cam.y=s[1]-vh/cam.s/2;clampCam()}};
 start(138,118,true);start(262,138,false)}

/* ---------- screens: kingdoms and chronicle ---------- */
let sel=null,panelT=0,ptab='k',ctab='story';
function openPanel(tab){ptab=tab||ptab;$('panel').hidden=false;renderPanel()}
function closePanel(){$('panel').hidden=true}
$('kbtn').onclick=()=>openPanel('k');$('cbtn').onclick=()=>openPanel('c');$('pclose').onclick=closePanel;
function spark(h,col){if(h.length<2)return'';const m=Math.max(...h,1),n=h.length;let p='';h.forEach((v,i)=>p+=(i/(n-1)*300).toFixed(1)+','+(58-v/m*54).toFixed(1)+' ');return`<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" points="${p}"/></svg>`}
function st(l,v,sub){return`<div class="st"><span>${l}</span><b>${v}</b>${sub?`<i>${sub}</i>`:''}</div>`}
function armyText(k,pred){const u={};for(const a of armies)if(a.k===k&&!a.dead&&(!pred||pred(a)))for(const q in a.units)u[q]=(u[q]||0)+a.units[q];const out=[];for(const q in u)if(u[q]>=.5){const n=Math.ceil(u[q]);let w=(UNAME[q]?UNAME[q][k.era]:UNITS[q].n).toLowerCase();if(n===1)w=w==='wolves'?'wolf':w.replace(/men$/,'man').replace(/s$/,'');out.push(fmt(n)+' '+w)}return out.join(', ')}
function kingdomHTML(k){const E=ERAS[k.era],G=GOV[k.gov],q=eraReqs(k),ok=q.filter(r=>r[1]).length,r=k.ruler,lt=leadTitle(k);
 const res=[0,0,0,0,0,0];let wood=0,stone=0;for(const t of k.towns){t.dep.forEach((v,i)=>res[i]+=v);wood+=t.wood;stone+=t.stone}
 let h=`<h2 style="color:${k.color}">${kTitle(k)}</h2><div class="sub">${k.cult.n} names · founded in year ${Math.floor(k.founded)} · capital ${k.capital?k.capital.name:'—'}</div>`;
 h+='<div class="stats">'+st('Population',fmt(k.pop),k.towns.length+(k.towns.length===1?' settlement':' settlements'))+st('Army size',fmt(Math.ceil(k.army)),armyText(k)||'no soldiers under arms')
  +st(G.mon?lt+(r.female?' & consort':' & Queen'):'Head of state',lt+' '+r.full+(G.mon?' & '+(r.female?'Prince ':'Queen ')+k.consort:''),(G.mon?'reigning':'in office')+' since year '+Math.floor(k.reignStart)+' · no. '+k.rulerN)
  +st('Cash reserves',fmt(k.treasury),E.cur+' · '+(k.income>=0?'+':'')+k.income.toFixed(1)+' a year')
  +st('Level of development',eraN(k),k.era>=11?((k.fut||1)===1?'Future II needs '+FUTNEED[0][0]+' years here (now '+Math.floor(year-(k.futY||year))+') and '+fmt(FUTNEED[0][1])+' people':(k.fut===2?'nuclear weapons come in Future III: needs '+FUTNEED[1][0]+' years here (now '+Math.floor(year-k.futY)+') and '+fmt(FUTNEED[1][1])+' people':'holds nuclear weapons')):'era '+(k.era+1)+' of '+ERAS.length+' · '+E.span)
  +st('Peace',k.warT>0?'At war':Math.floor(k.peace)+' years',k.warT>0?'growth is cut to a third':'unbroken')
  +(k.sysN&&GSYS[k.gov]?(()=>{const S=GSYS[k.gov],N=k.sysN,dots=n=>'\u25cf'.repeat(n)+'\u25cb'.repeat(5-n),pct=v=>(v>=1?'+':'\u2212')+Math.abs(Math.round((v-1)*100))+'%';return st('How its system is doing',pct(N.eco)+' output',GOV[k.gov].n+', year '+Math.max(1,Math.round(N.a))+'. '+N.say+' Equality '+dots(S.eq)+' \u00b7 Freedom '+dots(S.fre)+' \u00b7 output per person '+((k.gross||0)/Math.max(1,k.pop)*1000).toFixed(1)+' per thousand')+st('Strength of the system',S.good,'Weakness: '+S.bad)})():'')
  +st('Wealth',fmt(k.wealth||0),E.cur+' · output '+(k.gross||0).toFixed(1)+' a year: work '+(k.work||0).toFixed(1)+', land and mines '+(k.rent||0).toFixed(1)+', trade '+(k.trade||0).toFixed(1))
  +(k.nuke?st('Nuclear weapons','Held',(k.nukeUsed?'used '+k.nukeUsed+' time'+(k.nukeUsed>1?'s':''):'never used')+' \u00b7 in war its leader decides whether to use one'):'')+dipRows(k)
  +(k.mad>year?st('Madness',Math.ceil(k.mad-year)+' years left','attacking every kingdom it can reach, whatever the odds'):'')
  +st('Land pressure',Math.round((k.press||0)*100)+'%',fmt(k.pop)+' people on land that can feed '+fmt(k.cap||0)+((k.press||0)>=.85?' · seeking new land':''))+'</div>';
 h+=`<h4>Form of government: ${G.n}</h4><div class="gov">${G.d}</div>`;
 h+=`<h4>${lt} ${r.full}</h4><div class="rul"><canvas id="rpc" width="200" height="230"></canvas><div><div class="sub">Aged ${r.age+Math.floor(year-k.reignStart)}, ${r.trait}. ${LEAN[r.lean].n}: ${LEAN[r.lean].d}.</div><div class="bars">${BAR('Warfare',r.war)}${BAR('Stewardship',r.stew)}${BAR('Diplomacy',r.dip)}${BAR('Learning',r.learn)}</div></div></div>`;
 if(k.era<ERAS.length-1){h+=`<h4>Milestones to reach the ${ERAS[k.era+1].n}</h4><div class="bar"><div style="width:${ok/q.length*100}%"></div></div>`;
  for(const x of q)h+=`<div class="req ${x[1]?'ok':'no'}"><span>${x[1]?'✓':'○'}</span>${x[0]}</div>`}else h+='<h4>Development</h4><div>This realm has reached the furthest age.</div>';
 h+='<h4>Resources</h4>';h+=`<span class="chip ${wood?'':'off'}">Timber</span><span class="chip ${stone?'':'off'}">Stone</span><span class="chip ${k.boats?'':'off'}">Boats</span>`;for(let d=1;d<=5;d++)h+=`<span class="chip ${res[d]||k.metal[d]?'':'off'}">${DEP[d]}${k.metal[d]?': '+fmt(k.metal[d])+' loads mined':''}</span>`;h+=`<span class="chip">${k.minerN} dwarf miners</span>`;
 h+='<h4>Population over time</h4>'+spark(k.hist,k.color);
 h+='<h4>Settlements</h4>';for(const t of k.towns)h+=`<div><span class="lnk" data-t="${t.id}">${t.name}</span> — ${TIERN[tierOf(t)].toLowerCase()} of ${fmt(tpop(t))}${t===k.capital?' · capital':''}</div>`;
 h+='<h4>Great events of this realm</h4><div class="log">'+k.log.slice(-12).reverse().map(l=>`<div><b>${l.y}</b> ${l.m}</div>`).join('')+'</div>';return h}
function townHTML(t){const k=t.k,E=ERAS[k.era],p=tpop(t);const gar=armyText(k,a=>a.home===t);
 let why=[];if(p<2)why.push('needs at least two people to grow');if(k.warT>0)why.push('war is holding growth back');if(!t.wood)why.push('no woodland nearby for building');if(k.era>=2&&!t.stone)why.push('no stone nearby');if(p>t.K)why.push('more mouths than the harvest can feed');
 let h=`<h2 style="color:${k.color}">${t.name}</h2><div class="sub">${TIERN[tierOf(t)]}${t===k.capital?' and capital':''} of the <span class="lnk" data-k="${k.id}">${kTitle(k)}</span> · founded in year ${Math.floor(t.founded)} · <span class="lnk" data-go="${t.id}">show on map</span></div>`;
 h+='<div class="stats">'+st('Population',fmt(p),(t.growth>=0?'+':'')+(t.growth*100).toFixed(2)+'% a year')
  +st('Nourishment points',fmt(t.np),'last harvest · feeds '+fmt(t.K)+' (the first 20 live by foraging)')
  +(t.names&&t.names.length?st('Formerly',t.names[t.names.length-1].n,t.names.slice().reverse().map(q=>q.n+' under '+q.kn+' until year '+q.y).join(' · ')):'')
  +(t.plague?(()=>{const D=PLAGUES.find(q=>q.id===t.plague.id);const P=t.plague;return st('Plague',D.n+' · '+plaguePhase(P),fmt((P.I||0)*P.p0)+' sick now · '+fmt(P.dead)+' dead · '+fmt(Math.max(0,(P.R||0)*P.p0-P.dead))+' recovered and immune · '+fmt((P.S||0)*P.p0)+' not yet infected · year '+Math.max(1,Math.ceil(year-P.t0)))})():'')
  +(contName(t.x,t.y)?st('Continent',(contAt(t.x,t.y)||{}).name,(contAt(t.x,t.y).isle?'an island of ':'a landmass of ')+fmt(contAt(t.x,t.y).area)+' tiles'):'')
  +st('Most this land can feed',fmt(t.Kmax||t.K),'K = 20 + '+fmt((t.arable||0)*HA_TILE)+' ha of farmland ÷ '+happ(k)+' ha a person ('+eraN(k)+') × '+(t.cf||1).toFixed(2)+' crops'+(t.fresh>0?' × 1.12 fresh water':'')+' · growth r(1 − P/K), famine loss 6% a year for each 100% over K')
  +st('Yearly output',(t.out||0).toFixed(1),'of which '+(t.rent||0).toFixed(1)+' from its farmland, timber, stone and ore')
  +((t.worn||0)>=.05?st('Worn-out land',Math.round(t.worn*100)+'%',t.worn>=.2?'in decay: the land feeds '+Math.round(t.worn*100)+'% fewer, '+t.buildings.filter(b=>b.ruin).length+' buildings in disrepair; it recovers only if the population falls well below the land limit':'paved, overworked ground is starting to fail'):'')
  +st('Land pressure',Math.round((t.press||0)*100)+'%',(t.press||0)>=.85?'full: its people seek new land, by settling, sailing or war':'room to grow on its own land')
  +st('Harvest is limited by',t.limit==='farmers'?'Farmers':t.limit==='land'?'Farmland':'—',t.limit==='farmers'?'more farmers would grow more':'more grassland in reach would grow more')
  +st('Garrison',gar||'None','an undefended settlement falls at once')
  +st('Level of development',eraN(k),'era '+(k.era+1)+' of '+ERAS.length)
  +st('Boats',t.boats+(t.boat?' and one on the slip ('+Math.floor(t.boat.prog*100)+'%)':''),t.shore?(t.forestT>=0?'has shore and timber':'has shore but no forest in reach'):'no shore within its lands')+'</div>';
 h+='<h4>Who lives here</h4>';const PL={farmer:'farmers',baker:'bakers',smith:'blacksmiths',noble:'noblemen',common:'commoners'};for(const pr in PROF)h+=`<span class="chip">${fmt(t.prof[pr])} ${PL[pr]} → ${UNAME[PROF[pr].unit][k.era].toLowerCase()}</span>`;for(const j in JOBS)if(t.jobs&&t.jobs[j])h+=`<span class="chip">${t.jobs[j]} ${t.jobs[j]===1?JOBS[j].n.toLowerCase():JOBS[j].pl}</span>`;h+=`<span class="chip">${t.minerN} dwarf miners</span><span class="chip ${t.sorc?'':'off'}">Woodland sorcerer</span>`;
 h+='<h4>Crops in the fields</h4>';for(const id of t.crops){const c=CROPS.find(c=>c.id===id);const cy=t.cropY&&t.cropY[id]!==undefined?t.cropY[id]:Math.floor(t.founded||0);h+=`<span class="chip" title="${c.note}">${c.n} <i style="opacity:.7;font-style:normal">· since year ${cy}</i>${c.era>k.era?' (not yet known)':''}</span>`}h+=`<div class="sub">One farmer feeds about ${FEED[k.era]} people in the ${E.n}. Choose a crop on the left and click near the settlement to add or remove it.</div>`;
 h+=`<h4>Population growth</h4><div class="sub">Each year the settlement grows by r × N × (1 − N ÷ K), where N is its people and K is what the last harvest can feed. ${why.length?'Right now: '+why.join('; ')+'.':'Conditions are good.'}</div>`+spark(t.hist,k.color);
 h+='<h4>Buildings</h4>';if(!t.buildings.length)h+='<div class="sub">Only dwellings so far.</div>';for(const b of t.buildings)h+=`<span class="chip">${b.name}${b.done?'':' — '+Math.floor(b.prog*100)+'% built'}</span>`;
 h+='<h4>Metal carried home by miners</h4>';for(let d=1;d<=5;d++)h+=`<span class="chip ${t.metal[d]?'':'off'}">${DEP[d]}: ${t.metal[d]} loads${t.dep[d]?' · deposit in its lands':''}</span>`;return h}
function chronHTML(){const a=ctab==='major'?major:minor;let h=`<div class="tabs"><button class="${ctab==='story'?'on':''}" data-ct="story">The story</button><button class="${ctab==='paper'?'on':''}" data-ct="paper">Newspaper</button><button class="${ctab==='major'?'on':''}" data-ct="major">Great events, listed</button><button class="${ctab==='minor'?'on':''}" data-ct="minor">Everyday events</button><button class="${ctab==='export'?'on':''}" data-ct="export">Record for a PDF</button></div>`;
 if(ctab==='story')return h+storyHTML();if(ctab==='export')return h+exportHTML();if(ctab==='paper')return h+paperHTML();
 h+=ctab==='major'?'<div class="sub">The large turns of history: ages, governments, wars, conquests and each half-century in summary.</div>':'<div class="sub">The small things: buildings finished, miners sent out, boats begun, new reigns, skirmishes.</div>';
 if(!a.length)h+='<div class="sub">Nothing has happened yet.</div>';
 h+='<div class="chron">'+a.slice(-160).reverse().map(e=>`<div><b>${e.y}</b><i class="dot" style="background:${e.c}"></i><span>${e.m}</span></div>`).join('')+'</div>';return h}
function renderPanel(){const L=$('plist'),D=$('pdetail'),ls=L.scrollTop,ds=D.scrollTop;
 $('ptitle').textContent=ptab==='k'?'Kingdoms & Settlements':'Chronicle of the World';L.style.display=ptab==='k'?'':'none';
 if(ptab==='c'){D.innerHTML=chronHTML();D.scrollTop=ds;return}
 if(sel&&sel.type==='k'&&!kingdoms.some(k=>k.id===sel.id))sel=null;if(sel&&sel.type==='t'&&!towns.some(t=>t.id===sel.id))sel=null;
 if(!sel&&kingdoms.length)sel={type:'k',id:kingdoms[0].id};
 let h='';if(!kingdoms.length)h='<div class="sub" style="padding:10px">No kingdoms yet. Draw some land and place a Founder.</div>';
 for(const k of kingdoms){h+=`<div class="kr ${sel&&sel.type==='k'&&sel.id===k.id?'on':''}" data-k="${k.id}"><i class="dot" style="background:${k.color}"></i><div><b>${k.name}</b><em>${k.rogue&&!k.towns.length?"Rogue sorcerer":GOV[k.gov].n}</em></div><small>${eraN(k)}<br>${fmt(k.pop)}</small></div>`;
  for(const t of k.towns)h+=`<div class="tr ${sel&&sel.type==='t'&&sel.id===t.id?'on':''}" data-t="${t.id}">${t===k.capital?'★ ':''}${t.name}<small>${fmt(tpop(t))}</small></div>`}
 L.innerHTML=h;
 if(!sel)D.innerHTML='<div class="sub">Every kingdom and settlement you establish will be listed here with its people, army, rulers, treasury, government and level of development.</div>';
 else if(sel.type==='k'){const kk=kingdoms.find(k=>k.id===sel.id);D.innerHTML=kingdomHTML(kk);const cv=$('rpc');if(cv)portrait(cv,kk.ruler,kk)}else D.innerHTML=townHTML(towns.find(t=>t.id===sel.id));
 L.scrollTop=ls;D.scrollTop=ds}
$('panel').addEventListener('click',e=>{const c=e.target.closest('[data-ct]');if(c){ctab=c.dataset.ct;$('pdetail').scrollTop=0;renderPanel();return}
 const g=e.target.closest('[data-go]');if(g){const t=towns.find(t=>t.id===+g.dataset.go);if(t){cam.s=Math.max(cam.s,16);cam.x=t.x-vw/cam.s/2;cam.y=t.y-vh/cam.s/2;clampCam();closePanel()}return}
 const a=e.target.closest('[data-t]');if(a){sel={type:'t',id:+a.dataset.t};$('pdetail').scrollTop=0;renderPanel();return}const b=e.target.closest('[data-k]');if(b){sel={type:'k',id:+b.dataset.k};$('pdetail').scrollTop=0;renderPanel()}});

/* ---------- saving ---------- */
const SAVE_KEY='great-sea-save-v2',OLD_KEY='great-sea-save-v1';
function b64(u){let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
function unb64(s,u){const b=atob(s);for(let i=0;i<b.length&&i<u.length;i++)u[i]=b.charCodeAt(i)}
/* the whole universe: the world you are on, plus every other planet saved in the same form */
function saveState(){homePlanet();const o=saveOne(),act=curP,list=[];
 for(const p of planets){const m={...p,st:null,th:null,tt:0,ring:!!p.ring,seed:p.seed||0,home:!!p.home,state:null};
  if(p!==act&&p.kind==='rocky'&&p.st){switchPlanet(p);const s=saveOne();s.major=[];s.minor=[];s.used=[];m.state=s;switchPlanet(act)}list.push(m)}
 o.pl={cur:act.id,pidc,misc,missions:missions.slice(),list};o.star={...star};o.annals=annals;return o}
function loadState(o){if(!o||!o.type)return false;star={type:'G',n:1,T:5772,R:1,x:-640,y:-330,...(o.star||{})};fires.length=0;booms.length=0;annals.length=0;if(o.annals)for(const q of o.annals)annals.push(q);planets.length=0;missions.length=0;launches.length=0;curP=null;const made=[];
 if(o.pl&&o.v===2){for(const m of o.pl.list||[]){const p={...m,state:undefined,st:null,th:null};made.push(p);
   if(m.id!==o.pl.cur&&m.kind==='rocky'&&m.state){try{if(loadOne(m.state))stashWorld(p)}catch(e){console.warn(e)}}}}
 const ok=loadOne(o);if(!ok){planets.length=0;return false}
 if(made.length){for(const p of made)planets.push(p);curP=planets.find(p=>p.id===o.pl.cur)||planets[0];pidc=o.pl.pidc||planets.length+1;misc=o.pl.misc||1;for(const m of o.pl.missions||[])missions.push(m);for(const p of planets)usedNames.add(p.name)}else homePlanet();
 return true}
function saveOne(){const kid=k=>k?k.id:0,tid=t=>t?t.id:0;
 return{v:2,year,idc,autoWar,genAttack,digestY,type:b64(type),dep:b64(dep),used:[...usedNames],conts:continents.filter(c=>c.name).map(c=>({name:c.name,ax:c.ax,ay:c.ay,area:c.area,since:c.since})),cam:{x:cam.x,y:cam.y,s:cam.s},major:major.slice(-1500),minor:minor.slice(-150),
  kingdoms:kingdoms.map(k=>({...k,cult:CULT.indexOf(k.cult),towns:k.towns.map(tid),capital:tid(k.capital),choosing:false,log:k.log.slice(-30)})),
  towns:towns.map(t=>({...t,k:t.k.id,amb:[],pv:null,drawList:null,drawN:-1,ores:[]})),
  armies:armies.filter(a=>!a.dead).map(a=>({...a,k:kid(a.k),home:tid(a.home),target:tid(a.target),battle:null,hunt:null,prev:a.prev?{state:a.prev.state,target:tid(a.prev.target)}:null,f:null,wp:null,pending:0,pend:null,state:a.state==='battle'?'garrison':a.state})), /* hunt and prev point at live armies and towns: left in, they made the save (and the two-player copy) fail whenever an army was hunting another */
  agents:agents.filter(a=>!a.dead&&a.kind!=='recruit'&&a.kind!=='settler').map(a=>({...a,k:kid(a.k),town:tid(a.town),f:null,wp:null,path:null,army:null,ore:null,state:a.kind==='miner'||a.kind==='wood'?'seek':a.state,carry:0,log:0,swing:0,fx:0}))}}
function afterLoad(){for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;elev[i]=type[i]&&type[i]<FRESH?elevFor(x,y,type[i]):0}smoothElev(0,0,W-1,H-1);
 townMask.fill(0);for(const q of towns){const cx=Math.floor(q.x),cy=Math.floor(q.y);for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const xx=cx+dx,yy=cy+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H&&dx*dx+dy*dy<=7)townMask[yy*W+xx]=1}scanTown(q)}
 fieldCache.clear();terrV++;routeV++;tctx.clearRect(0,0,tcv.width,tcv.height);chunks.clear();stripQ.length=0;markDirty(0,0,W-1,H-1);$('ga').checked=genAttack;$('aw').checked=autoWar}
function loadOne(o){if(!o||!o.type)return false;if(o.v===1)return loadV1(o);if(o.v!==2)return false;
 try{unb64(o.type,type);unb64(o.dep,dep);year=o.year;idc=o.idc;autoWar=o.autoWar!==false;genAttack=o.genAttack!==false;digestY=o.digestY||Math.ceil((year+1)/50)*50;usedNames.clear();for(const n of o.used||[])usedNames.add(n);continents=(o.conts||[]).slice();contDone=false;
 towns.length=kingdoms.length=agents.length=armies.length=battles.length=0;major.length=minor.length=0;for(const e of o.major||[])major.push(e);for(const e of o.minor||[])minor.push(e);
 const km=new Map,tm=new Map;
 for(const k of o.kingdoms){const q={...k,cult:CULT[k.cult]||CULT[0],towns:[],capital:null,choosing:false};kingdoms.push(q);km.set(k.id,q)}
 for(const t of o.towns){const k=km.get(t.k);if(!k)continue;const q={...t,k,amb:[],pv:null,drawList:null,drawN:-1,ores:[]};towns.push(q);tm.set(t.id,q);k.towns.push(q)}
 o.kingdoms.forEach(k=>{const q=km.get(k.id);q.capital=tm.get(k.capital)||q.towns[0]||null});
 for(let i=kingdoms.length-1;i>=0;i--)if(!kingdoms[i].towns.length)kingdoms.splice(i,1);
 for(const a of o.armies||[]){const k=km.get(a.k)||null,home=tm.get(a.home)||null;if(a.k&&!k)continue;armies.push({...a,k,home,target:tm.get(a.target)||null,hunt:null,prev:a.prev?{state:a.prev.state,target:tm.get(a.prev.target)||null}:null,state:!k?'idle':a.state==='march'&&!tm.get(a.target)?'retreat':a.state})}
 for(const a of armies){if(a.units)for(const u in a.units)if(!UNITS[u])delete a.units[u]} /* unit types no longer in the game (dragons) are dropped from old saves */
 for(const a of o.agents||[]){if(a.kind==='dragon')continue;const q={...a,k:km.get(a.k)||null,town:tm.get(a.town)||null};if((q.kind==='sorc'||q.kind==='wood')&&!q.town&&!(q.kind==='sorc'&&q.k&&q.k.rogue))continue;agents.push(q)}
 if(o.cam){cam.x=o.cam.x;cam.y=o.cam.y;cam.s=o.cam.s;clampCam()}afterLoad();return true}catch(e){console.warn(e);return false}}
/* worlds saved by the first version are placed in the middle of the larger map */
function loadV1(o){try{const w1=220,h1=140,ox=(W-w1)>>1,oy=(H-h1)>>1,t1=new Uint8Array(w1*h1),d1=new Uint8Array(w1*h1);unb64(o.type,t1);unb64(o.dep,d1);type.fill(0);dep.fill(0);
 for(let y=0;y<h1;y++)for(let x=0;x<w1;x++){type[(y+oy)*W+x+ox]=t1[y*w1+x];dep[(y+oy)*W+x+ox]=d1[y*w1+x]}
 year=o.year;idc=o.idc;digestY=Math.ceil((year+1)/50)*50;usedNames.clear();for(const n of o.used||[])usedNames.add(n);continents=(o.conts||[]).slice();contDone=false;towns.length=kingdoms.length=agents.length=armies.length=battles.length=major.length=minor.length=0;
 const km=new Map,tm=new Map,GV=['band','chiefdom','tribalk','kingdom','warband','feudal','centralm','absolute','constitutional','constitutional','constitutional','constitutional'];
 for(const k of o.kingdoms){const q={id:k.id,cult:CULT[k.cult]||CULT[0],name:k.name,color:k.color,era:k.era,eraStart:k.eraStart,eraWarY:0,towns:[],treasury:k.treasury||0,wealth:k.wealth||0,peace:k.peace||0,warT:0,regnal:k.regnal||{},log:[],capital:null,pop:0,army:0,income:0,genCD:20,hist:k.hist||[],founded:k.founded||0,gov:GV[k.era],ruler:null,consort:'',stage:0,boats:false,conq:0,minerN:0,metal:[0,0,0,0,0,0],st:null,choosing:false};
  newRuler(q);if(k.queen&&GOV[q.gov].mon)q.consort=k.queen;while(q.stage<POPTH.length&&(k.pop||0)>=POPTH[q.stage])q.stage++;kingdoms.push(q);km.set(k.id,q)}
 for(const t of o.towns){const k=km.get(t.k);if(!k)continue;const q=foundTownQuiet(Math.floor(t.x)+ox,Math.floor(t.y)+oy,k,t);tm.set(t.id,q)}
 o.kingdoms.forEach(k=>{const q=km.get(k.id);if(q)q.capital=tm.get(k.capital)||q.towns[0]||null});
 for(let i=kingdoms.length-1;i>=0;i--)if(!kingdoms[i].towns.length)kingdoms.splice(i,1);
 for(const g of o.generals||[]){const home=tm.get(g.town)||null,k=km.get(g.k)||(home&&home.k)||null;const a=newArmy(g.x+ox,g.y+oy,k,home,true);if(g.soldiers)a.units.inf=g.soldiers;armies.push(a)}
 for(const w of o.walkers||[]){if(w.kind==='civ')agents.push({kind:'civ',pr:'common',town:null,x:w.x+ox,y:w.y+oy,t:0,ph:w.ph||0,dir:1});else if(w.kind==='founder')agents.push({kind:'founder',x:w.x+ox,y:w.y+oy,site:null,t:0,ph:1,dir:1,k:null})}
 if(o.cam){cam.s=o.cam.s;cam.x=o.cam.x+ox;cam.y=o.cam.y+oy;clampCam()}afterLoad();note(null,'An older world is carried into the larger map. Its people are now farmers and commoners; add bakers, blacksmiths, noblemen and miners as you wish.',true);return true}catch(e){console.warn(e);return false}}
function foundTownQuiet(x,y,k,old){const t={id:old.id,name:old.name,x:x+.5,y:y+.5,k,prof:{farmer:(old.pop||2)*.8,baker:0,smith:0,noble:0,common:(old.pop||2)*.2},K:Math.max(20,old.K||20),np:Math.max(0,(old.K||20)-20),crops:[defaultCrop(k.era)],buildings:old.buildings||[],slots:makeSlots(),metal:[0,0,0,0,0,0],boats:0,boat:null,sorc:false,minerN:0,lastMiner:-99,growth:0,hist:old.hist||[],founded:old.founded||0,lastH:Math.floor(year),aiT:2,scanT:0,settleCD:30,threat:-99,arable:0,wood:0,stone:0,fresh:0,dep:[0,0,0,0,0,0],ores:[],shore:null,forestT:-1,rad:5.5,limit:'',drawN:-1,drawList:null,amb:[],
  fields:Array.from({length:30},(_,i)=>{const an=i*.61*Math.PI+Math.random()*.5,r=3.2+(i%6)*.75+Math.random()*.5;return{dx:Math.cos(an)*r,dy:Math.sin(an)*r*.8,rot:(Math.random()-.5)*.9,w:1+Math.random()*.9,h:.7+Math.random()*.5}})};k.towns.push(t);towns.push(t);return t}
function saveLocal(){if(typeof MP!=='undefined'&&MP.guest())return; /* a guest is looking at the host's world: never save it over their own */
 try{localStorage.setItem(SAVE_KEY,JSON.stringify(saveState()))}catch(e){}}
setInterval(()=>{if(towns.length||agents.length||dirtyEver)saveLocal()},15000);let dirtyEver=false;
addEventListener('pagehide',saveLocal);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveLocal()});
function boot(d){let ok=loadState(d);if(!ok){try{ok=loadState(JSON.parse(localStorage.getItem(SAVE_KEY)||'null'))}catch(e){}}if(!ok){try{ok=loadState(JSON.parse(localStorage.getItem(OLD_KEY)||'null'))}catch(e){}}
 if(ok){$('intro').hidden=true;let sp=1;try{const q=localStorage.getItem('great-sea-speed');if(q!==null&&[0,1,3,10,40,100,200].includes(+q))sp=+q}catch(e){}setSpeed(sp);UI.toast(sp?'Your world is restored and running.':'Your world is restored and paused. Press 1× to continue.')}}

/* ---------- main loop ---------- */
let last=performance.now(),hudT=0;
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt;
 if(speed>0&&!modal){let rem=dt*speed;const b0=performance.now();const stp=speed>=100?.4:.2,bud=speed>=100?48:30; /* the fastest speeds take longer strides and may use more of each frame */
  while(rem>0&&!modal&&performance.now()-b0<bud){const s=Math.min(stp,rem);try{simAll(s)}catch(err){console.error(err);if(!window.simErr){window.simErr=1;status('Something went wrong in the world for a moment, and the game carried on. ('+String(err).slice(0,80)+')')}}rem-=s}} /* never spend more than 30 ms a frame on the world, so a busy world slows down instead of freezing */
 if(dirty)dirtyEver=true;processDirty();
 hoverBrush=ptr.in&&(tool.kind==='land'||tool.kind==='ore')?[ptr.x,ptr.y,tool.kind==='land'?brush:.6]:null;
 if(!window.globeOn&&!window.spaceOn)draw();
 hudT+=dt;if(hudT>.3){hudT=0;let p=0;for(const t of towns)p+=tpop(t);$('yr').textContent='Year '+Math.floor(year)+(curP?' \u00b7 '+curP.name:'')+(frenzy?' \u00b7 \u2694 WAR FEVER':'');$('wp').textContent='World population '+fmt(p);$('kbtn').textContent='⚜ Kingdoms'+(kingdoms.length?' ('+kingdoms.length+')':'');
  const has=agents.some(a=>a.kind==='sorc');$('cast').hidden=!has;$('cast').classList.toggle('ready',!!selSorc&&agents.includes(selSorc));
  const tk=$('ticker'),m=major.slice(-3).reverse();tk.hidden=!m.length;if(m.length){const s=m.map(e=>`<div><b>${e.y}</b> ${e.m}</div>`).join('');if(tk.dataset.s!==String(major.length)+m[0].y){tk.dataset.s=String(major.length)+m[0].y;tk.innerHTML='<h5>Chronicle</h5>'+s}}
  if(typeof FACTS!=='undefined'){FACTS.tick();const c=$('fq');if(c&&!c.dataset.w){c.dataset.w=1;c.checked=!FACTS.off;c.addEventListener('change',()=>{FACTS.off=!c.checked})}}
  panelT++;if(!$('panel').hidden&&panelT%3===0&&!getSelection().toString())renderPanel()}
 requestAnimationFrame(frame)}
resize();cam.s=Math.max(8,minZ());cam.x=(W-vw/cam.s)/2;cam.y=(H-vh/cam.s)/2;clampCam();
initGL();buildTools();tip();
try{window.claude?.hot?.snapshot(()=>saveState())}catch(e){}
if(window.claude?.hot?.ready)window.claude.hot.ready(boot);else boot(window.claude?.hot?.data??null);
requestAnimationFrame(frame);
/* a planet is destroyed while it is on screen: the view moves to a surviving world */
UI.planetLost=(p,to)=>{sel=null;selSorc=null;try{afterLoad();if(window.SPACE&&SPACE.st.on){SPACE.st.sel=null;SPACE.panel()}}catch(e){console.warn(e)}status('The planet '+p.name+' is gone. You are now watching '+to.name+'.')};
