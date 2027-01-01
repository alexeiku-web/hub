'use strict';
/* ===== The Great Sea — static data: terrain, eras, governments, names, crops, units, beasts ===== */
const W=400,H=260,N=W*H;
const SEA=0,GRASS=1,FOREST=2,HILLS=3,MOUNT=4,DESERT=5,MARSH=6,TUNDRA=7,SAND=8,FRESH=9,RAPIDS=10;
/* c: base colour, ar: arable value per tile, e: base elevation */
const TERR=[
 {n:'Sea',c:[20,70,120],ar:0,e:0},
 {n:'Grassland',c:[108,158,74],ar:1,e:.16},
 {n:'Forest',c:[62,108,56],ar:.3,e:.2},
 {n:'Hills',c:[136,148,86],ar:.4,e:.46},
 {n:'Mountains',c:[118,126,96],ar:0,e:.92},
 {n:'Desert',c:[224,198,134],ar:.02,e:.14},
 {n:'Marsh',c:[82,120,92],ar:.3,e:.07},
 {n:'Tundra',c:[188,200,194],ar:.1,e:.18},
 {n:'Beach',c:[232,216,164],ar:.15,e:.09},
 {n:'Lake or river',c:[40,110,140],ar:0,e:0},
 {n:'Rapids',c:[200,230,240],ar:0,e:0}];
const DEP=['','Copper','Tin','Iron ore','Coal','Gold'];
const DEPC=['','#e07b2c','#dfe6ea','#8a3b24','#17171a','#f6c935'];

const ERAS=[
 {n:'Stone Age',span:'before c. 3200 BC',r:.03,tax:.01,cur:'head of cattle',note:'Farming villages, stone tools, no metal and no writing.',bld:[['Standing stones','stones',1,1]]},
 {n:'Bronze Age',span:'c. 3200 – 800 BC',r:.03,tax:.015,cur:'bronze ingots',note:'Copper and tin are alloyed into bronze. Chiefs and palaces control the metal trade.',bld:[['Barrow tomb','barrow',1,1],['Bronze smithy','forge',1.5,1]]},
 {n:'Iron Age',span:'c. 800 – 500 BC',r:.03,tax:.02,cur:'iron currency bars',note:'Iron ore is common, so tools and weapons spread beyond the elite.',bld:[['Hillfort','fort',1,1.5],['Iron bloomery','forge',1,1]]},
 {n:'Classical Antiquity',span:'c. 500 BC – AD 476',r:.035,tax:.03,cur:'silver denarii',note:'Cities, coinage, written law and the first experiments in citizen government.',bld:[['Temple','temple',1,1.2],['Forum','market',1,1],['Basilica church','church',1.2,1.2]]},
 {n:'Early Middle Ages',span:'c. AD 476 – 1000',r:.025,tax:.02,cur:'silver pennies',note:'Long-distance trade shrinks. Power becomes local and personal; the Church keeps literacy alive.',bld:[['Monastery','monastery',1,1.3],['Great hall','hall',1,1]]},
 {n:'High Middle Ages',span:'c. 1000 – 1400',r:.035,tax:.03,cur:'silver marks',note:'Better ploughs and the three-field system feed growing towns, castles and cathedrals.',bld:[['Castle','castle',1.2,1.5],['Cathedral','cathedral',1.5,3],['Market square','market',.6,.6]]},
 {n:'Renaissance',span:'c. 1400 – 1600',r:.04,tax:.04,cur:'gold ducats',note:'Printing, banking and gunpowder strengthen central rulers and rich trading cities.',bld:[['University','dome',1.2,1.3],['Printing house','printer',.8,.7]]},
 {n:'Age of Enlightenment',span:'c. 1600 – 1760',r:.04,tax:.05,cur:'silver thalers',note:'Science and standing armies. Crowns and parliaments contest who holds the purse.',bld:[['Academy of Sciences','dome',1.2,1],['Stock exchange','temple',1,1]]},
 {n:'Industrial Age',span:'c. 1760 – 1914',r:.05,tax:.06,cur:'gold francs',note:'Coal and iron drive factories and railways. Most people stop being farmers.',bld:[['Factory','factory',1,1],['Railway station','station',1,1]]},
 {n:'Modern Age',span:'1914 – 1990',r:.05,tax:.07,cur:'marks',note:'Mass politics: universal suffrage in some states, one-party rule in others.',bld:[['Power station','power',1,1],['Hospital','block',.8,.8]]},
 {n:'Information Age',span:'1990 – today',r:.04,tax:.08,cur:'euros',note:'Computing and global trade. A few percent of people grow all the food.',bld:[['Data centre','block',1,.8],['Research campus','dome',1.2,1]]},
 {n:'Future I',span:'beyond today',r:.03,tax:.1,cur:'credits',note:'Speculative: abundant clean energy and travel beyond the Earth.',bld:[['Fusion plant','power',1,1],['Spaceport','spire',1.5,1.5]]}];
