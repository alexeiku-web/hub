'use strict';
/* ===== The Great Sea — the chronicle told as a story: the great events, gathered into chapters and written as running prose ===== */
function storyHTML(){
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const ev=major.map(e=>{let m=e.m;const t=m.match(/^\[([^\]]+)\] /);if(t)m=m.slice(t[0].length);return{y:e.y,k:e.k||'',c:e.c,m}});
 if(!ev.length)return '<div class="story"><p class="lead">The sea is empty and the story has not begun. Draw some land, place a founder, and come back when there is something to tell.</p></div>';
 /* one chapter for each age the world reaches; each chapter is told in a few short sentences */
 const ch=[{title:'The first peoples',y0:ev[0].y,ev:[]}];let maxE=0;
 for(const e of ev){const a=e.m.match(/ enters the (.+?)\. /);if(a){const i=ERAS.findIndex(E=>E.n===a[1]);if(i>maxE){maxE=i;if(ch[ch.length-1].ev.length)ch.push({title:a[1],y0:e.y,ev:[]});else ch[ch.length-1].title=a[1]}}ch[ch.length-1].ev.push(e)}
 const list=(a,n)=>{a=[...new Set(a)];const shown=a.slice(0,n).map(x=>'<b>'+esc(x)+'</b>'),more=a.length-shown.length;if(more>0)return shown.join(', ')+' and '+more+' more';return shown.length>1?shown.slice(0,-1).join(', ')+' and '+shown[shown.length-1]:shown.join('')};
 const pl=(n,w,ws)=>n+' '+(n===1?w:ws||w+'s');
 let h='<div class="story">';
 {let big=null;for(const k of kingdoms){if(!k.towns.length)continue;if(!big||(k.pop||0)>(big.pop||0))big=k}
  h+='<p class="lead">Year '+Math.floor(year)+'. '+(big?'The greatest people today is <b style="color:'+big.color+'">'+esc(big.name)+'</b>, a '+esc(GOV[big.gov].n.toLowerCase())+' of '+fmt(big.pop||0)+' in the '+esc(eraN(big))+'.':'No people now lives on this world.')+' The story so far, in brief:</p>'}
 ch.forEach((c,ci)=>{if(!c.ev.length)return;const E=c.ev,S=[];let x;
  const born=[],fell=[],won={},govs={},reb=[],lost=[],cured=[],colony=[];const ally=[],gone=[];let pacts=0,clim=0;const lastP={},an=w=>(/^[aeiou]/i.test(w)?'an ':'a ')+w;let wars=0,taken=0,plagues=0,dead=0,habs=0,ships=0,crushed=0,fever=0,bestN=null,bestP=0;
  for(const e of E){const m=e.m;
   if((x=m.match(/^The people of (.+?) found their first settlement/)))born.push(x[1]);
   else if(/ goes to war against | strikes back at /.test(m))wars++;
   else if((x=m.match(/^(.+?) takes .+? from /))||(x=m.match(/^The sorcerer (.+?) takes /))){taken++;won[x[1]]=(won[x[1]]||0)+1}
   else if((x=m.match(/^The (.+?) is no more: /)))fell.push(x[1].replace(/^.* of /,''));
   else if(/ breaks out in /.test(m))plagues++;
   else if((x=m.match(/ burns out in .+? after .*?(\d[\d,]*) died/)))dead+=+x[1].replace(/,/g,'');
   else if((x=m.match(/a new society, (.+?), is born/)))reb.push(x[1]);
   else if(/rebellion .* is crushed/.test(m))crushed++;
   else if((x=m.match(/^(.+?) becomes an? (.+?)(?: after| by| founded|\.)/)))govs[x[1]]=x[2];
   else if((x=m.match(/of decay (.+?) is destroyed/))||(x=m.match(/^The last people of (.+?) are dead/)))lost.push(x[1]);
   else if((x=m.match(/^New grassland and forest open around (.+?)\./)))cured.push(x[1]);
   else if((x=m.match(/land on (.+?) and found /)))colony.push(x[1]);
   else if((x=m.match(/ become allies against (.+?)\./)))ally.push(x[1]);else if((x=m.match(/The planet (.+?) is destroyed/)))gone.push(x[1]);else if(/sign a trade agreement/.test(m))pacts++;else if(/grows hot, about|weakens and it grows cold/.test(m))clim++;
   else if(/a habitat in orbit/.test(m))habs++;else if(/launches a starship/.test(m))ships++;else if(/^War fever\./.test(m))fever++;
   if((x=m.match(/^Years \d+\u2013\d+: the .+? of (.+?) \(.+?\) (?:grew|shrank) from [\d,]+ to ([\d,]+) people/)))lastP[x[1]]=+x[2].replace(/,/g,'')}
  for(const f of fell)delete lastP[f];for(const n in lastP)if(lastP[n]>=bestP){bestP=lastP[n];bestN=n}
  if(born.length)S.push(list(born,4)+(born.length>1?' settle and become peoples.':' settles and becomes a people.'));
  if(wars||taken){const top=Object.entries(won).sort((a,b)=>b[1]-a[1])[0];S.push((wars?pl(wars,'war')+(wars>1?' are':' is')+' fought':'War goes on')+(taken?' and '+pl(taken,'town')+' change'+(taken>1?'':'s')+' hands'+(top&&top[1]>1?', most of them to <b>'+esc(top[0])+'</b>':''):'')+'.')}
  if(ally.length||pacts)S.push((ally.length?pl(ally.length,'alliance')+(ally.length>1?' are':' is')+' made against '+list(ally,2):'')+(ally.length&&pacts?', and ':'')+(pacts?pl(pacts,'trade agreement')+(pacts>1?' are':' is')+' signed':'')+'.');
  if(clim)S.push('The star changes and the climate turns against the land.');if(gone.length)S.push('The Planetary Bomb destroys '+list(gone,2)+'.');
  if(fever)S.push('War fever grips the land and every army attacks at once.');
  if(fell.length)S.push(list(fell,3)+(fell.length>1?' are':' is')+' conquered and gone.');
  if(reb.length)S.push('Rebels break away and found '+list(reb,3)+'.');else if(crushed)S.push(pl(crushed,'rebellion')+(crushed>1?' are':' is')+' crushed.');
  if(plagues)S.push(pl(plagues,'plague')+' break'+(plagues>1?'':'s')+' out'+(dead?', killing about '+fmt(dead):'')+'.');
  const gk=Object.keys(govs);if(gk.length)S.push(gk.length<=2?gk.map(k=>'<b>'+esc(k)+'</b> becomes '+esc(an(govs[k]))).join(' and ')+'.':pl(gk.length,'people')+' change how they are ruled.');
  if(lost.length)S.push(list(lost,3)+(lost.length>1?' wear':' wears')+' out the land and '+(lost.length>1?'are':'is')+' lost to desert.');
  if(cured.length)S.push('New land saves '+list(cured,3)+' from decay.');
  if(ships||colony.length||habs)S.push((ships?pl(ships,'starship')+' set'+(ships>1?'':'s')+' out':'People reach into space')+(colony.length?', and colonies are founded on '+list(colony,3):'')+(habs?(colony.length?';':',')+' '+pl(habs,'home')+' in orbit '+(habs>1?'are':'is')+' built':'')+'.');
  if(!S.length)S.push('Quiet years of slow growth.');
  if(bestN)S.push('By the end, <b>'+esc(bestN)+'</b> is the largest, with '+fmt(bestP)+' people.');
  const y1=E[E.length-1].y;
  h+='<h3>'+(ci+1)+'. '+esc(c.title)+'<small>years '+c.y0+'\u2013'+y1+'</small></h3><p>'+S.join(' ')+'</p>'});
 h+='</div>';return h}
