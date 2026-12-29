'use strict';
/* ===== The Great Sea — quick facts: one short, plain explanation the first time something new appears ===== */
const FACTS=(()=>{
 const G={ /* forms of government */
  band:['Tribal band','A few dozen people who all know each other. Nobody is the boss: the older people talk things over and everyone has a say.'],
  chiefdom:['Chiefdom','One respected leader, the chief, shares out food and settles arguments. People follow because they trust the chief, not because of a law.'],
  palace:['Palace kingdom','In the Bronze Age, kings kept all the grain and metal in a great palace. Scribes counted it on clay tablets. That is how writing began.'],
  tribalk:['Tribal kingdom','A warrior-king leads, but only while his fighters agree. A weak king could be replaced.'],
  oligarchy:['Oligarchy','"Rule by a few." A handful of rich families make every decision for everyone else.'],
  kingdom:['Kingdom','One king or queen rules, and the crown passes to their child. Nobody votes for a king.'],
  democracy:['Democracy','"Rule by the people." In ancient Athens the citizens voted on laws themselves. But women and slaves were not allowed to vote.'],
  republic:['Republic','No king. People choose leaders to speak for them. Rome was a republic for almost 500 years.'],
  empire:['Empire','One ruler governs many different peoples and lands, often taken by war. Governors and soldiers keep it together.'],
  warband:['Successor kingdom','When Rome fell, war leaders carved out small kingdoms. A king was only as strong as the warriors loyal to him.'],
  theocracy:['Rule by the church','Religious leaders run the government. A bishop could be a prince as well as a priest.'],
  feudal:['Feudalism','The king gives land to lords. The lords promise knights in return. Farmers work the land and get protection. Everyone owes someone.'],
  merchant:['Merchant republic','A city run by its richest traders, like Venice. Money and ships mattered more than noble birth.'],
  centralm:['Strong monarchy','The king takes power back from the lords, with his own army, his own judges and his own tax collectors.'],
  absolute:['Absolute monarchy','The king has all the power and no one can overrule him. Louis XIV of France said, "I am the state."'],
  constitutional:['Constitutional monarchy','There is still a king or queen, but a written set of rules and an elected parliament make the real decisions. Britain works this way.'],
  republic2:['Modern republic','No monarch at all. Leaders are elected, and a constitution says what the government may and may not do.'],
  empire2:['Colonial empire','A country far away rules other lands to take their crops, metals and trade. The people living there usually got no say.'],
  parliamentary:['Parliamentary democracy','All adults vote for a parliament. Whoever wins the most seats picks the prime minister. Lose a vote and the government can fall.'],
  dictatorship:['Dictatorship','One leader and one party hold all power. Other opinions are banned, and newspapers print only what the leader allows.'],
  communist:['Communism','The government owns the farms and factories and plans what gets made. The idea was to share everything equally. In practice one party ruled, and shops often ran short.'],
  socialdem:['Social democracy','People vote freely and can own businesses. Higher taxes pay for schools, doctors and help for people out of work.'],
  technocracy:['Technocracy','Experts such as scientists and engineers make the decisions, instead of politicians chosen for being popular.'],
  federal:['Federation','Several regions join into one country but keep some of their own laws, like the states of the USA.'],
  union:['Union of nations','Separate countries agree to share some rules, trade and money while staying separate countries, like the European Union.'],
  sorcery:['Rule by fear','Some rulers stay in power only because people are afraid of them. That kind of rule rarely outlasts the ruler.']};
 const C={ /* crops */
  emmer:['Emmer wheat','One of the very first crops, grown in the Middle East about 10,000 years ago. Farming let people stay in one place and build villages.'],
  barley:['Barley','A tough grain that grows where wheat struggles. People made it into porridge, bread and beer.'],
  peas:['Peas and lentils','Their roots put nitrogen back into the soil, a food that plants need. So they feed the people and the field.'],
  rye:['Rye','Rye grows in cold, poor soil. It let farmers settle northern Europe, where it makes dark bread.'],
  oats:['Oats','Oats fed the horses that pulled ploughs and carried knights. Stronger horses meant more land could be farmed.'],
  wheat:['Bread wheat','This wheat makes soft bread that rises. Most of the bread and pasta in the world today comes from it.'],
  grapes:['Vineyards','Grapes were grown for wine, which kept for years and could be traded far away. A crop grown to sell is called a cash crop.'],
  olives:['Olive trees','An olive tree can live a thousand years. Its oil was used for cooking, for lamps and for soap.'],
  turnips:['Turnips and crop rotation','Farmers learned to plant a different crop in each field each year. Turnips fed animals in winter and rested the soil.'],
  potato:['Potatoes','Potatoes came from South America in the 1500s. One field of potatoes feeds far more people than a field of wheat.'],
  maize:['Maize (corn)','First grown in Mexico about 9,000 years ago. Today more maize is grown than any other grain on Earth.'],
  beet:['Sugar beet','Sugar used to come only from sugar cane in hot countries. Around 1800, Europeans learned to get it from a root they could grow at home.']};
 const E=[ /* ages */
  ['Stone Age','People made tools from stone, bone and wood. Farming had only just begun, and there was no metal and no writing.'],
  ['Bronze Age','Melt copper and tin together and you get bronze, which is harder than either. Tin was rare, so people traded across whole continents to get it.'],
  ['Iron Age','Iron ore is found almost everywhere. Once people learned to work it, ordinary farmers could have metal tools, not only kings.'],
  ['Classical Antiquity','The time of ancient Greece and Rome: cities, roads, coins, laws and big ideas like democracy.'],
  ['Early Middle Ages','After Rome fell, towns shrank and trade slowed. Much old learning was kept alive in monasteries.'],
  ['High Middle Ages','Better ploughs grew more food, so more people. This is the time of castles, cathedrals and the first universities.'],
  ['Renaissance','"Rebirth." The printing press made books cheap, so ideas spread faster than ever before.'],
  ['Age of Enlightenment','Thinkers argued that people should use reason and evidence, and that rulers need the agreement of the people they rule.'],
  ['Industrial Age','Steam engines burning coal did the work of thousands of hands. People moved from farms to factory cities.'],
  ['Modern Age','Electricity, cars, aeroplanes and medicine changed daily life. It also saw two world wars.'],
  ['Information Age','Computers and the internet let anyone share information with almost anyone, almost instantly.'],
  ['The Future','Nobody knows what comes next. In this game it is a guess. What do you think will really happen?']];
 const P={ /* diseases */
  smallpox:['Smallpox','A virus that killed about 3 in 10 people who caught it. It is the only human disease ever wiped out completely, by vaccines, in 1980.'],
  plague:['The plague','Spread by fleas living on rats. In the 1300s the "Black Death" killed about a third of the people in Europe.'],
  cholera:['Cholera','You catch it from dirty drinking water. In 1854 Dr John Snow traced it to one water pump in London. Clean water stops it.'],
  measles:['Measles','One of the most catching diseases there is. A vaccine has protected children since 1963.'],
  flu:['Influenza','The flu changes a little every year, so you can catch it again. The 1918 flu spread around the whole world.'],
  typhus:['Typhus','Spread by body lice. It follows armies and crowded camps, and in many old wars it killed more soldiers than fighting did.'],
  malaria:['Malaria','Carried by mosquitoes, which breed in still water. That is why it is worst near marshes.'],
  tb:['Tuberculosis','A slow lung disease that spreads in crowded rooms. Medicines called antibiotics have cured it since the 1940s.']};
 const M={ /* other ideas */
  growth:['Why towns stop growing','A town grows fast when food is plentiful, then slows as it fills its land. Scientists call the limit "carrying capacity".',()=>towns.some(t=>tpop(t)>t.K*.8&&tpop(t)>40)],
  war:['Why wars start','Most wars in history were about land, food, wealth or revenge. Watch which of those starts the next one here.',()=>kingdoms.some(k=>k.warT>0&&k.towns.length)],
  boats:['Boats','Before engines, moving things by water was much easier than by land. That is why most great old cities sit on a river or a coast.',()=>kingdoms.some(k=>k.boats&&!k.rogue)],
  miners:['Mining','Metal has to be dug from rock as ore and then melted out. Whoever held the mines held the power.',()=>agents.some(a=>a.kind==='miner')],
  hungry:['Running out of land','When a people fill their land, they look for more: by settling empty places, by sailing away, or by taking it from neighbours.',()=>kingdoms.some(k=>k.hungry)],
  wealth:['Wealth and trade','Societies grow rich from what their people make, what their land holds, and what they trade. More towns and ships mean more trade.',()=>kingdoms.some(k=>(k.trade||0)>1)],
  colony:['Colonies','A colony is a settlement far from home, ruled by the people who sent it. Rival countries raced each other to claim new lands.',()=>kingdoms.some(k=>k.race||k.claim)],
  revenge:['Grudges','Countries remember being attacked, sometimes for generations. One war often plants the seed of the next.',()=>kingdoms.some(k=>k.grudge)],
  air:['War from the air','From the 1900s, armies could strike from far away with big guns, aeroplanes and then missiles.',()=>typeof strikes!=='undefined'&&strikes.length>0],
  cities:['Cities','In the year 1800 about 3 people in 100 lived in cities. Today it is more than half of everyone on Earth.',()=>towns.some(t=>t.k.era>=9&&tpop(t)>5000)],
  decay:['Using up the land','Land that is built over and overused stops feeding people. Societies that outgrow what their land can give have collapsed before.',()=>towns.some(t=>(t.worn||0)>=.2)],
  rebel:['Rebellions','Most rebellions in history failed. A few succeeded and created new countries, like the United States in 1776.',()=>kingdoms.some(k=>k.rebelOf)],
  space:['Other worlds','Astronomers have found thousands of planets around other stars. Rocky ones with liquid water are where we look for life.',()=>typeof planets!=='undefined'&&planets.length>1],
  habitat:['Living in space','People have lived on the International Space Station without a break since the year 2000. It circles the Earth every 90 minutes.',()=>typeof planets!=='undefined'&&planets.some(p=>p.kind==='hab')],
  continents:['Continents','Earth has seven continents. They move a few centimetres every year, about as fast as your fingernails grow.',()=>typeof continents!=='undefined'&&continents.filter(c=>c.name&&!c.isle).length>=2]};
 let seen=new Set(),off=false,lastT=-99,cur=null,curT=0;const el=document.createElement('div');el.id='fact';el.hidden=true;document.body.appendChild(el);
 try{const o=JSON.parse(localStorage.getItem('great-sea-facts')||'{}');seen=new Set(o.seen||[]);off=!!o.off}catch(e){}
 const store=()=>{try{localStorage.setItem('great-sea-facts',JSON.stringify({seen:[...seen],off}))}catch(e){}};
 function next(){const out=[];for(const k of kingdoms){if(!k.towns.length)continue;if(G[k.gov]&&!seen.has('g:'+k.gov))out.push(['g:'+k.gov,'How people are governed',G[k.gov]]);if(E[k.era]&&!seen.has('e:'+k.era))out.push(['e:'+k.era,'A new age',E[k.era]])}
  for(const t of towns){for(const id of t.crops||[])if(C[id]&&!seen.has('c:'+id))out.push(['c:'+id,'Crops',C[id]]);if(t.plague&&P[t.plague.id]&&!seen.has('p:'+t.plague.id))out.push(['p:'+t.plague.id,'Disease',P[t.plague.id]])}
  if(out.length)return out[Math.floor(Math.random()*Math.min(3,out.length))];
  for(const id in M){if(seen.has('m:'+id))continue;let ok=false;try{ok=M[id][2]()}catch(e){}if(ok)return['m:'+id,'Did you know?',M[id]]}return null}
 function show(f){cur=f;curT=time;seen.add(f[0]);store();el.innerHTML='<button id="factx" title="Close">\u00d7</button><small>'+f[1]+'</small><b>'+f[2][0]+'</b><p>'+f[2][1]+'</p><a id="factoff">Stop showing facts</a>';el.hidden=false;el.classList.remove('in');void el.offsetWidth;el.classList.add('in')}
 function hide(){el.hidden=true;cur=null;lastT=time}
 el.addEventListener('click',e=>{if(e.target.id==='factoff'){off=true;store();const c=$('fq');if(c)c.checked=false;hide();status('Quick facts are off. Turn them back on with the "Quick facts" box at the bottom of the left panel.')}else if(e.target.id==='factx')hide()});
 /* called a few times a second: at most one fact on screen, a quiet gap between them, never over a popup */
 function tick(){if(cur){const words=cur[2][1].split(' ').length;if(time-curT>9+words*.45)hide();return}if(off||modal||window.spaceOn||!$('panel').hidden||!$('intro').hidden)return;if(time-lastT<(seen.size<4?18:50))return;const f=next();if(f)show(f)}
 return{tick,get off(){return off},set off(v){off=!!v;store();if(off&&cur)hide()},reset(){seen.clear();store()},count:()=>Object.keys(G).length+Object.keys(C).length+E.length+Object.keys(P).length+Object.keys(M).length,_next:next,_seen:seen}})();