const MINY=[70,70,60,90,70,80,60,60,60,50,50];
const COST=[0,8,20,50,45,140,380,850,1900,6000,20000,60000];
const PERHOUSE=[4,5,6,10,8,12,20,30,60,200,500,800];
/* people fed by one farmer, and food per arable tile, by era */
const FEED=[1.3,1.45,1.6,1.9,1.6,2,2.3,2.8,6,20,45,80];
/* Land. One map square is 20 hectares. HAPP is the farmland (hectares) it takes to feed one person in each age, falling as farming improves:
   shifting Stone Age plots with long fallows need about 25 ha a head; medieval three-field farming about 3; the world today uses about 0.19 ha of arable land
   per person (FAO); the three Future stages press on toward about 0.07, often given as the least that can feed one person. */
const HA_TILE=20,HAPP=[25,12,7,4,5,3,2.2,1.7,.7,.3,.19,.12],HAPPF=[.12,.09,.07];
const LANDY=HAPP.map(h=>HA_TILE/h);
/* the kinds of star that exist: surface temperature (K) and radius (Suns), each with its real range */
const STARS={M:{n:'Red dwarf (M)',T:3200,R:.4,t:[2400,3700],r:[.1,.6],d:'Small, cool and dim. The commonest stars of all.'},K:{n:'Orange dwarf (K)',T:4500,R:.8,t:[3700,5200],r:[.7,.96],d:'A little cooler and smaller than the Sun, and very long-lived.'},
 G:{n:'Yellow dwarf (G)',T:5772,R:1,t:[5200,6000],r:[.9,1.15],d:'A star like our Sun.'},F:{n:'Yellow-white (F)',T:6700,R:1.3,t:[6000,7500],r:[1.15,1.4],d:'Hotter and brighter than the Sun.'},A:{n:'White (A)',T:8500,R:1.7,t:[7500,10000],r:[1.4,1.8],d:'Hot white stars such as Sirius and Vega.'},
 B:{n:'Blue-white (B)',T:15000,R:3,t:[10000,30000],r:[1.8,6.6],d:'Very hot, very bright and short-lived.'},O:{n:'Blue giant (O)',T:35000,R:8,t:[30000,50000],r:[6.6,12],d:'The hottest and rarest stars. They burn out in a few million years.'},
 RG:{n:'Red giant',T:4000,R:25,t:[3000,5000],r:[10,100],d:'An old star swollen to many times its size. Cool, but huge and bright.'},WD:{n:'White dwarf',T:10000,R:.012,t:[6000,30000],r:[.008,.02],d:'The hot, Earth-sized ember of a dead star. It gives almost no warmth.'}};
const STARC=[[2400,255,120,70],[3200,255,150,95],[4000,255,180,120],[5000,255,217,166],[5800,255,243,220],[7000,245,243,255],[10000,207,220,255],[20000,170,191,255],[50000,155,176,255]];
/* share of births by occupation: farmer, baker, smith, noble (the rest are commoners) */
const SHARE=[[.9,0,0,0],[.82,0,.03,.02],[.8,.01,.04,.02],[.72,.03,.04,.03],[.82,.02,.03,.03],[.74,.03,.04,.03],[.66,.04,.05,.03],[.6,.05,.05,.03],[.4,.05,.06,.02],[.1,.03,.05,.01],[.05,.02,.03,.01],[.03,.02,.02,.01]];

/* occupations a player can place; each becomes a kind of soldier */
const PROF={
 farmer:{n:'Farmer',unit:'brig',col:'#8a7a3a'},
 baker:{n:'Baker',unit:'archer',col:'#e9e2d0'},
 smith:{n:'Blacksmith',unit:'knight',col:'#5a5d66'},
 noble:{n:'Nobleman',unit:'cav',col:'#7a2f8f'},
 common:{n:'Commoner',unit:'inf',col:'#4f7f9f'}};
/* hp and atk are never shown to the player */
const UNITS={
 knight:{n:'Knights',hp:3,atk:1.6,from:'blacksmiths'},
 archer:{n:'Archers',hp:1,atk:1.3,from:'bakers'},
 cav:{n:'Cavalry',hp:2.4,atk:1.8,from:'noblemen'},
 inf:{n:'Foot soldiers',hp:1.6,atk:1,from:'commoners'},
 brig:{n:'Brigands',hp:1,atk:.7,from:'farmers'},
 bear:{n:'Bears',hp:6,atk:3.6,beast:1,spd:1.6},
 lion:{n:'Lions',hp:4.8,atk:3,beast:1,spd:2.6},
 tiger:{n:'Tigers',hp:5.4,atk:3.3,beast:1,spd:2.6},
 wolf:{n:'Wolves',hp:3.1,atk:1.9,beast:1,spd:3},
 puma:{n:'Pumas',hp:4.2,atk:2.7,beast:1,spd:3},
 eagle:{n:'Eagles',hp:3.4,atk:2.1,beast:1,spd:4},
 croc:{n:'Crocodiles',hp:3.8,atk:2.4,beast:1,spd:1.2},
 /* added Jan 2027: more wild animals. Every animal stays stronger than every soldier */
 elephant:{n:'Elephants',hp:7,atk:4,beast:1,spd:1.8},
 boar:{n:'Boars',hp:3.6,atk:2.2,beast:1,spd:2.4},
 snake:{n:'Snakes',hp:3,atk:1.85,beast:1,spd:1.4},
 /* fighters that are placed by hand and join the nearest army. A giant is worth ten men: it fights ten duels' worth and takes ten defeats to bring down */
 giant:{n:'Giants',hp:16,atk:10,worth:10,keep:1},
 elf:{n:'Elf archers',hp:1.4,atk:2.2,keep:1},
 spear:{n:'Spearmen',hp:2.2,atk:1.2},
 siege:{n:'Siege engineers',hp:1.2,atk:2.6}};