/* ===== the newspaper: a front page of the latest great events, one society's news beside another's ===== */
function paperHTML(){
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const live=kingdoms.filter(k=>k.towns.length).sort((a,b)=>(b.pop||0)-(a.pop||0)),top=live.reduce((m,k)=>Math.max(m,k.era),0),pl=curP?curP.name:'World';
 const name=top>=11?pl+' Newsfeed':top>=9?'The '+pl+' Daily Post':top>=6?'The '+pl+' Gazette':top>=3?'The Herald of '+pl:'The '+pl+' Tablet';
 const motto=top>=11?'Beamed to every screen on the planet':top>=9?'All the news of every nation':top>=6?'Printed weekly on the new press':top>=3?'Read aloud in the market square':'Scratched in clay and carried by runner';
 const ev=major.map(e=>{let m=e.m;const t=m.match(/^\[([^\]]+)\] /);if(t){if(curP&&t[1]!==curP.name)return null;m=m.slice(t[0].length)}return{y:e.y,k:e.k||'',c:e.c,m}}).filter(Boolean);
 /* a headline, a weight for how big the news is, and the report itself */
 function head(e){const m=e.m;let x;const U=s=>esc(s).toUpperCase();
  if((x=m.match(/^(.+?) goes to war against (.+?):/)))return[U(x[1])+' DECLARES WAR ON '+U(x[2]),9];
  if((x=m.match(/^(.+?) strikes back at (.+?) for/)))return[U(x[1])+' STRIKES BACK AT '+U(x[2]),8];
  if((x=m.match(/^(.+?) takes (.+?) from (.+?)[,.]/)))return[U(x[2])+' FALLS TO '+U(x[1]),9];
  if((x=m.match(/^The (.+?) is no more/)))return['THE END OF THE '+U(x[1]),10];
  if((x=m.match(/^(.+?) enters the (.+?)\./)))return[U(x[1])+' ENTERS THE '+U(x[2]),8];
  if((x=m.match(/^(.+?) becomes an? (.+?)[ .]/))){const g=m.match(/ becomes an? (.+?)(?: after| by| founded|\.)/);return[U(x[1])+' NOW A '+U(g?g[1]:x[2]),7]}
  if((x=m.match(/^(.+?) breaks out in (.+?)[,.]/)))return[U(x[1])+' STRIKES '+U(x[2]),8];
  if((x=m.match(/^(.+?) reaches (.+?) from/)))return[U(x[1])+' SPREADS TO '+U(x[2]),6];
  if((x=m.match(/^(.+?) burns out in (.+?) after .*?(\d[\d,]*) died/)))return[U(x[1])+' OVER IN '+U(x[2])+': '+x[3]+' DEAD',7];
  if((x=m.match(/^A market crash shakes (.+?):/)))return['MARKETS CRASH IN '+U(x[1]),8];
  if((x=m.match(/^Queues form outside the shops of (.+?)\./)))return['SHELVES EMPTY IN '+U(x[1]),7];
  if((x=m.match(/one-party state of (.+?) collapses/)))return['ONE-PARTY STATE FALLS IN '+U(x[1]),10];
  if((x=m.match(/^The dictatorship of (.+?) falls/)))return['DICTATOR OF '+U(x[1])+' FALLS',10];
  if((x=m.match(/^(.+?) launches a starship .* planet (.+?),/)))return[U(x[1])+' LAUNCHES STARSHIP TO '+U(x[2]),9];
  if((x=m.match(/^Colonists of (.+?) from (.+?) land on (.+?) and found (.+?)\./)))return['COLONISTS FOUND '+U(x[4])+' ON '+U(x[3]),9];
  if((x=m.match(/^(.+?) builds (.+?), a habitat in orbit/)))return[U(x[1])+' BUILDS A HOME IN ORBIT',9];
  if((x=m.match(/^The rebellion in (.+?) succeeds/))){const n=m.match(/a new society, (.+?), is born/);return['REBELS WIN'+(n?': '+U(n[1])+' IS BORN':' IN '+U(x[1])),10]}
  if((x=m.match(/^The rebellion at (.+?) is crushed/)))return['REBELLION CRUSHED AT '+U(x[1]),7];
  if((x=m.match(/^A rebel leader, (.+?), raises (.+?) against/)))return[U(x[2])+' RISES IN REVOLT',8];
  if((x=m.match(/^(.+?) has paved over and used up its land/)))return[U(x[1])+' IN DECAY',7];
  if((x=m.match(/the ground around (.+?) is dying/)))return['DESERT CREEPS INTO '+U(x[1]),8];
  if((x=m.match(/^The last people of (.+?) are dead/)))return[U(x[1])+' LOST TO THE SANDS',10];
  if((x=m.match(/^New grassland and forest open around (.+?)\./)))return[U(x[1])+' SAVED BY NEW LAND',6];
  if((x=m.match(/^(.+?) has filled its land/)))return[U(x[1])+' RUNS OUT OF LAND',6];
  if((x=m.match(/^The people of (.+?) found their first settlement, (.+?),/)))return['A NEW PEOPLE: '+U(x[1])+' SETTLES AT '+U(x[2]),6];
  if((x=m.match(/^Settlers from (.+?) found (.+?)\./)))return[U(x[1])+' FOUNDS '+U(x[2]),4];
  if((x=m.match(/^(\d+) settlers leave (.+?) /)))return['SETTLERS SET OUT FROM '+U(x[2]),4];
  if((x=m.match(/^The sorcerer (.+?) takes (.+?) with/)))return['SORCERER SEIZES '+U(x[2]),9];
  if((x=m.match(/^Years \d+\u2013(\d+): the .+? of (.+?) \(.+?\) (grew|shrank) from ([\d,]+) to ([\d,]+) people/)))return[U(x[2])+(x[3]==='grew'?' GROWS TO ':' SHRINKS TO ')+x[5],2];
  if(/^Years \d+/.test(m))return null;
  if((x=m.match(/^(.+?) takes the throne of (.+?) /)))return['NEW RULER IN '+U(x[2]),5];
  return[U(m.split(/[:.]/)[0]).slice(0,70),3]}
 const recent=ev.slice(-40).map(e=>{const h=head(e);return h?{e,h:h[0],w:h[1]+Math.max(0,3-(Math.floor(year)-e.y)/8)}:null}).filter(Boolean);
 if(!recent.length)return '<div class="paper"><div class="mast"><h1>'+esc(name)+'</h1><div class="dl"><span>Year '+Math.floor(year)+'</span><span>'+esc(motto)+'</span><span>No. 1</span></div></div><p class="quiet">No news yet. Nothing has happened that anyone thought worth writing down.</p></div>';
 const byW=recent.slice().sort((a,b)=>b.w-a.w||b.e.y-a.e.y),lead=byW[0],used=new Set([lead]);
 const when=y=>{const d=Math.floor(year)-y;return d<=0?'This year':d===1?'Last year':d+' years ago'};
 const story=(s,cls)=>'<div class="'+cls+'"><span class="tag"><i style="background:'+s.e.c+'"></i>'+esc(s.e.k||pl)+' \u00b7 '+when(s.e.y)+'</span><h3>'+s.h+'</h3><p>'+esc(s.e.m)+'</p></div>';
 let h='<div class="paper"><div class="mast"><h1>'+esc(name)+'</h1><div class="dl"><span>Year '+Math.floor(year)+'</span><span>'+esc(motto)+'</span><span>No. '+(Math.floor(year)+1)+'</span></div></div>';
 h+='<div class="leadst"><span class="tag"><i style="background:'+lead.e.c+'"></i>'+esc(lead.e.k||pl)+' \u00b7 '+when(lead.e.y)+'</span><h2>'+lead.h+'</h2><p>'+esc(lead.e.m)+'</p></div><div class="cols"><div class="main">';
 /* one story from each society first, so every nation's news is on the page, then the next biggest */
 const kind=q=>q.h.replace(/ (TO|IN|AT|ON|OF) .*$/,'').split(' ').slice(0,3).join(' '),kinds=new Set([kind(lead)]),take=q=>{picks.push(q);used.add(q);kinds.add(kind(q))};
 const picks=[];for(const k of live){const q=byW.find(q=>!used.has(q)&&q.e.k===k.name&&!kinds.has(kind(q)));if(q)take(q);if(picks.length>=5)break}
 for(const q of byW){if(picks.length>=6)break;if(!used.has(q)&&!kinds.has(kind(q)))take(q)}
 for(const q of byW){if(picks.length>=4)break;if(!used.has(q))take(q)}
 h+=picks.map(s=>story(s,'pst')).join('')||'<p class="quiet">A quiet season: nothing else to report.</p>';
 h+='</div><div class="side"><h4>The nations today</h4><table>'+live.slice(0,8).map(k=>'<tr><td><i style="background:'+k.color+'"></i>'+esc(k.name)+'</td><td>'+fmt(k.pop||0)+'</td></tr><tr class="sub"><td colspan="2">'+esc(GOV[k.gov].n)+' \u00b7 '+esc(ERAS[k.era].n)+(k.warT>0?' \u00b7 at war':'')+(k.decay?' \u00b7 in decay':'')+'</td></tr>').join('')+'</table>';
 {const rich=live.slice().sort((a,b)=>(b.wealth||0)-(a.wealth||0))[0],sick=towns.filter(t=>t.plague);
  h+='<h4>In brief</h4><ul>'+(rich?'<li>Richest: '+esc(rich.name)+', worth '+fmt(rich.wealth||0)+'.</li>':'')+'<li>'+towns.length+' settlement'+(towns.length===1?'':'s')+' on '+esc(pl)+'.</li>'+(sick.length?'<li>Sickness in '+sick.slice(0,3).map(t=>esc(t.name)).join(', ')+'.</li>':'<li>No plague reported.</li>')+(live.filter(k=>k.warT>0).length?'<li>'+live.filter(k=>k.warT>0).length+' nation'+(live.filter(k=>k.warT>0).length>1?'s':'')+' at war.</li>':'<li>The world is at peace.</li>')+(planets.length>1?'<li>'+planets.filter(p=>p.kind!=='hab').length+' known planets.</li>':'')+'</ul>'}
 const rest=recent.filter(s=>!used.has(s)).slice(-6).reverse();if(rest.length)h+='<h4>Other news</h4><ul>'+rest.map(s=>'<li><b>'+s.h.charAt(0)+s.h.slice(1).toLowerCase()+'.</b> <span>'+when(s.e.y)+'</span></li>').join('')+'</ul>';
 h+='</div></div><div class="foot">Reports are drawn from the chronicle of '+esc(pl)+'. The page changes as the years pass.</div></div>';return h}
/* ===== a compact record of this world, to hand to a writer: who is alive, who fell, and what happened, with single battles folded into totals ===== */
function exportText(){const L=[],B=y=>Math.floor(y/100)*100,strip=m=>m.replace(/^\[[^\]]+\] /,'');
 L.push('THE GREAT SEA: WORLD RECORD');L.push('Year '+Math.floor(year)+(curP?' | planet '+curP.name:'')+' | planets: '+planets.map(p=>p.name+' ('+p.kind+')').join(', ')+' | star: '+star.n+' x '+STARS[star.type].n+', worlds about '+Math.round(planetTemp(null))+' C');
 L.push('');L.push('LIVING KINGDOMS');
 for(const k of kingdoms.filter(k=>k.towns.length).sort((a,b)=>(b.pop||0)-(a.pop||0))){const nm=id=>{const q=kingdoms.find(o=>o.id===+id);return q?q.name:'?'};const ex=[];
  if(k.ally&&k.ally.until>year)ex.push('allied with '+nm(k.ally.id)+' against '+nm(k.ally.vs));if(k.pact){const pc=Object.keys(k.pact).filter(id=>k.pact[id]>year).map(nm);if(pc.length)ex.push('trade agreements: '+pc.join(', '))}
  if(k.rebelOf)ex.push('born of a rebellion');if(k.rogue)ex.push('ruled by a sorcerer');if(k.decay)ex.push('in decay');if(k.mad>year)ex.push('mad');if(k.nuke)ex.push('has nuclear weapons');
  L.push('- '+k.name+': '+GOV[k.gov].n+', '+eraN(k)+', '+fmt(k.pop||0)+' people, '+k.towns.length+' towns (capital '+(k.capital?k.capital.name:'?')+'), ruler '+(k.ruler?k.ruler.full:'?')+', founded year '+Math.floor(k.founded||0)+(ex.length?'; '+ex.join('; '):''))}
 if(annals.length){L.push('');L.push('EARLIER HISTORY, ONE LINE A CENTURY (older than the detailed record below)');for(const A of annals)L.push(A.c+'s: '+A.w+' wars, '+A.t+' towns taken, '+A.p+' plague outbreaks'+(A.k.length?' | '+A.k.join(' | '):''))}
 const wars={},caps={},other=[],dig={};
 for(const e of major){const m=strip(e.m);let x;
  if((x=m.match(/^(.+?) (?:goes to war against|strikes back at) (.+?)(?: for the attack|[:.,])/))){const key=B(e.y)+'|'+x[1]+'|'+x[2];wars[key]=(wars[key]||0)+1}
  else if((x=m.match(/^(?:The sorcerer )?(.+?) takes (.+?) from (.+?)[,.]/))){const key=B(e.y)+'|'+x[1]+'|'+x[3];caps[key]=(caps[key]||0)+1}
  else if(/ holds\. The attacking army| is beaten| wins the field|breaks the siege|An army of /.test(m))continue;
  else if((x=m.match(/^Years (\d+)\u2013(\d+): the (.+?) of (.+?) \((.+?)\) (grew|shrank) from ([\d,]+) to ([\d,]+)/))){(dig[x[4]]=dig[x[4]]||[]).push(x[2]+':'+x[8]+' ('+x[5]+')')}
  else other.push(e.y+' '+m.slice(0,190))}
 L.push('');L.push('WARS AND CONQUESTS, TOTALLED BY CENTURY (attacker > defender)');const cent={};
 for(const key in wars){const[y,a,b]=key.split('|');(cent[y]=cent[y]||{})[a+' > '+b]={w:wars[key],c:0}}for(const key in caps){const[y,a,b]=key.split('|');const o=(cent[y]=cent[y]||{});(o[a+' > '+b]=o[a+' > '+b]||{w:0,c:0}).c=caps[key]}
 for(const y of Object.keys(cent).sort((a,b)=>a-b))L.push(y+'s: '+Object.entries(cent[y]).map(([p,v])=>p+' ('+v.w+' wars, '+v.c+' towns taken)').join('; '));
 L.push('');L.push('POPULATION OF EACH PEOPLE OVER TIME (year:people, age)');for(const n in dig){const a=dig[n],st=Math.max(1,Math.ceil(a.length/10));L.push('- '+n+': '+a.filter((v,i)=>i%st===0||i===a.length-1).join(', '))}
 L.push('');L.push('OTHER GREAT EVENTS, IN ORDER');let ot=other;if(ot.join('\n').length>30000){const st=Math.ceil(ot.join('\n').length/30000);L.push('(every '+st+(st===2?'nd':'th')+' event shown, to keep this short)');ot=ot.filter((v,i)=>i%st===0)}for(const o of ot)L.push(o);
 if(window.SAVES&&SAVES.list&&SAVES.list.length){L.push('');L.push('SAVED GAMES ON THIS DEVICE');for(const s of SAVES.list){const a=s.meta||{};L.push('- "'+s.name+'": year '+(a.year||0)+', '+(a.era||'')+', '+fmt(a.pop||0)+' people, '+(a.peoples||0)+' kingdoms, '+(a.towns||0)+' towns; largest: '+(a.realms||[]).map(r=>r.n+' '+fmt(r.p||0)+' '+(r.g||'')).join(', '))}}
 return L.join('\n')}