const BEASTS=['bear','lion','tiger','wolf','puma','eagle','croc','elephant','boar','snake'];
/* how many arrive with one click */
const JOIN={giant:{n:1,one:'A giant',col:'#a8825a'},elf:{n:5,one:'Five elf archers',col:'#3f9a5a'},spear:{n:10,one:'Ten spearmen',col:'#b9c2ca'},siege:{n:3,one:'Three siege engineers',col:'#8a5a2a'}};
/* townspeople with jobs: each one placed in a town changes how that town fares */
const JOBS={healer:{n:'Healer',pl:'healers',col:'#f3f3ee',tip:'Each healer cuts the deaths from any plague in the town by a tenth, up to six tenths.'},
 merchant:{n:'Merchant',pl:'merchants',col:'#b0449a',tip:'Each merchant adds trade worth a twentieth of the kingdom\'s income, up to half.'},
 scholar:{n:'Scholar',pl:'scholars',col:'#3a66c9',tip:'Each scholar takes ten years off the hundred years of peace an age asks for, down to fifty.'}};
/* what each kind of soldier was historically called, era by era */
const UNAME={
 knight:['Champions','Bronze-clad champions','Mailed warriors','Legionaries','Huscarls','Knights','Men-at-arms','Grenadiers','Guards','Armoured troops','Armoured troops','Exo-infantry'],
 archer:['Slingers','Archers','Archers','Archers','Bowmen','Longbowmen','Arquebusiers','Musketeers','Riflemen','Artillery','Missile troops','Drone crews'],
 cav:['Runners','Charioteers','Horsemen','Cavalry','Mounted retainers','Mounted knights','Lancers','Dragoons','Hussars','Tank crews','Air cavalry','Hover cavalry'],
 inf:['Spearmen','Spearmen','Spearmen','Hoplites','Shield-wall levy','Levy spearmen','Pikemen','Line infantry','Infantry','Infantry','Infantry','Infantry'],
 brig:['Brigands','Brigands','Brigands','Brigands','Brigands','Brigands','Brigands','Brigands','Irregulars','Partisans','Partisans','Partisans']};

/* y: yield factor, era: first era the crop is grown in Europe, c: ripe colour, g: growing colour */
const CROPS=[
 {id:'emmer',n:'Emmer wheat',y:1,era:0,c:'#d8c06a',g:'#8fb04f',note:'One of the first cereals farmed in Europe.'},
 {id:'barley',n:'Barley',y:1,era:0,c:'#e2d08a',g:'#9dbb5a',note:'Hardy; also brewed into ale.'},
 {id:'peas',n:'Peas and lentils',y:.85,era:0,c:'#9fae58',g:'#6fa04a',note:'Pulses restore the soil for the next cereal crop.'},
 {id:'rye',n:'Rye',y:.92,era:2,c:'#c9b98a',g:'#86a657',note:'Grows on poor, cold soils where wheat fails.'},
 {id:'oats',n:'Oats',y:.88,era:2,c:'#d6c49a',g:'#93b060',note:'Feeds horses as well as people.'},
 {id:'wheat',n:'Bread wheat',y:1.15,era:3,c:'#e0c060',g:'#8cb04c',note:'The staple of Roman and later Europe.'},
 {id:'grapes',n:'Vineyards',y:.7,era:3,c:'#6d5a8f',g:'#5f8f4a',note:'Low in calories but valuable in trade.',cash:1},
 {id:'olives',n:'Olive groves',y:.7,era:3,c:'#8a9a6a',g:'#7a8f60',note:'Oil for food, light and trade.',cash:1},
 {id:'turnips',n:'Turnips and cabbage',y:.95,era:4,c:'#5f8a4a',g:'#4f7f45',note:'Winter food for people and livestock.'},
 {id:'potato',n:'Potatoes',y:1.6,era:6,c:'#4f7a40',g:'#4a7a3f',note:'From the Americas after 1500; several times the calories per field.'},
 {id:'maize',n:'Maize',y:1.4,era:6,c:'#b9b04a',g:'#5f9a40',note:'From the Americas after 1500.'},
 {id:'beet',n:'Sugar beet',y:1.2,era:8,c:'#6a8f50',g:'#5a8a48',note:'An industrial-era crop.'}];

/* forms of government. mon: hereditary ruler. tx/gr/ar: tax, growth and army multipliers. ag: readiness to start wars */
const GOV={
 band:{n:'Tribal band',lead:['Elder','Elder'],mon:0,tx:1,gr:1,ar:1,ag:.3,d:'Elders decide in council. No one rules by right of birth, and there is little surplus to fight over.'},
 chiefdom:{n:'Chiefdom',lead:['Chieftain','Chieftainess'],mon:1,tx:1,gr:1,ar:1.05,ag:.5,d:'A hereditary chief collects grain and metal and hands them out again to keep followers loyal.'},
 palace:{n:'Palace kingdom',lead:['King','Queen'],mon:1,tx:1.15,gr:1,ar:1,ag:.5,d:'Scribes in the palace record every flock and field. The king owns the storehouses and the bronze.'},
 tribalk:{n:'Tribal kingdom',lead:['King','Queen'],mon:1,tx:1,gr:1,ar:1.1,ag:.7,d:'A warrior-king rules with the consent of armed freemen, who can and do replace weak kings.'},
 oligarchy:{n:'Aristocratic oligarchy',lead:['First Archon','First Archon'],mon:0,tx:1.05,gr:1,ar:1,ag:.5,d:'A council of landowning families governs. Office is shared among the few who are born to it.'},
 kingdom:{n:'Kingdom',lead:['King','Queen'],mon:1,tx:1.05,gr:1,ar:1.05,ag:.6,d:'A king rules through appointed officials and a paid army, with cities keeping their own councils.'},
 democracy:{n:'Citizen democracy',lead:['Strategos','Strategos'],mon:0,tx:1,gr:1.05,ar:1,ag:.45,d:'Free male citizens vote in the assembly. Women, slaves and foreigners, most of the residents, have no vote.'},
 republic:{n:'Republic',lead:['Consul','Consul'],mon:0,tx:1.1,gr:1,ar:1.1,ag:.6,d:'Elected magistrates and a senate share power. Offices rotate so that no one man can hold them for long.'},
 sorcery:{n:"Sorcerer's dominion",lead:['Sorcerer-King','Sorcerer-Queen'],mon:1,tx:.9,gr:.95,ar:1.1,ag:1.3,d:'A sorcerer who took the town with his beasts rules it alone; people obey out of fear of what waits in the woods.'},
 empire:{n:'Empire',lead:['Emperor','Empress'],mon:1,tx:1.15,gr:.98,ar:1.15,ag:.8,d:'One ruler governs many conquered peoples through governors, taxes and garrisons.'},
 warband:{n:'Successor kingdom',lead:['King','Queen'],mon:1,tx:.9,gr:.98,ar:1.05,ag:.7,d:'A warlord-king rewards his followers with land. Law is personal and local, and little is written down.'},
 theocracy:{n:'Prince-bishopric',lead:['Prince-Bishop','Prince-Bishop'],mon:0,tx:1,gr:1,ar:.9,ag:.3,d:'A bishop rules as both spiritual and worldly lord, chosen by the clergy and not by birth.'},
 feudal:{n:'Feudal monarchy',lead:['King','Queen'],mon:1,tx:.95,gr:1,ar:1.1,ag:.6,d:'The king is first among lords. Vassals hold land in return for military service, and can refuse a weak king.'},
 merchant:{n:'Merchant republic',lead:['Doge','Dogaressa'],mon:0,tx:1.25,gr:1.03,ar:.95,ag:.35,d:'A council of rich trading families elects a doge for life. Commerce, not land, sets policy.'},
 centralm:{n:'Centralised monarchy',lead:['King','Queen'],mon:1,tx:1.15,gr:1,ar:1.1,ag:.6,d:'The crown builds royal courts and a paid army, drawing power away from the great lords.'},
 absolute:{n:'Absolute monarchy',lead:['King','Queen'],mon:1,tx:1.2,gr:1,ar:1.15,ag:.7,d:'The monarch rules without a parliament. Ministers and a standing army answer to the crown alone.'},
 constitutional:{n:'Constitutional monarchy',lead:['King','Queen'],mon:1,tx:1.15,gr:1.04,ar:1,ag:.4,d:'A parliament holds the purse. The monarch reigns but, more and more, does not rule.'},
 republic2:{n:'Republic',lead:['President','President'],mon:0,tx:1.1,gr:1.03,ar:1.05,ag:.5,d:'The monarchy is gone. Sovereignty belongs to the citizens, who elect an assembly and a president.'},
 empire2:{n:'Imperial monarchy',lead:['Emperor','Empress'],mon:1,tx:1.2,gr:1,ar:1.15,ag:.8,d:'An emperor rules a multi-national state held together by railways, bureaucracy and the army.'},
 parliamentary:{n:'Parliamentary democracy',lead:['Prime Minister','Prime Minister'],mon:0,tx:1.15,gr:1.04,ar:1,ag:.25,d:'All adults vote. Governments rise and fall by election and are bound by courts and a free press.'},
 dictatorship:{n:'Fascist dictatorship',lead:['Leader','Leader'],mon:0,tx:1.1,gr:.97,ar:1.25,ag:.9,d:'One party and one leader hold all power in the name of the nation. Opposition is banned and the economy serves the army.'},
 communist:{n:'Communist state',lead:['General Secretary','General Secretary'],mon:0,tx:1.22,gr:1.0,ar:1.2,ag:.55,d:'The party takes the land and the factories and plans the whole economy. Heavy industry and schooling rise fast; dissent is forbidden and the shops are often empty.'},
 socialdem:{n:'Social democracy',lead:['Prime Minister','Prime Minister'],mon:0,tx:1.25,gr:1.06,ar:.85,ag:.12,d:'Free elections with high taxes that pay for schools, medicine and pensions for all. Unions and employers bargain; armies are kept small.'},
 technocracy:{n:'Technocracy',lead:['First Director','First Director'],mon:0,tx:1.2,gr:1.03,ar:.9,ag:.15,d:'Appointed experts and their machines run the state by measurement. It is efficient and calm, and almost no one is asked for a vote.'},
 federal:{n:'Federal republic',lead:['President','President'],mon:0,tx:1.15,gr:1.04,ar:1,ag:.2,d:'Power is divided between a central government and self-governing regions under a written constitution.'},
 union:{n:'Continental union',lead:['Chancellor','Chancellor'],mon:0,tx:1.2,gr:1.03,ar:1,ag:.1,d:'Formerly rival states pool sovereignty in shared institutions and settle disputes in court, not on the battlefield.'}};