function exportHTML(){const t=exportText();return '<div class="story"><p class="lead">This is a compact record of this world: its kingdoms, its wars added up by century, and its great events. Press <b>Copy</b>, then paste it into the chat and ask for the chronicle to be written from it. To include another saved world, load it and copy its record too.</p><p><button id="exCopy" class="pri">Copy the record</button> <button id="exDown">Download as a text file</button> <span id="exMsg" style="color:#9fb0c8"></span></p><textarea id="exTxt" readonly style="width:100%;height:46vh;box-sizing:border-box;background:#0d1626;color:#d8dfec;border:1px solid #2b3a55;border-radius:8px;padding:10px;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace">'+t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</textarea><p style="color:#9fb0c8;font-size:13px">'+fmt(t.length)+' characters. If Copy does not work here, click in the box, select everything and copy it by hand.</p></div>'}
document.addEventListener('click',e=>{const b=e.target.closest('#exCopy,#exDown');if(!b)return;const ta=document.getElementById('exTxt'),msg=document.getElementById('exMsg');if(!ta)return;
 if(b.id==='exCopy'){const done=ok=>{msg.textContent=ok?'Copied. Paste it into the chat.':'Could not copy by itself: the text is selected, so copy it by hand.'};ta.focus();ta.select();try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(()=>done(true),()=>{let ok=false;try{ok=document.execCommand('copy')}catch(_){}done(ok)});else done(document.execCommand('copy'))}catch(_){done(false)}}
 else{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ta.value],{type:'text/plain'}));a.download='great-sea-record-year-'+Math.floor(year)+'.txt';document.body.appendChild(a);a.click();a.remove();msg.textContent='If no file arrived, use Copy instead.'}catch(_){msg.textContent='Downloading is not allowed here. Use Copy instead.'}}});