/* ruler names follow the European era the realm has reached */
const MN=[
 ['Taran','Belu','Orun','Kael','Druso','Hadur','Mennos','Arko','Vindo','Segu'],
 ['Atreus','Nestor','Idomen','Minos','Belenos','Taranis','Ekhelaos','Aigeus','Orestes','Kreon'],
 ['Brennus','Ambiorix','Dumnorix','Caratacus','Cassivellaunus','Orgetorix','Commius','Togodumnus','Diviciacus'],
 ['Marcus','Lucius','Gaius','Titus','Hadrian','Trajan','Aurelius','Pericles','Leonidas','Alexander','Quintus','Demetrios'],
 ['Clovis','Theodoric','Pepin','Alfred','Æthelstan','Lothar','Otto','Offa','Charles','Alaric','Sigebert'],
 ['Henry','Louis','Philip','Richard','Frederick','Edward','Baldwin','William','Alfonso','Conrad','Stephen'],
 ['Lorenzo','Francis','Ferdinand','Maximilian','Charles','Henry','Sigismund','Cosimo','Matthias'],
 ['Louis','Frederick','George','Joseph','Gustav','Peter','Leopold','Augustus','Christian'],
 ['William','Franz','Victor','Leopold','Alexander','Oscar','Christian','Ludwig','Umberto'],
 ['George','Edward','Albert','Olav','Baudouin','Gustaf','Frederik','Konrad','Willy'],
 ['Felipe','Willem','Harald','Carl','Charles','Philippe','Helmut','Mario'],
 ['William','Haakon','Christian','George','Frederik','Henri','Aurel','Lukas']];
const FN=[
 ['Ana','Brigha','Nerta','Eriu','Danu','Suli','Mata','Sena'],
 ['Arete','Phaedra','Europa','Ariadne','Klymene','Aithra','Danaë','Iokaste'],
 ['Boudica','Cartimandua','Onomaris','Chiomara','Camma','Veleda','Teuta'],
 ['Livia','Julia','Octavia','Cornelia','Helena','Faustina','Agrippina','Aspasia','Zenobia'],
 ['Clotilde','Bertha','Brunhilda','Fredegund','Æthelflæd','Theodelinda','Hildegard','Radegund'],
 ['Eleanor','Matilda','Blanche','Isabella','Constance','Margaret','Adelaide','Melisende'],
 ['Isabella','Catherine','Elizabeth','Anne','Lucrezia','Mary','Joanna','Caterina'],
 ['Maria Theresa','Catherine','Charlotte','Sophia','Caroline','Christina','Anna'],
 ['Victoria','Eugénie','Louise','Alexandra','Augusta','Elisabeth','Wilhelmina'],
 ['Elizabeth','Juliana','Astrid','Margrethe','Beatrix','Silvia','Sofia','Golda'],
 ['Letizia','Máxima','Mathilde','Victoria','Mary','Sonja','Angela','Ursula'],
 ['Leonor','Amalia','Ingrid','Estelle','Elisabeth','Charlotte','Mira']];
/* place and civilisation names: obscure real names from five ancient cultures */
const CULT=[
 {n:'Old English',k:['Hwicce','Magonsæte','Gewisse','Deira','Bernicia','Wreocensæte','Pecsæte','Gyrwas','Hæstingas','Meonwara','Tomsæte','Wihtwara','Lindisfaras','Hrype'],
  t:['Eoforwic','Hamtun','Wintanceaster','Bebbanburh','Streanæshalch','Medeshamstede','Dommoc','Rendlæsham','Gipeswic','Tomtun','Legaceaster','Searobyrg','Dorcic','Hreopandun','Glæstingaburh','Æscesdun','Mældun','Brunanburh','Ethandun','Hagustaldesham','Bancornaburg','Wiltun','Scireburne','Cissanceaster','Hrofesceaster','Theodford','Snotingaham','Deoraby','Wigraceaster','Bathanceaster']},
 {n:'Roman',k:['Noricum','Raetia','Moesia','Pannonia','Picenum','Samnium','Liguria','Bruttium','Lucania','Baetica','Lusitania','Belgica','Dalmatia','Venetia'],
  t:['Vindolanda','Segontium','Durovernum','Calleva','Isurium','Corinium','Ratae','Viroconium','Luguvalium','Aquincum','Carnuntum','Noviomagus','Durocortorum','Arelate','Nemausus','Italica','Tarraco','Sirmium','Naissus','Tomis','Aquileia','Volsinii','Praeneste','Verulamium','Glevum','Vesontio','Augustodunum','Bononia','Salona','Emona']},
 {n:'Greek',k:['Phokis','Lokris','Aitolia','Akarnania','Arkadia','Messenia','Thesprotia','Molossia','Chaonia','Phthiotis','Doris','Euboia','Elis','Achaia'],
  t:['Orchomenos','Tiryns','Pylos','Amyklai','Gortyn','Phaistos','Eretria','Chalkis','Megara','Sikyon','Phlius','Tegea','Mantineia','Naupaktos','Ambrakia','Dodona','Pherai','Larisa','Abdera','Maroneia','Olynthos','Potidaia','Priene','Kolophon','Knidos','Kyrene','Troizen','Epidauros','Thespiai','Plataiai']},
 {n:'Assyrian',k:['Hanigalbat','Subartu','Nairi','Zamua','Katmuhu','Laqe','Suhu','Bit-Adini','Bit-Bahiani','Bit-Zamani','Musasir','Mat-Ashur','Arrapha','Kummuh'],
  t:['Kalhu','Dur-Sharrukin','Arbela','Kar-Tukulti-Ninurta','Tushhan','Harran','Guzana','Til-Barsip','Imgur-Enlil','Nasibina','Shibaniba','Tarbisu','Ekallatum','Kilizu','Dur-Katlimmu','Hadatu','Nemed-Ishtar','Shadikanni','Kar-Shalmaneser','Kullania','Tille','Ashur','Apqu','Kurbail','Talmusa','Isana','Halzi','Rasappa','Sinabu','Tidu']},
 {n:'Sumerian',k:['Ki-engir','Lagash','Umma','Kish','Akshak','Hamazi','Awan','Gu-Edin','Dilmun','Magan','Aratta','Shubur','Kalam','Adab'],
  t:['Eridu','Girsu','Shuruppak','Bad-tibira','Larsa','Nippur','Isin','Larak','Zabalam','Kuara','Der','Eshnunna','Marad','Kisurra','Dilbat','Borsippa','Kutha','Sippar','Nina','Kesh','Urukug','Tutub','Mashkan-shapir','Abu Salabikh','Lagaba','Karkar','Pazurish-Dagan','Umm al-Aqarib','Ur-Kasdim','Bad-Mada']}];
const KCOL=['#d94f4f','#4f8fd9','#e0b23a','#8d5fd3','#3fb58a','#e07f3a','#d95fa8','#5fc6d9','#9aa23a','#b0705a','#6f7fd9','#c9c04a','#4fa85f','#d97a9a'];
/* what a ruler cares about; shapes how the realm's government changes */
const LEAN={
 crown:{n:'Strengthens the crown',d:'wants power gathered in royal hands'},
 nobles:{n:'Friend of the great families',d:'rules by bargaining with landowners'},
 reform:{n:'Reformer',d:'willing to share power with towns and assemblies'},
 faith:{n:'Devout',d:'leans on the priesthood and its learning'}};
const TRAITS=['raised in the saddle','patient and watchful','generous to a fault','quick to anger','a lover of books','shrewd with coin','beloved in the villages','feared at court','a veteran of border raids','pious and austere','curious about distant lands','fond of feasts','a careful judge','restless and ambitious'];
if(typeof module!=='undefined')module.exports={};

/* Plagues. m = share of a people with no defences that dies in one outbreak; dur = years an outbreak lasts in one town; sp = chance a year of reaching each town in range;
   vac / cure = the age (index) in which vaccination or effective treatment arrives; gone = age in which it is eradicated; crowd / water / war / marsh say what feeds it. */
const PLAGUES=[
 {id:'smallpox',n:'Smallpox',ag:'variola virus',m:.30,dur:3,sp:.5,vac:7,gone:10,crowd:1,col:'#c0563a',note:'Airborne and disfiguring. Kills about three in ten of the unprotected; survivors are immune for life. Vaccination begins with Jenner in 1796 and the disease is eradicated in 1980.'},
 {id:'plague',n:'Bubonic plague',ag:'Yersinia pestis',m:.40,dur:4,sp:.45,cure:9,crowd:1,col:'#3a2f3a',note:'Carried by rat fleas along trade routes. The Black Death of 1347–51 killed a third or more of Europe. Antibiotics cure it from the 1940s.'},
 {id:'cholera',n:'Cholera',ag:'Vibrio cholerae',m:.14,dur:2,sp:.35,cure:8,water:1,crowd:1,col:'#6f8a4a',note:'Spread by fouled drinking water; kills by dehydration within days. Clean water and sewers, after John Snow in 1854, end it in cities that build them.'},
 {id:'measles',n:'Measles',ag:'measles morbillivirus',m:.10,dur:2,sp:.7,vac:9,crowd:1,col:'#b9584f',note:'The most contagious of all. Mild where it is a childhood disease, but it killed a fifth or more of island peoples meeting it for the first time. Vaccine from 1963.'},
 {id:'flu',n:'Pandemic influenza',ag:'influenza A virus',m:.04,dur:1.5,sp:.9,vac:10,col:'#7d93a8',note:'Sweeps the whole world in a year or two, as in 1918. It kills few of those it infects but infects nearly everyone, and no age before the modern one has any defence.'},
 {id:'typhus',n:'Typhus',ag:'Rickettsia prowazekii',m:.15,dur:3,sp:.3,cure:9,war:1,crowd:1,col:'#7a5a3a',note:'Carried by body lice. It follows armies, sieges and famine, and has killed more soldiers than battle. Insecticides and antibiotics end it in the 1940s.'},
 {id:'malaria',n:'Malaria',ag:'Plasmodium parasites',m:.08,dur:12,sp:.15,cure:9,marsh:1,col:'#4f8f7a',note:'Carried by mosquitoes that breed in marsh and standing water, so it needs wet ground nearby. It lingers for years, sapping a people more than slaughtering them.'},
 {id:'tb',n:'Tuberculosis',ag:'Mycobacterium tuberculosis',m:.09,dur:25,sp:.25,cure:9,crowd:1,col:'#8a8a8a',note:'The slow "white plague" of crowded towns. It kills over decades and was the leading cause of death in industrial cities until streptomycin in 1944.'}];
/* how exposed a people is by age: no medicine and no idea of contagion at first; quarantine from the late Middle Ages; germ theory and public health in the Industrial Age */
const SUSC=[1,.97,.94,.9,.92,.88,.8,.65,.45,.2,.1,.05];
const MODN=['Port Harlan','New Aldwick','Kingsport','Fairmont','Riverton','Ashford Park','Lakeview','Millbrook','Westhaven','Northgate','Eastfield','Stanton','Clarendon','Harborview','Glenmore','Maplewood','Brighton Heights','Union City','Victoria Junction','Centralia','Newport','Springvale','Oakridge','Summit','Garden City','Steelton','Coalbrook','Irongate','Millhaven','Queensbridge','Jefferson','Albertville','Midland','Bayside','Grand Junction','Parkhurst'];
const FUTN=['Nova Arcadia','Helios Station','Arcology Nine','Tharsis','Lumen','Cygnus Reach','New Meridian','Aurora Prime','Vantage','Zenith','Halcyon','Elysium Deck','Orbital Gate','Solace','Kepler Landing','Axiom','Neon Harbor','Tessera','Photon Bay','Synapse','Quanta','Astra','Verdant Spire','Cloudreach','Parallax','Eos','Novum','Sector Twelve','Lagrange','Meridian Ring','Heliopause','Arcadia Two','Singularity Bay','Biodome Seven','Stratos','Lux Aeterna'];

/* ---- shorter names: nothing over three syllables, with extra short names so no list runs thin ---- */
function sylCount(n){return n.split(/[\s-]+/).reduce((s,w)=>{w=w.toLowerCase().replace(/æ/g,'a').replace(/[^a-zà-ÿ]/g,'');const m=w.replace(/e$/,'').match(/[aeiouyà-ÿ]+/g);return s+(m?m.length:1)+(w.match(/ia|io|eo|ua|iu|oa|ae(?!$)|uo/g)||[]).length},0)}
function shortNames(list,extra){const out=[];for(const n of list.concat(extra||[]))if(sylCount(n)<=3&&!n.split(/[\s-]+/).some(w=>w.length>10)&&!out.includes(n))out.push(n);list.length=0;for(const n of out)list.push(n);return list}
{const X={'Old English':{k:['Elmet','Lindsey','Cantware','Wilsæte','Dornsæte'],t:['Hamtun','Wiltun','Dunholm','Ripum','Bathum','Dofras','Sandwic','Fearnham','Wicham','Stanford','Hertford','Lundene','Wyrtun','Stanwic','Brycgstow']},
 'Roman':{k:['Latium','Umbria','Thracia','Dacia','Histria','Sabinum','Rhaetia','Gallia'],t:['Ostia','Capua','Nola','Cumae','Veii','Pisae','Luca','Parma','Tibur','Ardea','Antium','Cales','Sutrium','Verona','Mutina']},
 'Greek':{k:['Epeiros','Argolis','Megaris','Lydia','Karia','Mysia','Phrygia'],t:['Tegea','Sikyon','Argos','Pylos','Thebai','Pherai','Delphoi','Chalkis','Kyme','Tiryns','Gortyn','Knidos','Samos']},
 'Assyrian':{k:['Urartu','Hatti','Tabal','Gurgum','Shubria','Unqi','Gilzan'],t:['Nimrud','Imgur','Zamahu','Halahhu','Isana','Kurbail','Tidu','Sinabu','Dur-Ashur','Tabite','Rasappa']},
 'Sumerian':{k:[],t:[]}};
 for(const c of CULT){const x=X[c.n]||{};for(const key of Object.keys(c))if(Array.isArray(c[key]))shortNames(c[key],x[key])}
 shortNames(MODN);shortNames(FUTN,['Helix','Vega','Altair','Zephyr','Ionis','Kairos','Solara','Xenon','Polaris','Vertex','Nimbus','Aether','Orion Bay','Nova Port','Lyra']);
 const MX={2:['Bran','Catu','Lugus','Segovax','Tasgos','Vercas','Cunos','Mandu','Ambio'],3:['Marcus','Gaius','Lucius','Titus']},FX={1:['Leda','Kirke','Thetis','Alke'],2:['Brigit','Epona','Senna','Vindia','Katu'],3:['Flavia','Claudia','Drusa','Tullia','Marcia'],6:['Isabel','Anne','Mary','Lucia'],8:['Marie','Louise','Emma','Anna']};
 MN.forEach((a,i)=>shortNames(a,MX[i]));FN.forEach((a,i)=>shortNames(a,FX[i]))}

/* ---- how modern systems of government perform (from the Enlightenment on) ----
   eco: yearly output compared with an average system; wel: how fast people's numbers grow (health, housing, confidence);
   eq and fre: equality and freedom, out of 5; then what tends to go wrong with each. Drawn from the broad record of the last two centuries. */
const GSYS={
 absolute:{eco:.9,wel:.95,eq:1,fre:1,good:'Orders are obeyed quickly.',bad:'Trade and new ideas are held back to protect the court.'},
 constitutional:{eco:1.05,wel:1.02,eq:2,fre:3,good:'Laws bind even the crown, so people dare to invest.',bad:'Change comes slowly.'},
 republic2:{eco:1.12,wel:1.03,eq:2,fre:4,crash:.8,good:'Free markets and free speech reward invention.',bad:'Wealth gathers in few hands, and markets crash from time to time.'},
 empire2:{eco:1.1,wel:1,eq:1,fre:2,good:'Colonies send home raw materials and buy its goods.',bad:'It depends on lands that did not choose to be ruled.'},
 parliamentary:{eco:1.2,wel:1.05,eq:3,fre:5,crash:.78,good:'Democratic capitalism: competition, private business and votes. The fastest growth and the most invention over the long run.',bad:'Booms end in crashes, and the gap between rich and poor can be wide.'},
 socialdem:{eco:1.13,wel:1.14,eq:4,fre:5,crash:.9,good:'Markets, plus taxes that pay for schools, health and security. People live long and crashes hurt less.',bad:'High taxes; growth a little slower than the freest markets.'},
 communist:{eco:1,wel:1,eq:5,fre:1,good:'The state owns everything and can build heavy industry very fast. Few are very rich or very poor.',bad:'With no prices or competition, planners cannot tell what people need. After a generation, shortages and stagnation set in.'},
 dictatorship:{eco:1,wel:.97,eq:2,fre:0,good:'Everything is thrown into arms and great works at first.',bad:'It lives on war and fear, and seldom outlasts its leader.'},
 federal:{eco:1.15,wel:1.05,eq:3,fre:5,crash:.85,good:'Regions try different laws and copy what works.',bad:'Regions quarrel and decisions are slow.'},
 union:{eco:1.2,wel:1.06,eq:4,fre:5,crash:.88,good:'Nations share one market and stop fighting each other.',bad:'Members argue over who pays and who decides.'},
 technocracy:{eco:1.24,wel:1.04,eq:3,fre:3,good:'Experts plan with good data, and things run well.',bad:'People who are never asked stop trusting those who decide for them.'}};
