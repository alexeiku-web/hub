'use strict';
/* ===== The Great Sea — drawing: terrain, water, buildings, people, animals, battles ===== */
const $=id=>document.getElementById(id);
const lc=$('land'),ctx=lc.getContext('2d'),wc=$('water');
let vw=0,vh=0,dpr=1,time=0;
const cam={x:0,y:0,s:8},MAXZ=170;
const minZ=()=>Math.max(vw/W,vh/H);
function clampCam(){cam.s=clamp(cam.s,minZ(),MAXZ);cam.x=clamp(cam.x,0,W-vw/cam.s);cam.y=clamp(cam.y,0,H-vh/cam.s)}
function resize(){vw=innerWidth;vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);lc.width=vw*dpr;lc.height=vh*dpr;wc.width=vw;wc.height=vh;clampCam()}
function zoomAt(sx,sy,f){const wx=cam.x+sx/cam.s,wy=cam.y+sy/cam.s;cam.s=clamp(cam.s*f,minZ(),MAXZ);cam.x=wx-sx/cam.s;cam.y=wy-sy/cam.s;clampCam()}

/* ---------- terrain shading, written in tile coordinates so it works at any resolution ---------- */
const sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function eAt(u,v){const fx0=u-.5,fy0=v-.5,ix=Math.floor(fx0),iy=Math.floor(fy0),fx=fx0-ix,fy=fy0-iy,xa=clamp(ix,0,W-1),xb=clamp(ix+1,0,W-1),ya=clamp(iy,0,H-1),yb=clamp(iy+1,0,H-1);
 return (elevS[ya*W+xa]*(1-fx)+elevS[ya*W+xb]*fx)*(1-fy)+(elevS[yb*W+xa]*(1-fx)+elevS[yb*W+xb]*fx)*fy}
const _ix=[0,0,0,0],_wt=[0,0,0,0];
/* photographs of real ground, supplied as textures; they add detail to the close-up map */
const TEX={};
['forest','rock','sand','snow','grass','dune','slate','meadow'].forEach(n=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.drawImage(im,0,0,128,128);const d=g.getImageData(0,0,128,128).data;let a=0,b=0,q=0;for(let i=0;i<d.length;i+=4){a+=d[i];b+=d[i+1];q+=d[i+2]}const m=d.length/4;TEX[n]={d,mr:a/m,mg:b/m,mb:q/m};if(typeof chunks!=='undefined')chunks.clear()}catch(e){}};im.src='img/tex-'+n+'.jpg'});
/* several photographs for each kind of ground; two slow noises pick which one a place shows, so regions differ.
   grass: 1-4 lush, 5-8 wildflower meadow, 9-12 grazed pasture. hill: 1-4 green hills, 5-8 heather moor. */
const TEXV={alp:[],gran:[],leaf:[],pine:[],grass:[],hill:[],desert:[],tundra:[]},TEXN={alp:4,gran:4,leaf:4,pine:4,grass:12,hill:8,desert:8,tundra:8};
/* per set: k kinds of p photographs each, sc pixels of photograph per map square, m strength of the detail, ab how much of the photograph's own colour each kind keeps, o noise offset.
   desert: 1-4 dunes, 5-8 stony red ground. tundra: 1-4 moss, lichen and snow patches, 5-8 frost-shattered rock */
const TEXC={alp:{k:2,p:2,sc:42,m:.62,o:3},gran:{k:2,p:2,sc:42,m:.72,o:41},leaf:{k:2,p:2,sc:51.2,m:.68,o:46},pine:{k:2,p:2,sc:51.2,m:.68,o:52},grass:{k:3,p:4,sc:25.6,m:.6,o:23},hill:{k:2,p:4,sc:42,m:.68,ab:[0,.6],o:69},desert:{k:2,p:4,sc:36,m:.6,ab:[.35,.5],o:115},tundra:{k:2,p:4,sc:36,m:.55,ab:[.5,.5],o:161}};
const _ac=new Float64Array(8);
function vsamp(T,q,w,ab){if(!T||w<=0)return;const d=T.d;_ac[0]+=d[q]/T.mr*w;_ac[1]+=d[q+1]/T.mg*w;_ac[2]+=d[q+2]/T.mb*w;_ac[3]+=w;if(ab>0){const a=w*ab;_ac[4]+=d[q]*a;_ac[5]+=d[q+1]*a;_ac[6]+=d[q+2]*a;_ac[7]+=a}}
for(const n in TEXV)for(let i=0;i<TEXN[n];i++){const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.drawImage(im,0,0,256,256);const d=g.getImageData(0,0,256,256).data;let a=0,b=0,q=0;for(let j=0;j<d.length;j+=4){a+=d[j];b+=d[j+1];q+=d[j+2]}const m=d.length/4;TEXV[n][i]={d,mr:a/m,mg:b/m,mb:q/m};if(typeof chunks!=='undefined')chunks.clear()}catch(e){}};im.src='img/tex-'+n+'-'+(i+1)+'.jpg'}
/* sheets that hold many cut-out pictures in one file. ATLR lists where each picture sits: name -> [sheet, x, y, width, height].
   aset() hands back stand-ins straight away; each fills with its picture when its sheet arrives, and then behaves like a loaded image */
const ATLR={"fa2-1":["atl-e2",0,0,152,300],"fa2-2":["atl-e2",154,0,102,300],"fa2-3":["atl-e2",258,0,117,300],"fa2-4":["atl-e2",377,0,111,300],"bk2-1":["atl-e2",0,302,121,300],"bk2-2":["atl-e2",123,302,112,300],"bk2-3":["atl-e2",237,302,98,300],"bk2-4":["atl-e2",337,302,102,300],"sm2-1":["atl-e2",0,604,160,300],"sm2-2":["atl-e2",162,604,136,300],"sm2-3":["atl-e2",300,604,135,300],"sm2-4":["atl-e2",437,604,142,300],"nb2-1":["atl-e2",0,906,118,300],"nb2-2":["atl-e2",120,906,141,300],"nb2-3":["atl-e2",263,906,126,300],"nb2-4":["atl-e2",391,906,138,300],"k2-1":["atl-e2",0,1208,275,300],"k2-2":["atl-e2",277,1208,247,300],"k2-3":["atl-e2",526,1208,262,300],"k2-4":["atl-e2",790,1208,303,300],"a2-1":["atl-e2",0,1510,158,300],"a2-2":["atl-e2",160,1510,130,300],"a2-3":["atl-e2",292,1510,151,300],"a2-4":["atl-e2",445,1510,216,300],"i2-1":["atl-e2",0,1812,211,300],"i2-2":["atl-e2",213,1812,297,300],"i2-3":["atl-e2",512,1812,217,300],"i2-4":["atl-e2",731,1812,288,300],"c2-1":["atl-e2",0,2114,196,285],"c2-2":["atl-e2",198,2114,253,261],"c2-3":["atl-e2",453,2114,292,270],"c2-4":["atl-e2",747,2114,202,300],"fa3-1":["atl-e3",0,0,119,300],"fa3-2":["atl-e3",121,0,107,300],"fa3-3":["atl-e3",230,0,119,300],"fa3-4":["atl-e3",351,0,102,300],"bk3-1":["atl-e3",0,302,160,300],"bk3-2":["atl-e3",162,302,143,300],"bk3-3":["atl-e3",307,302,127,300],"bk3-4":["atl-e3",436,302,141,300],"sm3-1":["atl-e3",0,604,131,300],"sm3-2":["atl-e3",133,604,128,300],"sm3-3":["atl-e3",263,604,124,300],"sm3-4":["atl-e3",389,604,137,300],"nb3-1":["atl-e3",0,906,103,300],"nb3-2":["atl-e3",105,906,104,300],"nb3-3":["atl-e3",211,906,118,300],"nb3-4":["atl-e3",331,906,113,300],"k3-1":["atl-e3",0,1208,272,300],"k3-2":["atl-e3",274,1208,252,300],"k3-3":["atl-e3",528,1208,118,300],"k3-4":["atl-e3",648,1208,197,300],"a3-1":["atl-e3",0,1510,206,300],"a3-2":["atl-e3",208,1510,159,300],"a3-3":["atl-e3",369,1510,166,300],"a3-4":["atl-e3",537,1510,183,300],"i3-1":["atl-e3",0,1812,278,300],"i3-2":["atl-e3",280,1812,198,300],"i3-3":["atl-e3",480,1812,201,300],"i3-4":["atl-e3",683,1812,188,300],"c3-1":["atl-e3",0,2114,242,267],"c3-2":["atl-e3",244,2114,233,275],"c3-3":["atl-e3",479,2114,264,276],"c3-4":["atl-e3",745,2114,240,243],"fa4-1":["atl-e4",0,0,106,300],"fa4-2":["atl-e4",108,0,108,300],"fa4-3":["atl-e4",218,0,169,300],"fa4-4":["atl-e4",389,0,242,300],"bk4-1":["atl-e4",0,302,107,300],"bk4-2":["atl-e4",109,302,134,300],"bk4-3":["atl-e4",245,302,124,300],"bk4-4":["atl-e4",371,302,123,300],"sm4-1":["atl-e4",0,604,123,300],"sm4-2":["atl-e4",125,604,119,300],"sm4-3":["atl-e4",246,604,113,300],"sm4-4":["atl-e4",361,604,128,300],"nb4-1":["atl-e4",0,906,136,300],"nb4-2":["atl-e4",138,906,130,300],"nb4-3":["atl-e4",270,906,139,300],"nb4-4":["atl-e4",411,906,141,300],"k4-1":["atl-e4",0,1208,265,300],"k4-2":["atl-e4",267,1208,279,300],"k4-3":["atl-e4",548,1208,265,300],"k4-4":["atl-e4",815,1208,263,300],"a4-1":["atl-e4",0,1510,174,300],"a4-2":["atl-e4",176,1510,174,300],"a4-3":["atl-e4",352,1510,176,300],"a4-4":["atl-e4",530,1510,192,300],"i4-1":["atl-e4",0,1812,196,300],"i4-2":["atl-e4",198,1812,183,300],"i4-3":["atl-e4",383,1812,278,300],"i4-4":["atl-e4",663,1812,273,300],"c4-1":["atl-e4",0,2114,237,283],"c4-2":["atl-e4",239,2114,233,273],"c4-3":["atl-e4",474,2114,300,289],"c4-4":["atl-e4",776,2114,227,277],"fa5-1":["atl-e5",0,0,186,300],"fa5-2":["atl-e5",188,0,235,300],"fa5-3":["atl-e5",425,0,252,300],"fa5-4":["atl-e5",679,0,167,300],"bk5-1":["atl-e5",0,302,209,300],"bk5-2":["atl-e5",211,302,173,300],"bk5-3":["atl-e5",386,302,198,300],"bk5-4":["atl-e5",586,302,189,300],"sm5-1":["atl-e5",0,604,123,300],"sm5-2":["atl-e5",125,604,133,300],"sm5-3":["atl-e5",260,604,142,300],"sm5-4":["atl-e5",404,604,129,300],"nb5-1":["atl-e5",0,906,108,300],"nb5-2":["atl-e5",110,906,103,300],"nb5-3":["atl-e5",215,906,123,300],"nb5-4":["atl-e5",340,906,102,300],"k5-1":["atl-e5",0,1208,175,300],"k5-2":["atl-e5",177,1208,267,300],"k5-3":["atl-e5",446,1208,183,300],"k5-4":["atl-e5",631,1208,297,300],"a5-1":["atl-e5",0,1510,120,300],"a5-2":["atl-e5",122,1510,150,300],"a5-3":["atl-e5",274,1510,140,300],"a5-4":["atl-e5",416,1510,146,300],"i5-1":["atl-e5",0,1812,168,300],"i5-2":["atl-e5",170,1812,289,300],"i5-3":["atl-e5",461,1812,247,300],"i5-4":["atl-e5",710,1812,304,300],"c5-1":["atl-e5",0,2114,220,242],"c5-2":["atl-e5",222,2114,236,252],"c5-3":["atl-e5",460,2114,298,300],"c5-4":["atl-e5",760,2114,276,278],"fa6-1":["atl-e6",0,0,282,300],"fa6-2":["atl-e6",284,0,168,300],"fa6-3":["atl-e6",454,0,133,300],"fa6-4":["atl-e6",589,0,191,300],"bk6-1":["atl-e6",0,302,131,300],"bk6-2":["atl-e6",133,302,129,300],"bk6-3":["atl-e6",264,302,132,300],"bk6-4":["atl-e6",398,302,126,300],"sm6-1":["atl-e6",0,604,108,300],"sm6-2":["atl-e6",110,604,129,300],"sm6-3":["atl-e6",241,604,122,300],"sm6-4":["atl-e6",365,604,126,300],"nb6-1":["atl-e6",0,906,105,300],"nb6-2":["atl-e6",107,906,116,300],"nb6-3":["atl-e6",225,906,140,300],"nb6-4":["atl-e6",367,906,99,300],"k6-1":["atl-e6",0,1208,260,300],"k6-2":["atl-e6",262,1208,259,300],"k6-3":["atl-e6",523,1208,266,300],"k6-4":["atl-e6",791,1208,247,300],"a6-1":["atl-e6",0,1510,288,300],"a6-2":["atl-e6",290,1510,237,300],"a6-3":["atl-e6",529,1510,225,300],"a6-4":["atl-e6",756,1510,225,300],"i6-1":["atl-e6",0,1812,206,300],"i6-2":["atl-e6",208,1812,226,300],"i6-3":["atl-e6",436,1812,275,300],"i6-4":["atl-e6",713,1812,281,300],"c6-1":["atl-e6",0,2114,196,223],"c6-2":["atl-e6",198,2114,270,234],"c6-3":["atl-e6",470,2114,203,242],"c6-4":["atl-e6",675,2114,222,265],"fa7-1":["atl-e7",0,0,145,300],"fa7-2":["atl-e7",147,0,129,300],"fa7-3":["atl-e7",278,0,111,300],"fa7-4":["atl-e7",391,0,122,300],"bk7-1":["atl-e7",0,302,123,300],"bk7-2":["atl-e7",125,302,140,300],"bk7-3":["atl-e7",267,302,129,300],"bk7-4":["atl-e7",398,302,135,300],"sm7-1":["atl-e7",0,604,119,300],"sm7-2":["atl-e7",121,604,121,300],"sm7-3":["atl-e7",244,604,126,300],"sm7-4":["atl-e7",372,604,130,300],"nb7-1":["atl-e7",0,906,110,300],"nb7-2":["atl-e7",112,906,121,300],"nb7-3":["atl-e7",235,906,113,300],"nb7-4":["atl-e7",350,906,102,300],"k7-1":["atl-e7",0,1208,246,300],"k7-2":["atl-e7",248,1208,278,300],"k7-3":["atl-e7",528,1208,269,300],"k7-4":["atl-e7",799,1208,253,300],"a7-1":["atl-e7",0,1510,150,300],"a7-2":["atl-e7",152,1510,265,300],"a7-3":["atl-e7",419,1510,241,300],"a7-4":["atl-e7",662,1510,211,300],"i7-1":["atl-e7",0,1812,224,300],"i7-2":["atl-e7",226,1812,242,300],"i7-3":["atl-e7",470,1812,278,300],"i7-4":["atl-e7",750,1812,227,300],"c7-1":["atl-e7",0,2114,252,276],"c7-2":["atl-e7",254,2114,264,300],"c7-3":["atl-e7",520,2114,209,281],"c7-4":["atl-e7",731,2114,259,284],"fa8-1":["atl-e8",0,0,126,300],"fa8-2":["atl-e8",128,0,248,300],"fa8-3":["atl-e8",378,0,249,300],"fa8-4":["atl-e8",629,0,211,300],"bk8-1":["atl-e8",0,302,139,300],"bk8-2":["atl-e8",141,302,147,300],"bk8-3":["atl-e8",290,302,143,300],"bk8-4":["atl-e8",435,302,136,300],"sm8-1":["atl-e8",0,604,135,300],"sm8-2":["atl-e8",137,604,126,300],"sm8-3":["atl-e8",265,604,141,300],"sm8-4":["atl-e8",408,604,122,300],"nb8-1":["atl-e8",0,906,81,300],"nb8-2":["atl-e8",83,906,98,300],"nb8-3":["atl-e8",183,906,100,300],"nb8-4":["atl-e8",285,906,104,300],"k8-1":["atl-e8",0,1208,158,300],"k8-2":["atl-e8",160,1208,133,300],"k8-3":["atl-e8",295,1208,240,300],"k8-4":["atl-e8",537,1208,181,300],"a8-1":["atl-e8",0,1510,288,300],"a8-2":["atl-e8",290,1510,267,300],"a8-3":["atl-e8",559,1510,288,300],"a8-4":["atl-e8",849,1510,250,300],"i8-1":["atl-e8",0,1812,266,300],"i8-2":["atl-e8",268,1812,314,300],"i8-3":["atl-e8",584,1812,275,300],"i8-4":["atl-e8",861,1812,316,300],"c8-1":["atl-e8",0,2114,223,222],"c8-2":["atl-e8",225,2114,242,277],"c8-3":["atl-e8",469,2114,226,287],"c8-4":["atl-e8",697,2114,211,249],"fa10-1":["atl-e10",0,0,104,300],"fa10-2":["atl-e10",106,0,104,300],"fa10-3":["atl-e10",212,0,98,300],"fa10-4":["atl-e10",312,0,95,300],"bk10-1":["atl-e10",0,302,120,300],"bk10-2":["atl-e10",122,302,122,300],"bk10-3":["atl-e10",246,302,126,300],"bk10-4":["atl-e10",374,302,116,300],"sm10-1":["atl-e10",0,604,109,300],"sm10-2":["atl-e10",111,604,114,300],"sm10-3":["atl-e10",227,604,120,300],"sm10-4":["atl-e10",349,604,124,300],"nb10-1":["atl-e10",0,906,93,300],"nb10-2":["atl-e10",95,906,105,300],"nb10-3":["atl-e10",202,906,89,300],"nb10-4":["atl-e10",293,906,101,300],"k10-1":["atl-e10",0,1208,159,300],"k10-2":["atl-e10",161,1208,178,300],"k10-3":["atl-e10",341,1208,154,300],"k10-4":["atl-e10",497,1208,125,300],"a10-1":["atl-e10",0,1510,226,300],"a10-2":["atl-e10",228,1510,206,300],"a10-3":["atl-e10",436,1510,226,300],"a10-4":["atl-e10",664,1510,191,300],"i10-1":["atl-e10",0,1812,147,300],"i10-2":["atl-e10",149,1812,144,300],"i10-3":["atl-e10",295,1812,167,300],"i10-4":["atl-e10",464,1812,165,300],"c10-1":["atl-e10",0,2114,112,300],"c10-2":["atl-e10",114,2114,103,300],"c10-3":["atl-e10",219,2114,114,300],"c10-4":["atl-e10",335,2114,110,300],"fa11-1":["atl-e11",0,0,109,300],"fa11-2":["atl-e11",111,0,121,300],"fa11-3":["atl-e11",234,0,117,300],"fa11-4":["atl-e11",353,0,135,300],"bk11-1":["atl-e11",0,302,116,300],"bk11-2":["atl-e11",118,302,113,300],"bk11-3":["atl-e11",233,302,121,300],"bk11-4":["atl-e11",356,302,112,300],"sm11-1":["atl-e11",0,604,88,300],"sm11-2":["atl-e11",90,604,109,300],"sm11-3":["atl-e11",201,604,121,300],"sm11-4":["atl-e11",324,604,82,300],"nb11-1":["atl-e11",0,906,221,300],"nb11-2":["atl-e11",223,906,197,300],"nb11-3":["atl-e11",422,906,140,300],"nb11-4":["atl-e11",564,906,268,300],"k11-1":["atl-e11",0,1208,170,300],"k11-2":["atl-e11",172,1208,179,300],"k11-3":["atl-e11",353,1208,211,300],"k11-4":["atl-e11",566,1208,224,300],"a11-1":["atl-e11",0,1510,243,300],"a11-2":["atl-e11",245,1510,223,300],"a11-3":["atl-e11",470,1510,231,300],"a11-4":["atl-e11",703,1510,248,300],"i11-1":["atl-e11",0,1812,178,300],"i11-2":["atl-e11",180,1812,121,300],"i11-3":["atl-e11",303,1812,183,300],"i11-4":["atl-e11",488,1812,152,300],"c11-1":["atl-e11",0,2114,300,224],"c11-2":["atl-e11",302,2114,300,266],"c11-3":["atl-e11",604,2114,300,240],"c11-4":["atl-e11",906,2114,300,286],"ex-shell-1":["atl-fx",0,0,258,249],"ex-shell-2":["atl-fx",260,0,235,214],"ex-shell-3":["atl-fx",497,0,293,249],"ex-shell-4":["atl-fx",792,0,222,240],"ex-bomb-1":["atl-fx",1016,0,151,284],"ex-bomb-2":["atl-fx",1169,0,210,280],"ex-bomb-3":["atl-fx",1381,0,189,296],"ex-bomb-4":["atl-fx",1572,0,187,266],"ex-missile-1":["atl-fx",0,298,258,195],"ex-missile-2":["atl-fx",260,298,304,164],"ex-missile-3":["atl-fx",566,298,300,229],"ex-missile-4":["atl-fx",868,298,259,228],"ex-plasma-1":["atl-fx",1129,298,289,263],"ex-plasma-2":["atl-fx",1420,298,269,281],"ex-plasma-3":["atl-fx",1691,298,291,262],"ex-plasma-4":["atl-fx",1984,298,272,278],"bd-dk-1":["atl-fx",0,581,314,255],"bd-dk-2":["atl-fx",316,581,305,260],"bd-dk-3":["atl-fx",623,581,309,250],"bd-dk-4":["atl-fx",934,581,309,267],"bd-dk-5":["atl-fx",1245,581,213,312],"bd-dk-6":["atl-fx",1460,581,208,322],"bd-dk-7":["atl-fx",1670,581,255,320],"bd-dk-8":["atl-fx",1927,581,233,313],"bd-dk-9":["atl-fx",0,905,107,296],"bd-dk-10":["atl-fx",109,905,114,301],"bd-dk-11":["atl-fx",225,905,175,306],"bd-dk-12":["atl-fx",402,905,262,298],"bd-dk-13":["atl-fx",666,905,85,296],"bd-dk-14":["atl-fx",753,905,117,302],"bd-dk-15":["atl-fx",872,905,165,307]};
const ATLQ={};
function aset(prefix,ids){return ids.map(i=>{const r=ATLR[prefix+'-'+i];if(!r){const im=new Image();im.src='img/'+prefix+'-'+i+'.webp';return im}
  const c=document.createElement('canvas');c.width=c.height=1;c.complete=false;c.naturalWidth=0;c.naturalHeight=0;
  if(!ATLQ[r[0]]){const q=ATLQ[r[0]]={im:new Image(),w:[]};q.im.onload=()=>{for(const [cv,rr] of q.w){cv.width=rr[3];cv.height=rr[4];cv.getContext('2d').drawImage(q.im,rr[1],rr[2],rr[3],rr[4],0,0,rr[3],rr[4]);cv.naturalWidth=rr[3];cv.naturalHeight=rr[4];cv.complete=true}};q.im.src='img/'+r[0]+'.webp'}
  ATLQ[r[0]].w.push([c,r]);return c})}
/* small-scale relief added on top of the tile heights: crags on rock, swells on hills, ripples on dunes */
function micro(u,v,rw,hw,dz,hi){let m=0;
 if(rw>0){const a=1-Math.abs(2*vnoise(u*1.6+7,v*1.6)-1),b=1-Math.abs(2*vnoise(u*3.9+3,v*3.9)-1);m+=rw*(a*a*.22+b*.08)}
 if(hw>0)m+=hw*(vnoise(u*1.1+11,v*1.1)*.08+vnoise(u*3.3,v*3.3+5)*.028);
 if(dz)m+=Math.sin(u*2.6+v*1.3+vnoise(u*.5,v*.5)*5)*.014;
 if(hi)m+=(vnoise(u*6.5,v*6.5)-.5)*.016;return m}
function shadeRegion(d,w,h,u0,v0,res){const hi=res>8;let any=false;
 for(let py=0;py<h;py++){const v=v0+(py+.5)/res;
  for(let px=0;px<w;px++){const u=u0+(px+.5)/res,o=(py*w+px)*4;
   /* wander the sampling point so that no boundary follows the grid */
   const wu=u+(vnoise(u*.42,v*.42)-.5)*1.7+(vnoise(u*1.3,v*1.3)-.5)*.6,wv=v+(vnoise(u*.42+31,v*.42+17)-.5)*1.7+(vnoise(u*1.3+5,v*1.3+9)-.5)*.6;
   const fx0=wu-.5,fy0=wv-.5,ix=Math.floor(fx0),iy=Math.floor(fy0),sx=fx0-ix,sy=fy0-iy,xa=clamp(ix,0,W-1),xb=clamp(ix+1,0,W-1),ya=clamp(iy,0,H-1),yb=clamp(iy+1,0,H-1);
   _ix[0]=ya*W+xa;_ix[1]=ya*W+xb;_ix[2]=yb*W+xa;_ix[3]=yb*W+xb;_wt[0]=(1-sx)*(1-sy);_wt[1]=sx*(1-sy);_wt[2]=(1-sx)*sy;_wt[3]=sx*sy;
   let a=0,fw=0,r=0,g=0,b=0,ws=0,e=0,t0=0,qm=0;
   for(let k=0;k<4;k++){const t=type[_ix[k]],q0=_wt[k];if(t===SEA)continue;if(t>=FRESH){fw+=q0;continue}
    /* each biome pushes into its neighbour in irregular patches */
    let q=q0*(.5+vnoise(u*2.3+t*17.3,v*2.3+t*7.1));q*=q;const c=TERR[t].c;ws+=q;r+=c[0]*q;g+=c[1]*q;b+=c[2]*q;a+=q0;e+=elevS[_ix[k]]*q0;if(q>qm){qm=q;t0=t}}
   const an=a+(vnoise(u*1.8,v*1.8)-.5)*.12;
   if(an<.5||ws<=0){d[o+3]=0;continue}
   any=true;r/=ws;g/=ws;b/=ws;e/=a;
   const n=vnoise(u*2.1,v*2.1),fine=hi?vnoise(u*9,v*9):.5,rw=sstep(.5,.8,e),hw=sstep(.26,.5,e)*(1-rw),dz=t0===DESERT?1:0,e2=e+micro(u,v,rw,hw,dz,hi);
   if(t0===FOREST){const k=.7+.45*vnoise(u*5.4,v*5.4);r*=k;g*=k;b*=k;if(hi&&fine>.68){r+=26;g+=14;b-=4}}
   else if(t0===MARSH){if(vnoise(u*3.6+3,v*3.6)>.64){r=52;g=104;b=122;if(hi)g+=(fine-.5)*30}else if(hi&&fine>.66){r*=.78;g*=.96;b*=.68}}
   else if(t0===DESERT){const k=.92+.1*Math.sin(u*3+v*1.5+n*4);r*=k;g*=k;b*=k;if(hi){const gr=(vnoise(u*23,v*23)-.5)*16;r+=gr;g+=gr;b+=gr*.7}}
   else if(t0===SAND){if(hi){const gr=(vnoise(u*23,v*23)-.5)*18;r+=gr;g+=gr;b+=gr*.8}}
   else if(t0===GRASS){const k=vnoise(u*.42+20,v*.42),dry=vnoise(u*.9+70,v*.9);r+=k*20-10+dry*12;g+=k*16-8;b-=dry*7;if(hi){const bl=vnoise(u*17,v*5.5);r+=(bl-.5)*18;g+=(bl-.5)*26;if(fine>.74){r+=10;g+=15}}}
   else if(t0===TUNDRA){if(vnoise(u*2.8+9,v*2.8)>.62){r=226;g=232;b=236}else if(hi&&fine>.7){r-=22;g-=14;b-=20}}
   /* altitude: scree, bare rock, then snow, by height and not by tile */
   const hill=sstep(.28,.5,e)*(1-sstep(.55,.7,e));r+=hill*14;g+=hill*6;b-=hill*8;
   const rock=sstep(.62,.84,e2+(n-.5)*.2);if(rock>0){let st=90+36*vnoise(u*1.2+wu*.3,v*4.2)+(hi?fine*16:7);if(hi&&vnoise(u*5.2,v*11.5)>.7)st-=26;r+=(st+7-r)*rock;g+=(st+2-g)*rock;b+=(st-5-b)*rock}
   const snow=sstep(1.2,1.34,e+(e2-e)*.55+(n-.5)*.1);if(snow>0){r+=(242-r)*snow;g+=(246-g)*snow;b+=(251-b)*snow}
   /* shoreline: sand by the sea, mud and reeds by fresh water */
   if(an<.64&&rock<.5){const k=Math.min(1,(.64-an)/.12)*.85;if(fw>.12){r+=(98-r)*k;g+=(106-g)*k;b+=(72-b)*k}else{r+=(232-r)*k;g+=(216-g)*k;b+=(164-b)*k;if(an<.56){r*=.9;g*=.9;b*=.88}}}
   if(hi){const sandy=(an<.6&&fw<=.12)||t0===SAND,T=snow>.5?TEX.snow:rock>.5?(n>.5?TEX.rock:TEX.slate):sandy?TEX.sand:t0===FOREST?TEX.forest:t0===DESERT?TEX.dune:t0===GRASS?TEX.grass:t0===HILLS||t0===MARSH?TEX.meadow:null;
    const vn=snow>.5?'alp':rock>.5?'gran':sandy?null:t0===FOREST?(vnoise(u*.13+9,v*.13)>.6?'pine':'leaf'):t0===GRASS?'grass':t0===HILLS?'hill':t0===DESERT?'desert':t0===TUNDRA?'tundra':null;
    let vdone=false;
    if(vn){ /* supplied photographs, 256 px each. Two slow noises choose the kind and the photograph, and near each change the neighbours are cross-faded so no edge shows */
     const VS=TEXV[vn],C=TEXC[vn],o=C.o,kf=clamp(vnoise(u*.06+o,v*.06+19)*1.7-.35,0,.999)*C.k,ki=kf|0,kr=kf-ki,pf=clamp(vnoise(u*.11+7,v*.11+o)*1.7-.35,0,.999)*C.p,pi=pf|0,pr=pf-pi;
     const wk=kr>.65&&ki<C.k-1?(kr-.65)/.35:0,wp=pr>.5&&pi<C.p-1?(pr-.5)/.5:0,sc=C.sc,wn=sc*1.5,tx=(u*sc+vnoise(u*.23+5,v*.23)*wn)&255,ty=(v*sc+vnoise(u*.23,v*.23+9)*wn)&255,q=(ty*256+tx)*4,b0=ki*C.p+pi,a0=C.ab?C.ab[ki]:0,a1=C.ab&&wk>0?C.ab[ki+1]:0;
     _ac.fill(0);vsamp(VS[b0],q,(1-wk)*(1-wp),a0);if(wp>0)vsamp(VS[b0+1],q,(1-wk)*wp,a0);if(wk>0){vsamp(VS[b0+C.p],q,wk*(1-wp),a1);if(wp>0)vsamp(VS[b0+C.p+1],q,wk*wp,a1)}
     if(_ac[3]>0){const Wt=_ac[3],m=C.m;r*=1-m+m*_ac[0]/Wt;g*=1-m+m*_ac[1]/Wt;b*=1-m+m*_ac[2]/Wt;vdone=true;
      if(_ac[7]>0){const h=_ac[7]/Wt,ia=1.2/_ac[7];r+=(_ac[4]*ia-r)*h;g+=(_ac[5]*ia-g)*h;b+=(_ac[6]*ia-b)*h}}}
    if(vdone){}
    else if(T){ /* the lookup wanders a little so the repeat does not show as a grid */
     const tx=(u*25.6+vnoise(u*.23+5,v*.23)*90)&127,ty=(v*25.6+vnoise(u*.23,v*.23+9)*90)&127,q=(ty*128+tx)*4,k=.5;r*=1-k+k*T.d[q]/T.mr;g*=1-k+k*T.d[q+1]/T.mg;b*=1-k+k*T.d[q+2]/T.mb}}
   /* light from the north-west: lit slopes warm, shaded slopes cool */
   const ds=.28,sl=(eAt(wu-ds,wv-ds)+micro(u-ds,v-ds,rw,hw,dz,hi))-(eAt(wu+ds,wv+ds)+micro(u+ds,v+ds,rw,hw,dz,hi)),sh=clamp(1+sl*2.1,.4,1.5),warm=sh>1?sh-1:0,cool=sh<1?1-sh:0,tex=(.94+n*.07+(fine-.5)*.1)*sh;
   r*=1+warm*.08-cool*.06;b*=1-warm*.12+cool*.14;
   d[o]=r*tex;d[o+1]=g*tex;d[o+2]=b*tex;d[o+3]=an<.56?(an-.5)/.06*255:255}}
 return any}
/* base map: one canvas for the whole world */
const PX=4,tcv=document.createElement('canvas');tcv.width=W*PX;tcv.height=H*PX;const tctx=tcv.getContext('2d');
function renderBase(tx0,ty0,tx1,ty1){tx0=Math.max(0,tx0);ty0=Math.max(0,ty0);tx1=Math.min(W-1,tx1);ty1=Math.min(H-1,ty1);if(tx1<tx0||ty1<ty0)return;
 const w=(tx1-tx0+1)*PX,h=(ty1-ty0+1)*PX,img=tctx.createImageData(w,h);shadeRegion(img.data,w,h,tx0,ty0,PX);tctx.putImageData(img,tx0*PX,ty0*PX)}
/* close-up map: small high-resolution pieces made as you look at them */
const CH=6,CRES=18,chunks=new Map();let chunkQ=[];
function dropChunks(x0,y0,x1,y1){for(let cy=Math.floor((y0-2)/CH);cy<=Math.floor((y1+2)/CH);cy++)for(let cx=Math.floor((x0-2)/CH);cx<=Math.floor((x1+2)/CH);cx++)chunks.delete(cx+cy*4096)}
function buildChunk(cx,cy){const n=CH*CRES;let land=false;for(let y=cy*CH-2;y<cy*CH+CH+2&&!land;y++)for(let x=cx*CH-2;x<cx*CH+CH+2;x++)if(x>=0&&y>=0&&x<W&&y<H&&!isWaterT(type[y*W+x])){land=true;break}
 if(!land){chunks.set(cx+cy*4096,null);return}
 const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),img=g.createImageData(n,n);shadeRegion(img.data,n,n,cx*CH,cy*CH,CRES);g.putImageData(img,0,0);chunks.set(cx+cy*4096,c)}
/* dirty-region queue: large areas are redrawn in strips over several frames */
const stripQ=[];
const landTex=new Uint8Array(N*4),blurTmp=new Float32Array(N);
function updateWaterTex(){
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0;for(let d=-3;d<=3;d++){const xx=x+d;if(xx>=0&&xx<W&&!isWaterT(type[y*W+xx]))s++}blurTmp[y*W+x]=s}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0;for(let d=-3;d<=3;d++){const yy=y+d;if(yy>=0&&yy<H)s+=blurTmp[yy*W+x]}const i=y*W+x,o=i*4;landTex[o]=s/49*255;
  let f=0,rp=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=H)continue;const t=type[yy*W+xx],q=(dx?1:2)*(dy?1:2);if(t>=FRESH)f+=q;if(t===RAPIDS)rp+=q}
  landTex[o+1]=f/16*255;landTex[o+2]=rp/16*255;landTex[o+3]=255}}
function processDirty(){
 if(dirty){const d=dirty;dirty=null;smoothElev(d.x0-2,d.y0-2,d.x1+2,d.y1+2);updateWaterTex();uploadLand();dropChunks(d.x0,d.y0,d.x1,d.y1);
  const x0=d.x0-3,x1=d.x1+3;let y=d.y0-3;const y1=d.y1+3;
  if((x1-x0)*(y1-y)<2600)renderBase(x0,y,x1,y1);else for(;y<=y1;y+=10)stripQ.push([x0,y,x1,Math.min(y1,y+9)])}
 let t0=performance.now();while(stripQ.length&&performance.now()-t0<14){const s=stripQ.shift();renderBase(s[0],s[1],s[2],s[3])}
 if(chunkQ.length&&performance.now()-t0<6){const mx=cam.x+vw/cam.s/2,my=cam.y+vh/cam.s/2;chunkQ.sort((a,b)=>Math.hypot(a[0]*CH-mx,a[1]*CH-my)-Math.hypot(b[0]*CH-mx,b[1]*CH-my));const c=chunkQ[0];buildChunk(c[0],c[1]);
  if(chunks.size>420){for(const k of chunks.keys()){const cx=k%4096,cy=(k/4096)|0;if(Math.abs(cx*CH-mx)>90||Math.abs(cy*CH-my)>70)chunks.delete(k)}}}
 chunkQ=[]}

/* ---------- water (WebGL) ---------- */
let gl=null,U={},ltex=null;
function initGL(){
 try{gl=wc.getContext('webgl',{antialias:false,alpha:false})||wc.getContext('experimental-webgl')}catch(e){gl=null}
 if(!gl)return;
 const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
 const fs=`precision highp float;
uniform vec2 uRes;uniform vec3 uCam;uniform float uT;uniform float uDet;uniform sampler2D uLand;uniform vec2 uWorld;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float Hh(vec2 w){vec2 p=w*.3;vec2 q=p+vec2(noise(p*.6+uT*.07),noise(p*.6-uT*.06+7.))*1.2;
 float h=sin(dot(q,vec2(.8,.6))*2.2+uT*1.1)*.35+sin(dot(q,vec2(-.5,.9))*3.3+uT*1.6)*.2;
 h+=fbm(q*2.+vec2(uT*.25,-uT*.18))*.9;
 h+=noise(q*7.-vec2(uT*.6,uT*.4))*.28*uDet;
 return h;}
void main(){
 vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
 vec2 w=uCam.xy+fc/uCam.z;
 vec4 T=texture2D(uLand,w/uWorld);
 float land=T.r,fresh=smoothstep(.12,.5,T.g),rap=smoothstep(.2,.6,T.b);
 float h=Hh(w);float e=.09;
 float k=(.6+.9*uDet)*(1.-.6*fresh);
 vec3 n=normalize(vec3((Hh(w-vec2(e,0.))-Hh(w+vec2(e,0.)))*k,(Hh(w-vec2(0.,e))-Hh(w+vec2(0.,e)))*k,.42));
 vec3 deep=vec3(.025,.15,.33),mid=vec3(.04,.27,.47),shal=vec3(.13,.60,.66);
 vec3 col=mix(deep,mid,clamp(fbm(w*.045)*1.3-.15,0.,1.));
 float sh=smoothstep(.02,.46,land);
 col=mix(col,shal,sh*.92);
 /* lakes and rivers: greener, calmer, with a slow drift */
 float fl=fbm(w*1.4+vec2(uT*.3,uT*.18));
 vec3 rc=mix(vec3(.07,.30,.36),vec3(.14,.46,.46),fl);
 col=mix(col,rc,fresh);
 vec3 L=normalize(vec3(-.35,-.42,.84));
 float diff=dot(n,L);
 col*=.74+.34*diff;
 col+=(1.-n.z)*vec3(.20,.30,.36)*.7;
 float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),140.);
 col+=spec*vec3(1.,.97,.9)*.5*(.3+.7*uDet);
 col+=smoothstep(1.02,1.28,h)*.10*uDet*(1.-fresh);
 float fn=fbm(w*.9+vec2(uT*.1,0.));
 float lap=sin(land*34.-uT*1.4+fn*7.);
 float foam=smoothstep(.16,.44,land)*smoothstep(.25,.95,lap)*(.35+.65*fn);
 foam=max(foam,smoothstep(.40,.5,land+fn*.06+sin(uT*1.3+fn*9.)*.02));
 col=mix(col,vec3(.96,.98,1.),clamp(foam,0.,1.)*.8*(1.-fresh));
 /* rapids: fast broken white water */
 float wh=fbm(w*3.2+vec2(uT*2.4,uT*1.5));wh=smoothstep(.42,.7,wh+.22*sin(w.x*8.+w.y*5.+uT*7.));
 col=mix(col,vec3(.95,.98,1.),rap*wh*.92);
 gl_FragColor=vec4(col,1.);}`;
 const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o};
 const a=mk(gl.VERTEX_SHADER,vs),b=mk(gl.FRAGMENT_SHADER,fs);if(!a||!b){gl=null;return}
 const pr=gl.createProgram();gl.attachShader(pr,a);gl.attachShader(pr,b);gl.linkProgram(pr);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){gl=null;return}
 gl.useProgram(pr);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 for(const u of['uRes','uCam','uT','uDet','uLand','uWorld'])U[u]=gl.getUniformLocation(pr,u);
 ltex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ltex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 landTex.fill(0);for(let i=3;i<N*4;i+=4)landTex[i]=255;uploadLand();
}
function uploadLand(){if(gl)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,landTex)}

/* ---------- drawing primitives (all in tile units) ---------- */
function R(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function P(c,pts){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);ctx.closePath();ctx.fill()}
function C(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,6.2832);ctx.fill()}
function E(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,6.2832);ctx.fill()}
function Ln(x1,y1,x2,y2,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function shade(hex,f){let r,g,b;if(hex.charCodeAt(0)===35){const n=parseInt(hex.slice(1),16);r=n>>16;g=n>>8&255;b=n&255}else{const m=hex.match(/\d+/g);r=+m[0];g=+m[1];b=+m[2]}if(f<1){r*=f;g*=f;b*=f}else{r+=(255-r)*(f-1);g+=(255-g)*(f-1);b+=(255-b)*(f-1)}return'rgb('+(r|0)+','+(g|0)+','+(b|0)+')'}
function smoke(x,y,seed,s){s=s||1;for(let i=0;i<4;i++){const ph=(time*.3+seed+i/4)%1;C(x+ph*.5*s,y-ph*1.1*s,(.05+ph*.16)*s,'rgba(225,225,225,'+((1-ph)*.45).toFixed(2)+')')}}
const DXK=.42,DYK=-.3; /* how far "depth" moves a point right and up on screen */
/* a box seen from the front and a little from the right and above */
let LODG=1;
function box(x,y,w,d,h,col,top){const dx=d*DXK,dy=d*DYK;
 if(h>.28&&w>.3)P('rgba(0,0,0,.17)',[x+w,y,x+w+dx,y+dy,x+w+dx+h*.42,y+dy+h*.16,x+w+h*.42,y+h*.16,x+w*.3,y+h*.16,x+w*.3,y]);
 R(x,y-h,w,h,col);P(shade(col,.7),[x+w,y,x+w+dx,y+dy,x+w+dx,y+dy-h,x+w,y-h]);if(top)P(top,[x,y-h,x+w,y-h,x+w+dx,y-h+dy,x+dx,y-h+dy]);
 if(LODG>1&&w>.3&&h>.2){ /* courses of stone, brick or plank */
  ctx.strokeStyle='rgba(0,0,0,.09)';ctx.lineWidth=.008;ctx.beginPath();for(let yy=y-.07;yy>y-h;yy-=.07){ctx.moveTo(x,yy);ctx.lineTo(x+w,yy)}for(let r=0,yy=y;yy>y-h+.02;yy-=.07,r++)for(let xx=x+(r%2?.07:.14);xx<x+w;xx+=.14){ctx.moveTo(xx,yy);ctx.lineTo(xx,Math.max(y-h,yy-.07))}ctx.stroke();
  const gr=ctx.createLinearGradient(0,y-h,0,y);gr.addColorStop(0,'rgba(255,255,255,.08)');gr.addColorStop(.7,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.2)');ctx.fillStyle=gr;ctx.fillRect(x,y-h,w,h)}
 if(LODG>0&&w>.25){ctx.strokeStyle='rgba(20,14,8,.45)';ctx.lineWidth=.012;ctx.strokeRect(x,y-h,w,h)}}
/* a pitched roof whose long slope faces the viewer */
function roof(x,y,w,d,h,rh,col,lod,ov){ov=ov===undefined?.06:ov;const dx=d*DXK,dy=d*DYK,rx=dx*.5,ry=dy*.5-rh;
 R(x,y-h,w,.035,'rgba(0,0,0,.22)');
 P(shade(col,.6),[x+w,y-h,x+w+dx,y-h+dy,x+w+rx,y-h+ry]);
 P(col,[x-ov,y-h+.02,x+w+ov,y-h+.02,x+w+ov+rx,y-h+ry,x-ov+rx,y-h+ry]);
 if(lod>1){ctx.strokeStyle='rgba(0,0,0,.2)';ctx.lineWidth=.01;ctx.beginPath();for(let i=1;i<7;i++){const f=i/7;ctx.moveTo(x-ov+rx*f,y-h+.02+(ry-.02)*f);ctx.lineTo(x+w+ov+rx*f,y-h+.02+(ry-.02)*f)}
   for(let i=0;i<7;i++){const f0=i/7,f1=(i+1)/7;for(let q=(i%2?.04:.09);q<w+2*ov;q+=.1){ctx.moveTo(x-ov+q+rx*f0,y-h+.02+(ry-.02)*f0);ctx.lineTo(x-ov+q+rx*f1,y-h+.02+(ry-.02)*f1)}}ctx.stroke();
  P('rgba(255,255,255,.1)',[x-ov+rx*.6,y-h+ry*.6,x+w+ov+rx*.6,y-h+ry*.6,x+w+ov+rx,y-h+ry,x-ov+rx,y-h+ry])}
 else if(lod>0){ctx.strokeStyle='rgba(0,0,0,.16)';ctx.lineWidth=.012;ctx.beginPath();for(let i=1;i<5;i++){const f=i/5;ctx.moveTo(x-ov+rx*f,y-h+ry*f);ctx.lineTo(x+w+ov+rx*f,y-h+ry*f)}ctx.stroke()}
 Ln(x-ov+rx,y-h+ry,x+w+ov+rx,y-h+ry,shade(col,.5),.03);Ln(x-ov,y-h+.02,x+w+ov,y-h+.02,shade(col,.6),.018)}
function cyl(x,y,r,h,col){E(x,y,r,r*.42,shade(col,.8));R(x-r,y-h,r*2,h,col);R(x+r*.25,y-h,r*.75,h,shade(col,.78));E(x,y-h,r,r*.42,shade(col,1.12))}
function cone(x,y,r,h,col){P(col,[x-r,y,x+r,y,x,y-h]);P(shade(col,.72),[x+r*.2,y,x+r,y,x,y-h]);E(x,y,r,r*.3,shade(col,.85))}
function windows(x,y,w,h,cols,rows,c,ww,wh){for(let r=0;r<rows;r++)for(let q=0;q<cols;q++){const wx=x+(q+.5)*w/cols-ww/2,wy=y-h+(r+.5)*h/rows-wh/2;if(LODG>1){ctx.fillStyle='rgba(245,240,225,.85)';ctx.fillRect(wx-.012,wy-.012,ww+.024,wh+.024)}ctx.fillStyle=c;ctx.fillRect(wx,wy,ww,wh);
  if(LODG>1){ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(wx,wy,ww*.45,wh*.4);ctx.fillStyle='rgba(245,240,225,.85)';ctx.fillRect(wx+ww/2-.005,wy,.01,wh);ctx.fillRect(wx,wy+wh/2-.005,ww,.01)}}}

/* ---------- houses, by era and by size ---------- */
const HUTS=[1,3,4].map(i=>{const im=new Image();im.src='img/hut-'+i+'.webp';return im}),WORKS=[1,4].map(i=>{const im=new Image();im.src='img/works-'+i+'.webp';return im});
/* photographs of real buildings by kind: bz Bronze Age mudbrick, ir Iron Age roundhouse, md medieval half-timbered, rn Renaissance palazzo, fa brick factory, of concrete office block, tc glass technology campus, cl Roman town house, vl Roman villa, tp Roman temple, fu future garden tower */
const BPHO={},BPW={bz:2,ir:1.9,md:1.9,rn:2.7,fa:3.3,of:2.1,tc:3.1,fu:1.7,dk:1.9,cl:2.2,vl:2.8,tp:2.7};
[['dk',15],['cl',4],['vl',4],['tp',4],['bz',4],['ir',4],['md',4],['rn',4],['fa',8],['of',4],['tc',8],['fu',4]].forEach(([p,n])=>{BPHO[p]=aset('bd-'+p,Array.from({length:n},(_,i)=>i+1))});
/* what a town of each age is built of. c: ordinary buildings. g: the grander kinds, which appear once a town has grown and take up to the share gf of it */
const ERAB=[null,{c:['bz','bz','hut']},{c:['ir']},{c:['cl'],g:['vl','vl','tp'],gf:.4},{c:['md','ir']},{c:['md']},{c:['md'],g:['rn'],gf:.35},{c:['md','md','rn'],g:['rn'],gf:.45},{c:['md','md','rn'],g:['fa'],gf:.42},{c:['of','of','rn','md'],g:['fa','of'],gf:.3},{c:['tc','of','of'],g:['tc'],gf:.4},{c:['tc','fu','of'],g:['fu'],gf:.55}];
function photoBld(im,x,y,w){if(!im.complete||!im.naturalWidth)return false;const h=w*im.naturalHeight/im.naturalWidth;E(x+w*.12,y+.03,w*.56,w*.14,'rgba(0,0,0,.24)');ctx.drawImage(im,x-w/2,y-h+w*.1,w,h);return true}
const HS=[
 {k:'hut',wall:'#8f7350',roof:'#a98a55'},{k:'hut',wall:'#b79b6c',roof:'#c8aa62'},{k:'hut',wall:'#a98f66',roof:'#b89a52',big:1},
 {k:'house',wall:'#f1e8d4',roof:'#c0593a',win:'#5a4a3a'},{k:'house',wall:'#8b6b47',roof:'#b89d5c',low:1},{k:'house',wall:'#ecdfc3',roof:'#7a4a32',tim:1,win:'#3a2f25',chim:1},
 {k:'house',wall:'#f2e1c2',roof:'#b5492f',win:'#3d3a45',chim:1,tall:1},{k:'house',wall:'#b96a4e',roof:'#4d5560',win:'#e8e2c8',chim:1,tall:1},{k:'house',wall:'#9a4f3b',roof:'#3f444c',win:'#e9d79a',chim:1,tall:1,smoke:1},
 {k:'block',wall:'#c9ccd1',win:'#4f6276'},{k:'block',wall:'#7fa9c9',win:'#d8f0ff',glass:1},{k:'dome',wall:'#eef4f7',roof:'#6fe0e6'}];
let DKW=0;
function drawHouse(x,y,e,v,tier,lod,grow){const st=HS[e],big=v>.82&&tier>=1?1.35:v>.6?1.12:.92,s=(.5+.14*v)*big;
 {const EB=ERAB[Math.min(e,11)],h1=v*977|0;
  if(e>=11&&DKW>=.2&&((v*613)%1)<DKW*1.5&&photoBld(BPHO.dk[(v*7919|0)%15],x,y,s*BPW.dk))return; /* a decaying Future city: ruins spread through it as it wears out */
  if(e===0){if(photoBld(HUTS[(v*97|0)%3],x,y,s*1.8))return}
  else if(EB){const gf=(EB.gf||0)*(grow===undefined?1:grow),list=EB.g&&v>1-gf?EB.g:EB.c,key=list[h1%list.length];
   if(key==='hut'){if(photoBld(HUTS[(v*97|0)%3],x,y,s*1.8))return}
   else{const arr=BPHO[key];if(photoBld(arr[(v*7919|0)%arr.length],x,y,s*BPW[key]))return}}}
 E(x+s*.25,y+.02,s*.75,s*.16,'rgba(0,0,0,.2)');
 if(st.k==='hut'){const r=s*(st.big?.46:.38),wh=s*.3;cyl(x,y,r,wh,st.wall);cone(x,y-wh+.02,r*1.25,s*.75,st.roof);
  if(lod>1){ctx.strokeStyle='rgba(60,40,10,.3)';ctx.lineWidth=.01;ctx.beginPath();for(let i=-6;i<=6;i++){ctx.moveTo(x+i*r*.03,y-wh-s*.7);ctx.lineTo(x+i*r*.2,y-wh+.02)}for(let q=1;q<4;q++){const f=q/4;ctx.moveTo(x-r*1.25*f,y-wh+.02-s*.75*(1-f));ctx.lineTo(x+r*1.25*f,y-wh+.02-s*.75*(1-f))}ctx.stroke();ctx.strokeStyle='rgba(50,35,20,.3)';ctx.beginPath();for(let q=-3;q<=3;q++){ctx.moveTo(x+q*r*.28,y);ctx.lineTo(x+q*r*.28,y-wh)}ctx.stroke();Ln(x,y-wh-s*.74,x-.03,y-wh-s*.86,'#6b4a2c',.02);Ln(x,y-wh-s*.74,x+.04,y-wh-s*.85,'#6b4a2c',.02)}
  R(x-s*.07,y-wh*.85,s*.14,wh*.95,'#2e2218');if(v>.5&&lod>0)smoke(x,y-wh-s*.7,v*9,.5);return}
 if(st.k==='house'){const w=s*(st.low?1.25:1),d=s*.7,stories=(st.tall?1:0)+(big>1.2?1:0),h=s*(.42+.3*stories),rh=s*.42;
  box(x-w/2,y,w,d,h,st.wall);
  if(st.tim&&lod>0){ctx.strokeStyle='#5a3d28';ctx.lineWidth=.022;ctx.beginPath();for(let i=0;i<=3;i++){ctx.moveTo(x-w/2+i*w/3,y);ctx.lineTo(x-w/2+i*w/3,y-h)}ctx.moveTo(x-w/2,y-h*.5);ctx.lineTo(x+w/2,y-h*.5);ctx.moveTo(x-w/2,y-h*.5);ctx.lineTo(x-w/6,y);ctx.moveTo(x+w/2,y-h*.5);ctx.lineTo(x+w/6,y);ctx.stroke()}
  R(x-s*.07,y-s*.26,s*.14,s*.26,'#3a2a1a');
  if(st.win&&lod>0){windows(x-w/2,y,w,h,2,1+stories,st.win,s*.11,s*.12);if(stories)R(x-s*.07,y-s*.26,s*.14,s*.26,'#3a2a1a')}
  if(st.chim){const cx=x+w*.22,cy=y-h-rh*.55;box(cx,cy+rh*.5,s*.11,s*.1,rh*.75,'#6a4034');if(st.smoke||v>.55)smoke(cx+s*.07,cy-rh*.3,v*7,.55)}
  roof(x-w/2,y,w,d,h,rh,st.roof,lod);return}
 if(st.k==='block'){const w=s*.95,d=s*.7,h=s*(1.3+1.8*v+(tier>=3?1.2:0)+(st.glass?1:0));box(x-w/2,y,w,d,h,st.wall,shade(st.wall,1.15));
  if(lod>0){const rows=Math.max(2,Math.round(h/.2));windows(x-w/2,y,w,h,3,rows,st.win,w*.2,h/rows*.5)}
  if(st.glass)R(x-w/2,y-h,w*.18,h,'rgba(255,255,255,.22)');return}
 const r=s*.45,h=s*.4;cyl(x,y,r,h,st.wall);ctx.fillStyle=st.roof;ctx.beginPath();ctx.ellipse(x,y-h,r,r*.9,0,Math.PI,0);ctx.fill();E(x-r*.3,y-h-r*.45,r*.25,r*.15,'rgba(255,255,255,.5)');
 if(v>.5){Ln(x,y-h-r*.9,x,y-h-r*1.9,'#dfe','.03');C(x,y-h-r*1.9,.035,'#6fe0e6')}}

/* ---------- landmark buildings ---------- */
function drawSpecial(b,x,y,kcol,lod){const p=b.done?1:b.prog;ctx.save();if(!b.done)ctx.globalAlpha=.4+.5*p;if(b.ruin){ctx.filter='grayscale(.85) brightness(.5)';ctx.globalAlpha=.8}
/* landmark buildings are shown with the supplied photographs only; the old drawn shapes are gone. Standing stones and barrows, which have no photograph, are not drawn */
 {const pk={fort:'ir',temple:'tp',church:'tp',market:'vl',monastery:'md',hall:'md',castle:'rn',cathedral:'rn',dome:'rn',printer:'md',factory:'fa',station:'fa',power:'fa',block:'of',spire:'fu'}[b.shape],hN=b.name.length*3+(b.name.charCodeAt(0)||0);
  if(b.shape==='forge'){const bl=b.name==='Iron bloomery';if(photoBld(WORKS[bl?1:0],x,y+.2,2.3)&&b.done)smoke(x+(bl?.62:-.42),y-1.7,3,.9)}
  else if(pk){const arr=BPHO[b.shape==='block'&&/Data|Research/.test(b.name)?'tc':b.shape==='dome'&&/Research/.test(b.name)?'tc':pk];photoBld(arr[hN%arr.length],x,y+.1,BPW[pk]*1.25*(.7+.3*p))}
  ctx.restore();return}
  switch(b.shape){
 case 'stones':for(let i=0;i<8;i++){const a=i/8*6.283+.3,sx=x+Math.cos(a)*.6,sy=y-.1+Math.sin(a)*.28;box(sx-.07,sy,.13,.1,.42+(i%2)*.06,'#9a9a94','#b0afa8')}box(x-.33,y-.52,.66,.1,.08,'#a5a49d','#b8b7b0');break;
 case 'barrow':ctx.fillStyle='#6d9a55';ctx.beginPath();ctx.ellipse(x,y,.85,.55,0,Math.PI,0);ctx.fill();ctx.fillStyle='#5a8748';ctx.beginPath();ctx.ellipse(x+.3,y,.5,.4,0,Math.PI,0);ctx.fill();box(x-.16,y,.06,.08,.3,'#a09d95');box(x+.1,y,.06,.08,.3,'#a09d95');R(x-.1,y-.26,.2,.26,'#241f18');R(x-.18,y-.34,.36,.07,'#b0ada5');break;
 case 'forge':if(b.done&&lod>0&&photoBld(WORKS[b.name==='Iron bloomery'?1:0],x,y+.2,2.3)){smoke(x+(b.name==='Iron bloomery'?.62:-.42),y-1.7,3,.9);break}box(x-.45,y,.9,.7,.42,'#6b5843');R(x-.14,y-.3,.28,.3,'#ff9a3a');R(x-.09,y-.2,.18,.2,'#ffd27a');roof(x-.45,y,.9,.7,.42,.36,'#54483a',lod);box(x+.18,y-.55,.14,.12,.45,'#4a4038');smoke(x+.25,y-1,3,.8);break;
 case 'fort':ctx.strokeStyle='#6b4a2c';ctx.lineWidth=.1;ctx.beginPath();ctx.ellipse(x,y-.3,.95,.5,0,0,6.283);ctx.stroke();for(let i=0;i<14;i++){const a=i/14*6.283;R(x+Math.cos(a)*.95-.04,y-.3+Math.sin(a)*.5-.26,.08,.26,'#7b5735');P('#6b4a2c',[x+Math.cos(a)*.95-.04,y-.56+Math.sin(a)*.5,x+Math.cos(a)*.95+.04,y-.56+Math.sin(a)*.5,x+Math.cos(a)*.95,y-.64+Math.sin(a)*.5])}drawHouse(x,y-.15,2,.9,0,lod);break;
 case 'temple':box(x-.7,y,1.4,.9,.12,'#d9d2c2','#e6dfd0');R(x-.5,y-.62,1,.5,'#b9b0a0');for(let i=0;i<6;i++){R(x-.62+i*.236,y-.66,.085,.54,'#f3eee2');R(x-.63+i*.236,y-.68,.105,.04,'#e0d9c8')}box(x-.66,y-.66,1.32,.9,.09,'#e6dfd0');P('#efe8da',[x-.68,y-.75,x+.68,y-.75,x,y-1.08]);roof(x-.66,y-.3,1.32,.9,.45,.33,'#c9623f',lod,.02);P('#efe8da',[x-.68,y-.75,x+.68,y-.75,x,y-1.08]);break;
 case 'market':['#c94f4f','#e0b23a','#4f8fd9','#5aa86a'].forEach((c,i)=>{const bx=x-.75+i*.4,by=y-(i%2)*.18;R(bx,by-.3,.035,.3,'#5a4028');R(bx+.3,by-.3,.035,.3,'#5a4028');P(c,[bx-.05,by-.3,bx+.39,by-.3,bx+.34,by-.5,bx,by-.5]);R(bx+.03,by-.12,.28,.08,'#8a6a45');if(lod>1){C(bx+.1,by-.14,.03,'#d94');C(bx+.2,by-.14,.03,'#7a4')}});break;
 case 'church':box(x-.6,y,.8,.7,.5,'#d9cfbb');windows(x-.6,y,.8,.5,3,1,'#5f7f9f',.07,.2);roof(x-.6,y,.8,.7,.5,.38,'#7d4b36',lod);box(x+.2,y,.34,.34,1,'#cfc5b0');R(x+.3,y-.85,.12,.2,'#3a3530');P('#6a4030',[x+.16,y-1,x+.58,y-1,x+.44,y-1.55]);P('#532f22',[x+.58,y-1,x+.69,y-1.1,x+.44,y-1.55]);R(x+.425,y-1.78,.03,.26,'#f4d98a');R(x+.37,y-1.7,.14,.03,'#f4d98a');R(x-.3,y-.28,.16,.28,'#3a2a1a');break;
 case 'monastery':box(x-.8,y,1.1,.9,.4,'#cfc6b2');ctx.fillStyle='#4a4038';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(x-.68+i*.2,y-.14,.06,Math.PI,0);ctx.fill();ctx.fillRect(x-.74+i*.2,y-.14,.12,.14)}roof(x-.8,y,1.1,.9,.4,.3,'#8a5a40',lod);box(x+.3,y-.1,.36,.36,.95,'#c5bca8');cone(x+.48,y-1.05,.26,.45,'#6a4030');R(x+.465,y-1.68,.03,.22,'#f4d98a');R(x+.42,y-1.62,.12,.03,'#f4d98a');break;
 case 'hall':box(x-.8,y,1.6,.8,.42,'#8b6b47');for(let i=0;i<5;i++)R(x-.7+i*.33,y-.42,.05,.42,'#6b4f33');R(x-.12,y-.32,.24,.32,'#3a2a1a');roof(x-.8,y,1.6,.8,.42,.55,'#b89d5c',lod,.1);P('#7a5a36',[x-.86,y-.4,x-.92,y-1.05,x-.8,y-.95]);break;
 case 'castle':{const g='#9c9a94';cyl(x-.7,y-.25,.2,.95,'#8a8882');cyl(x+.75,y-.25,.2,.95,'#8a8882');box(x-.7,y,1.3,.8,.55,g,'#b1afa9');for(let i=0;i<7;i++)R(x-.7+i*.2,y-.65,.1,.1,g);box(x-.25,y-.2,.55,.5,1.05,'#a6a49e','#bdbbb5');for(let i=0;i<3;i++)R(x-.25+i*.22,y-1.33,.11,.09,'#a6a49e');cyl(x-.78,y,.2,.8,'#93918b');cyl(x+.62,y,.2,.8,'#93918b');cone(x-.78,y-.8,.24,.35,'#6a4a40');cone(x+.62,y-.8,.24,.35,'#6a4a40');
  ctx.fillStyle='#2e2a22';ctx.beginPath();ctx.arc(x-.05,y-.22,.12,Math.PI,0);ctx.fill();ctx.fillRect(x-.17,y-.22,.24,.22);if(lod>1){R(x-.02,y-.95,.04,.14,'#2e2a22');R(x-.62,y-.4,.03,.12,'#2e2a22')}
  Ln(0+x+.03,y-1.33,x+.03,y-1.75,'#333',.025);const fw=Math.sin(time*4)*.03;P(kcol,[x+.04,y-1.75,x+.36,y-1.68+fw,x+.04,y-1.58])}break;
 case 'cathedral':box(x-.55,y,1.1,1.1,.8,'#d6cdbb');windows(x-.55,y,1.1,.8,4,1,'#5f8fbf',.07,.34);roof(x-.55,y,1.1,1.1,.8,.5,'#5c6570',lod);for(const o of[-.72,.42]){box(x+o,y,.32,.32,1.3,'#cbc2b0');R(x+o+.1,y-1.15,.12,.26,'#3a3530');P('#59616b',[x+o-.03,y-1.3,x+o+.35,y-1.3,x+o+.3,y-1.95]);P('#474e57',[x+o+.35,y-1.3,x+o+.46,y-1.4,x+o+.3,y-1.95]);R(x+o+.285,y-2.1,.025,.18,'#f4d98a')}C(x,y-.55,.15,'#7fb2d9');C(x,y-.55,.08,'#d9b24f');ctx.fillStyle='#3a2a1a';ctx.beginPath();ctx.arc(x,y-.22,.1,Math.PI,0);ctx.fill();ctx.fillRect(x-.1,y-.22,.2,.22);break;
 case 'dome':box(x-.7,y,1.4,.9,.55,'#e9e2d0','#f1ebdc');for(let i=0;i<6;i++)R(x-.62+i*.24,y-.5,.07,.5,'#cfc7b4');P('#ddd5c2',[x-.3,y-.55,x+.3,y-.55,x,y-.78]);cyl(x+.19,y-.68,.36,.16,'#e0d8c6');ctx.fillStyle='#5f9d8f';ctx.beginPath();ctx.ellipse(x+.19,y-.84,.36,.42,0,Math.PI,0);ctx.fill();E(x+.07,y-1.08,.1,.07,'rgba(255,255,255,.35)');R(x+.16,y-1.4,.06,.16,'#e9e2d0');C(x+.19,y-1.42,.04,'#d9b24f');break;
 case 'printer':box(x-.6,y,1.2,.8,.75,'#e3d6b8');windows(x-.6,y,1.2,.75,4,2,'#3d3a45',.1,.14);R(x-.09,y-.3,.18,.3,'#3a2a1a');roof(x-.6,y,1.2,.8,.75,.45,'#a8452c',lod);R(x-.5,y-.5,.3,.16,'#f4eeda');if(lod>1){ctx.fillStyle='#333';for(let i=0;i<3;i++)ctx.fillRect(x-.47,y-.47+i*.04,.24,.012)}break;
 case 'factory':box(x-.85,y,1.6,1,.5,'#8c4a38');windows(x-.85,y,1.6,.5,6,1,'#e9d79a',.12,.16);for(let i=0;i<4;i++){P('#5b5f66',[x-.85+i*.4,y-.5,x-.45+i*.4,y-.5,x-.85+i*.4+.3,y-.82]);P('#9fb7c7',[x-.85+i*.4,y-.5,x-.85+i*.4+.3,y-.82,x-.85+i*.4+.3,y-.58])}cyl(x+.75,y-.1,.1,1.5,'#6e3a2d');smoke(x+.75,y-1.6,1,1.3);cyl(x+.5,y-.25,.08,1.15,'#7a4234');smoke(x+.5,y-1.4,1.6,1.1);break;
 case 'station':box(x-.9,y,1.8,.7,.4,'#b98a5a');windows(x-.9,y,1.8,.4,6,1,'#3d3a45',.1,.16);ctx.fillStyle='#4d5560';ctx.beginPath();ctx.ellipse(x+.14,y-.52,.95,.36,0,Math.PI,0);ctx.fill();ctx.fillStyle='#9fb7c7';ctx.beginPath();ctx.ellipse(x+.14,y-.52,.8,.28,0,Math.PI,0);ctx.fill();box(x-.1,y,.25,.2,.9,'#a87a4c');C(x+.02,y-.72,.08,'#f4f0e0');R(x-1.1,y+.08,2.3,.025,'#333');R(x-1.1,y+.16,2.3,.025,'#333');if(lod>1)for(let i=0;i<12;i++)R(x-1.05+i*.19,y+.07,.03,.13,'#5a4028');break;
 case 'power':for(const o of[-.4,.4]){ctx.fillStyle='#c9ccd1';ctx.beginPath();ctx.moveTo(x+o-.34,y);ctx.quadraticCurveTo(x+o-.14,y-.5,x+o-.24,y-.95);ctx.lineTo(x+o+.24,y-.95);ctx.quadraticCurveTo(x+o+.14,y-.5,x+o+.34,y);ctx.fill();ctx.fillStyle='rgba(0,0,0,.14)';ctx.beginPath();ctx.moveTo(x+o+.05,y);ctx.quadraticCurveTo(x+o+.14,y-.5,x+o+.24,y-.95);ctx.lineTo(x+o+.24,y-.95);ctx.quadraticCurveTo(x+o+.14,y-.5,x+o+.34,y);ctx.fill();E(x+o,y-.95,.24,.07,'#e3e6ea');smoke(x+o,y-1,o+2,1.4)}if(b.name==='Fusion plant'){C(x,y-.4,.22,'#6fe0e6');C(x,y-.4,.12,'#fff')}else box(x-.15,y+.05,.5,.3,.3,'#8d9299','#a5aab0');break;
 case 'block':box(x-.6,y,1.2,.8,1,'#eef0f2','#fafbfc');windows(x-.6,y,1.2,1,5,5,'#8aa4bb',.14,.1);if(b.name==='Hospital'){R(x-.06,y-1.25,.12,.32,'#d94f4f');R(x-.16,y-1.15,.32,.12,'#d94f4f')}else{for(let i=0;i<4;i++)R(x-.5+i*.3,y-1.08,.2,.06,'#6f7f8f')}break;
 case 'spire':box(x-.6,y,1.2,.8,.16,'#cfd8dc','#e3eaee');P('#eef4f7',[x-.15,y-.16,x+.15,y-.16,x+.02,y-2.4]);P('#c9d6dc',[x+.02,y-.16,x+.15,y-.16,x+.02,y-2.4]);ctx.strokeStyle='#6fe0e6';ctx.lineWidth=.05;ctx.beginPath();ctx.ellipse(x,y-1.2,.34,.09,0,0,6.283);ctx.stroke();C(x+.02,y-2.4,.05,'#6fe0e6');break}
 ctx.restore();
 if(!b.done){ctx.strokeStyle='rgba(120,90,45,.9)';ctx.lineWidth=.035;ctx.beginPath();for(let i=0;i<=3;i++){ctx.moveTo(x-.8+i*.53,y);ctx.lineTo(x-.8+i*.53,y-1)}for(let i=1;i<=3;i++){ctx.moveTo(x-.8,y-i*.33);ctx.lineTo(x+.8,y-i*.33)}ctx.stroke();R(x-.6,y+.14,1.2,.07,'rgba(0,0,0,.5)');R(x-.6,y+.14,1.2*p,.07,'#e2b657')}}

/* ---------- people ---------- */
const SKIN=['#f0c9a4','#e8b98e','#d9a47a','#c98f66','#f3d2b3'],HAIR=['#3a2a1a','#5a3d22','#8a5a2a','#c9a24a','#222','#7a7a7a','#a8482a'];
/* o: s scale, dir, ph, mv, top, legs, hat, tool, swing 0..1 (weapon raised), fall 0..1, cape, beard, wide, shield, skin, hair, toolc */
function human(x,y,o,lod){const s=o.s||1,dir=o.dir||1;ctx.save();ctx.translate(x,y);
 if(o.fall){ctx.rotate(dir*o.fall*1.5);ctx.translate(0,-o.fall*.05)}else E(.03,.005,.13*s,.045*s,'rgba(0,0,0,.24)');
 ctx.scale(dir*s*(o.wide?1.3:1),s);ctx.lineCap='round';
 const w=o.mv&&!o.fall?Math.sin(time*9+o.ph):0,bob=Math.abs(w)*.012,skin=o.skin||SKIN[(o.ph*7|0)%5],hair=o.hair||HAIR[(o.ph*13|0)%7];
 if(lod<1){R(-.06,-.4,.12,.4,o.top);C(0,-.45,.06,skin);ctx.restore();return}
 /* legs */
 if(!o.nolegs){const lc0=o.legs||'#4a3b2a',lc1=shade(lc0.charCodeAt(0)===35&&lc0.length===7?lc0:'#4a3b2a',.75);
  const leg=(sx,ph,c)=>{const kx=sx+ph*.045,ky=-.105+Math.abs(ph)*.012,fx=sx+ph*.085,fy=-.018-Math.max(0,ph)*.02;Ln(sx,-.2,kx,ky,c,.062);Ln(kx,ky,fx,fy,c,.05);Ln(kx*.4+fx*.6,ky*.4+fy*.6,fx,fy,'#2a2018',.056);E(fx+.022,fy+.008,.04,.02,'#231a12')};
  leg(-.028,-w,lc1);leg(.03,w,lc0)}
 if(o.cape){P(o.cape,[-.08,-.4,.02,-.4,-.14-w*.02,-.1,-.02,-.12])}
 /* back arm */
 Ln(-.065,-.37-bob,-.09-w*.05,-.24-bob,shade(o.top.startsWith('#')?o.top:'#777777',.8),.045);
 if(o.shield){C(-.1,-.28-bob,.085,o.shield);C(-.1,-.28-bob,.03,'#c9ccd1')}
 /* body */
 R(-.028,-.425-bob,.056,.04,shade(skin.length===7?skin:'#e8b98e',.85));
 ctx.fillStyle=o.top;ctx.beginPath();ctx.moveTo(-.07,-.405-bob);ctx.quadraticCurveTo(0,-.425-bob,.07,-.405-bob);ctx.lineTo(.088,-.37-bob);ctx.lineTo(.07,-.18);ctx.lineTo(-.07,-.18);ctx.lineTo(-.088,-.37-bob);ctx.closePath();ctx.fill();
 P('rgba(0,0,0,.17)',[.02,-.41-bob,.088,-.37-bob,.07,-.18,.01,-.18]);P('rgba(255,255,255,.1)',[-.07,-.4-bob,-.03,-.41-bob,-.04,-.19,-.07,-.19]);
 if(lod>1){ctx.strokeStyle='rgba(20,12,6,.55)';ctx.lineWidth=.011;ctx.beginPath();ctx.moveTo(-.07,-.405-bob);ctx.quadraticCurveTo(0,-.425-bob,.07,-.405-bob);ctx.lineTo(.088,-.37-bob);ctx.lineTo(.07,-.18);ctx.lineTo(-.07,-.18);ctx.lineTo(-.088,-.37-bob);ctx.closePath();ctx.stroke();Ln(-.02,-.39-bob,-.03,-.2,'rgba(0,0,0,.12)',.008)}
 if(o.robe){P(o.top,[-.08,-.3,.08,-.3,.11,-.02,-.11,-.02])}
 if(o.belt&&lod>1)R(-.075,-.25,.15,.025,o.belt);
 if(o.apron)P(o.apron,[-.05,-.36,.05,-.36,.06,-.12,-.06,-.12]);
 /* log carried on the shoulder, or an ore sack on the back */
 if(o.log){ctx.lineCap='butt';Ln(-.22,-.42-bob,.22,-.44-bob,'#7a5a36',.07);C(.22,-.44-bob,.035,'#c9a46a');ctx.lineCap='round'}
 if(o.sack){E(-.09,-.3-bob,.07,.09,'#8a7a5a');C(-.09,-.36-bob,.03,o.sack)}
 /* front arm and whatever it holds */
 const sw=o.swing||0,ang=o.tool&&o.swingable?-.5+sw*2.1:(o.tool?.4:-.9+w*.5),hx=.065+Math.cos(ang)*.14,hy=-.37-bob-Math.sin(ang)*.14;
 Ln(.065,-.37-bob,hx,hy,shade(o.top.startsWith('#')?o.top:'#777777',1.12),.045);if(lod>1)C(hx,hy,.022,skin);
 const tc=o.toolc||'#c9ccd1';
 switch(o.tool){
 case 'sword':{const a=ang+.5;Ln(hx,hy,hx+Math.cos(a)*.26,hy-Math.sin(a)*.26,tc,.028);Ln(hx-Math.sin(a)*.04,hy-Math.cos(a)*.04,hx+Math.sin(a)*.04,hy+Math.cos(a)*.04,'#8a6a2a',.025);break}
 case 'axe':{const a=ang+.5,tx=hx+Math.cos(a)*.2,ty=hy-Math.sin(a)*.2;Ln(hx,hy,tx,ty,'#6b4a2c',.028);P(tc,[tx,ty,tx+Math.cos(a+1)*.09,ty-Math.sin(a+1)*.09,tx+Math.cos(a-.3)*.1,ty-Math.sin(a-.3)*.1]);break}
 case 'club':{const a=ang+.5;Ln(hx,hy,hx+Math.cos(a)*.2,hy-Math.sin(a)*.2,'#6b4a2c',.045);break}
 case 'spear':Ln(hx-.02,hy+.28,hx+.03,hy-.38,'#6b4a2c',.024);P(tc,[hx+.01,hy-.36,hx+.055,hy-.37,hx+.04,hy-.48]);break;
 case 'lance':{const a=.25+sw*.3;Ln(hx-Math.cos(a)*.2,hy+Math.sin(a)*.2,hx+Math.cos(a)*.5,hy-Math.sin(a)*.5,'#6b4a2c',.026);P(tc,[hx+Math.cos(a)*.5,hy-Math.sin(a)*.5-.02,hx+Math.cos(a)*.5,hy-Math.sin(a)*.5+.02,hx+Math.cos(a)*.6,hy-Math.sin(a)*.6]);P(o.flag||'#d94f4f',[hx+Math.cos(a)*.42,hy-Math.sin(a)*.42,hx+Math.cos(a)*.3,hy-Math.sin(a)*.3-.09,hx+Math.cos(a)*.3,hy-Math.sin(a)*.3]);break}
 case 'bow':{ctx.strokeStyle='#6b4a2c';ctx.lineWidth=.026;ctx.beginPath();ctx.arc(hx-.05,hy,.17,-1.1,1.1);ctx.stroke();const pull=sw*.09;ctx.strokeStyle='#e9e2d0';ctx.lineWidth=.008;ctx.beginPath();ctx.moveTo(hx-.05+Math.cos(1.1)*.17,hy-Math.sin(1.1)*.17);ctx.lineTo(hx-.05+.06-pull,hy);ctx.lineTo(hx-.05+Math.cos(1.1)*.17,hy+Math.sin(1.1)*.17);ctx.stroke();if(sw>.3)Ln(hx-pull,hy,hx+.2-pull,hy,'#c9b98a',.012);break}
 case 'gun':Ln(hx-.08,hy+.03,hx+.26,hy-.04,'#4a3b2a',.03);Ln(hx+.1,hy-.02,hx+.3,hy-.05,'#555',.018);if(sw>.85){C(hx+.34,hy-.06,.04,'#ffd27a');C(hx+.4,hy-.07,.05,'rgba(220,220,220,.6)')}break;
 case 'pick':{const a=ang+.5,tx=hx+Math.cos(a)*.2,ty=hy-Math.sin(a)*.2;Ln(hx,hy,tx,ty,'#6b4a2c',.028);ctx.strokeStyle='#9aa0a6';ctx.lineWidth=.03;ctx.beginPath();ctx.arc(tx-Math.cos(a)*.1,ty+Math.sin(a)*.1,.13,-a-.9,-a+.9);ctx.stroke();break}
 case 'hoe':{const a=ang+.3,tx=hx+Math.cos(a)*.24,ty=hy-Math.sin(a)*.24;Ln(hx-Math.cos(a)*.1,hy+Math.sin(a)*.1,tx,ty,'#6b4a2c',.024);Ln(tx,ty,tx+Math.sin(a)*.07,ty+Math.cos(a)*.07,'#9aa0a6',.03);break}
 case 'hammer':{const a=ang+.5,tx=hx+Math.cos(a)*.15,ty=hy-Math.sin(a)*.15;Ln(hx,hy,tx,ty,'#6b4a2c',.026);R(tx-.04,ty-.03,.08,.06,'#555');break}
 case 'peel':Ln(hx,hy+.1,hx+.03,hy-.25,'#b08a55',.022);E(hx+.035,hy-.3,.05,.035,'#c9a46a');break;
 case 'staff':Ln(hx,hy+.3,hx+.02,hy-.3,'#5a4028',.03);C(hx+.02,hy-.33,.05+Math.sin(time*5)*.012,o.glow||'#8ff0a0');C(hx+.02,hy-.33,.1,'rgba(140,240,160,.25)');break;
 case 'banner':Ln(hx,hy+.3,hx,hy-.5,'#5a4028',.026);{const f=Math.sin(time*5+o.ph)*.025;P(o.flag||'#ddd',[hx+.01,hy-.5,hx+.3,hy-.46+f,hx+.28,hy-.3+f,hx+.01,hy-.28])}break}
 /* head */
 const hy0=-.475-bob;C(0,hy0,.064,skin);ctx.fillStyle='rgba(0,0,0,.13)';ctx.beginPath();ctx.arc(0,hy0,.064,-1.2,1.5);ctx.arc(-.03,hy0,.064,1.2,-1,true);ctx.fill();
 if(lod>1){C(.062,hy0+.008,.014,skin);C(-.03,hy0+.004,.016,shade(skin.length===7?skin:'#e8b98e',.86));ctx.strokeStyle='rgba(20,12,6,.5)';ctx.lineWidth=.01;ctx.beginPath();ctx.arc(0,hy0,.064,0,6.283);ctx.stroke();C(.035,hy0+.022,.012,'rgba(200,90,70,.25)')}
 if(o.beard){P(o.beard,[-.06,hy0+.01,.07,hy0+.01,.05,hy0+.09+(o.wide?.07:0),-.03,hy0+.09+(o.wide?.07:0)])}
 if(lod>1){E(.032,hy0-.006,.012,.009,'#fff');C(.036,hy0-.006,.007,'#1a1410');Ln(.018,hy0-.024,.05,hy0-.022,shade(hair.length===7?hair:'#3a2a1a',.8),.009);if(!o.beard)Ln(.022,hy0+.032,.048,hy0+.03,'rgba(120,50,40,.8)',.008)}
 switch(o.hat){
 case 'crown':P('#f4c430',[-.06,hy0-.04,-.06,hy0-.11,-.03,hy0-.075,0,hy0-.12,.03,hy0-.075,.06,hy0-.11,.06,hy0-.04]);break;
 case 'helm':ctx.fillStyle=o.hatc||'#b0b4b8';ctx.beginPath();ctx.arc(0,hy0-.005,.07,Math.PI,0);ctx.fill();R(-.07,hy0-.01,.14,.02,shade(o.hatc||'#b0b4b8',.8));if(o.plume)P(o.plume,[-.02,hy0-.07,.02,hy0-.07,-.04,hy0-.17]);if(o.visor)R(.02,hy0-.01,.05,.04,shade(o.hatc||'#b0b4b8',.7));break;
 case 'hood':P(o.hatc||'#3f5f3a',[-.08,hy0+.02,.075,hy0+.02,.04,hy0-.07,-.09,hy0-.2]);C(.02,hy0,.05,skin);if(lod>1)C(.035,hy0-.005,.009,'#1a1410');break;
 case 'straw':E(0,hy0-.045,.11,.03,'#d8c06a');ctx.fillStyle='#cdb35c';ctx.beginPath();ctx.arc(0,hy0-.05,.055,Math.PI,0);ctx.fill();break;
 case 'toque':R(-.045,hy0-.13,.09,.09,'#f6f3ea');C(0,hy0-.13,.055,'#f6f3ea');break;
 case 'mhelm':ctx.fillStyle='#8a6a3a';ctx.beginPath();ctx.arc(0,hy0-.01,.072,Math.PI,0);ctx.fill();R(.03,hy0-.09,.025,.035,'#ffd27a');break;
 case 'hat':E(0,hy0-.04,.1,.025,o.hatc||'#2a2a35');R(-.05,hy0-.11,.1,.07,o.hatc||'#2a2a35');if(o.plume)P(o.plume,[.03,hy0-.1,.12,hy0-.17,.05,hy0-.06]);break;
 case 'tricorn':P(o.hatc||'#22222c',[-.1,hy0-.03,.1,hy0-.03,.05,hy0-.1,-.05,hy0-.1]);break;
 default:ctx.fillStyle=hair;ctx.beginPath();ctx.arc(-.005,hy0-.008,.066,Math.PI*.95,Math.PI*2.05);ctx.fill();if(o.long)R(-.066,hy0-.01,.035,.09,hair)}
 ctx.restore()}
function horse(x,y,dir,ph,mv,col,lod){ctx.save();ctx.translate(x,y);ctx.scale(dir,1);const g=mv?time*11+ph:0,c2=shade(col,.75);
 E(0,.01,.26,.06,'rgba(0,0,0,.24)');ctx.lineCap='round';
 const leg=(lx,o,c)=>{const a=mv?Math.sin(g+o)*.5:0,kx=lx+Math.sin(a)*.1,fx=kx+Math.sin(a-.4)*.07;Ln(lx,-.2,kx,-.09,c,.05);Ln(kx,-.09,fx,-.012,c,.036);E(fx,-.008,.022,.014,'#1a1410')};
 leg(-.15,0,c2);leg(.13,3.1,c2);
 /* tail */ctx.strokeStyle='#2a2018';ctx.lineWidth=.04;ctx.beginPath();ctx.moveTo(-.2,-.28);ctx.quadraticCurveTo(-.32,-.25+Math.sin(g)*.03,-.3,-.1);ctx.stroke();
 E(0,-.27,.21,.1,col);E(0,-.235,.19,.06,c2);E(-.03,-.31,.15,.045,shade(col,1.18));
 leg(-.12,1.6,col);leg(.16,4.7,col);
 if(lod>0){P('#7a2a2a',[-.1,-.36,.08,-.36,.1,-.24,-.12,-.24]);P('#4a3424',[-.07,-.38,.05,-.38,.04,-.33,-.06,-.33]);Ln(-.02,-.26,-.02,-.17,'#3a2a1e',.012);E(-.02,-.165,.022,.014,'#b0b4b8')}
 P(col,[.12,-.34,.2,-.22,.3,-.42,.24,-.5]);/* neck */
 ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(.31,-.47,.085,.05,.5,0,6.283);ctx.fill();P(col,[.25,-.52,.28,-.58,.3,-.51]);
 Ln(.14,-.36,.26,-.5,'#2a2018',.034);if(lod>1){for(let i=0;i<5;i++)Ln(.15+i*.025,-.375-i*.03,.12+i*.025,-.33-i*.03,'#2a2018',.014);C(.325,-.49,.011,'#111');C(.327,-.492,.004,'#fff');Ln(.36,-.44,.38,-.43,'#2a2018',.012);Ln(.2,-.3,.34,-.44,'#5a4028',.012);Ln(.3,-.52,.36,-.44,'#5a4028',.01);ctx.strokeStyle='rgba(20,12,6,.4)';ctx.lineWidth=.01;ctx.beginPath();ctx.ellipse(0,-.27,.21,.1,0,0,6.283);ctx.stroke()}
 ctx.restore()}
function boatHull(x,y,s,sail){ctx.fillStyle='#6b4a2c';ctx.beginPath();ctx.moveTo(x-.3*s,y-.03*s);ctx.quadraticCurveTo(x,y+.14*s,x+.34*s,y-.06*s);ctx.lineTo(x+.26*s,y-.01*s);ctx.lineTo(x-.24*s,y-.01*s);ctx.closePath();ctx.fill();R(x-.26*s,y-.035*s,.54*s,.03*s,'#8a6238');
 if(sail){Ln(x,y-.02*s,x,y-.5*s,'#5a4028',.025*s);P('#efe8d4',[x+.02*s,y-.48*s,x+.25*s,y-.3*s,x+.02*s,y-.12*s])}
 ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=.015;ctx.beginPath();ctx.arc(x,y+.06*s,.3*s+Math.sin(time*3)*.02,.3,2.8);ctx.stroke()}
/* photographs supplied for the people of each age, shown when you zoom in close. front: facing views, back: walking away */
const mkIm=n=>{const im=new Image();im.src='img/'+n+'.webp';return im};
const bset=(p,ids)=>aset(p,ids);
const four=p=>({front:[1,2,3,4].map(i=>mkIm(p+'-'+i)),back:[]}),MA=four('ma');
const PHOTO={0:{front:[mkIm('sn-1'),mkIm('sn-2'),mkIm('sn-3'),mkIm('sn-4'),mkIm('sa-1'),mkIm('sa-4'),mkIm('w0-2'),mkIm('w0-3'),mkIm('w0-4')],back:[mkIm('sa-3'),mkIm('w0-1')]},1:four('ba'),2:four('ia'),4:MA,5:MA};
/* a still photograph made to walk: the body bobs and leans, and each leg half swings from the hip in turn */
/* role photographs by era: when a profession has its own sheet it is used, so farmers, bakers, smiths and nobles look their part */
const RPH={1:{farmer:bset('fa1',[1,2,3,4]),baker:bset('bk1',[1,2,3,4]),smith:bset('sm1',[1,2,3,4]),noble:bset('nb1',[1,2,3,4])}};
function photoMan(x,y,ph,dir,mv,away,era,pr){const P0=PHOTO[era],R=RPH[era]&&RPH[era][pr];if(!P0&&!R)return false;const set=R?R:(away&&P0.back.length?P0.back:P0.front),im=set[(ph*7|0)%set.length];if(!im.complete||!im.naturalWidth)return false;
 if(R&&R.h)return photoFig(R,x,y,ph,dir,mv,R.h,R.hip,mv?0:Math.sin(time*2.2+ph*5)*.02*(R.work||0));
 const IW=im.naturalWidth,IH=im.naturalHeight,h=.74,w=h*IW/IH,HIP=.56,t=time*7.5+ph*2,wk=mv?Math.sin(t):0,br=Math.sin(time*1.9+ph)*.006;
 ctx.save();ctx.translate(x,y);E(.02,0,.15+Math.abs(wk)*.02,.045,'rgba(0,0,0,.3)');ctx.scale(dir,1);
 const top=-h+.025-Math.abs(Math.cos(t))*(mv?.014:0),hy=top+h*HIP,lh=h*(1-HIP);
 for(let sd=0;sd<2;sd++){const sg=sd?1:-1,sw=wk*sg,lift=mv?Math.max(0,-Math.cos(t)*sg)*.05:0;ctx.save();ctx.translate(-w/2+sd*w/2,hy);ctx.transform(1,0,sw*.2,1-lift,0,0);
  ctx.drawImage(im,sd*IW/2-(sd?1:0),IH*HIP-1,IW/2+1,IH*(1-HIP)+1,sd?-.004:0,-.004,w/2+.004,lh+.004);ctx.restore()}
 ctx.save();ctx.translate(0,hy);ctx.rotate(wk*.03);ctx.scale(1+wk*.012,1+br);ctx.drawImage(im,0,0,IW,IH*HIP,-w/2,-h*HIP,w,h*HIP+.004);ctx.restore();
 ctx.restore();return true}
/* every role has its own colour and shape, readable from far away */
const ROLE={rebel:{c:'#d0402b',s:'tri',n:'Rebel leader'},farmer:{c:'#e6cf3a',s:'circle',n:'Farmer'},baker:{c:'#ffffff',s:'square',n:'Baker'},smith:{c:'#2b2d33',s:'tri',n:'Blacksmith'},noble:{c:'#a63ae0',s:'diamond',n:'Nobleman'},common:{c:'#3f8fe0',s:'dot',n:'Commoner'},
 miner:{c:'#f07f1e',s:'hex',n:'Dwarf miner'},sorc:{c:'#39e07a',s:'star',n:'Sorcerer'},founder:{c:'#ffd23a',s:'crown',n:'Founder'},general:{c:'#e02b2b',s:'flag',n:'General'},wood:{c:'#8a5a2a',s:'dot',n:'Woodcutter'},
 knight:{c:'#c9d2da',s:'shield',n:'Knights'},archer:{c:'#2f9a4a',s:'chev',n:'Archers'},cav:{c:'#b9824a',s:'bar',n:'Cavalry'},inf:{c:'#6f8fd0',s:'square',n:'Foot soldiers'},brig:{c:'#7a5a3a',s:'cross',n:'Brigands'},beast:{c:'#d98a4a',s:'paw',n:'Beast'},
 giant:{c:'#a8825a',s:'hex',n:'Giants'},elf:{c:'#3f9a5a',s:'chev',n:'Elf archers'},spear:{c:'#b9c2ca',s:'tri',n:'Spearmen'},siege:{c:'#8a5a2a',s:'square',n:'Siege engineers'},
 healer:{c:'#f3f3ee',s:'cross',n:'Healer'},merchant:{c:'#b0449a',s:'diamond',n:'Merchant'},scholar:{c:'#3a66c9',s:'square',n:'Scholar'}};
/* a photographed person of the given era and trade, whatever he is doing. bend leans the whole figure from the feet, for the swing of an axe or a pick.
   Nobody in the game is drawn by hand any more: if no photograph is ready yet, nothing is shown */
function pman(x,y,ph,dir,mv,era,pr,bend){const e=clamp(era|0,0,11);if(bend){ctx.save();ctx.translate(x,y);ctx.rotate(dir*bend);ctx.translate(-x,-y)}
 const ok=photoMan(x,y,ph,dir,mv,false,e,pr)||photoMan(x,y,ph,dir,mv,false,e,'common')||photoMan(x,y,ph,dir,mv,false,e,'farmer');if(bend)ctx.restore();return ok}
function shapePath(g,sh,x,y,r){g.beginPath();
 switch(sh){
 case 'circle':g.arc(x,y,r,0,6.2832);break;
 case 'dot':g.arc(x,y,r*.72,0,6.2832);break;
 case 'square':g.rect(x-r*.85,y-r*.85,r*1.7,r*1.7);break;
 case 'tri':g.moveTo(x,y-r*1.1);g.lineTo(x+r*1.05,y+r*.8);g.lineTo(x-r*1.05,y+r*.8);g.closePath();break;
 case 'diamond':g.moveTo(x,y-r*1.25);g.lineTo(x+r,y);g.lineTo(x,y+r*1.25);g.lineTo(x-r,y);g.closePath();break;
 case 'hex':for(let i=0;i<6;i++){const a=i*1.0472;g.lineTo(x+Math.cos(a)*r*1.1,y+Math.sin(a)*r*.9)}g.closePath();break;
 case 'star':for(let i=0;i<10;i++){const a=i*.6283-1.5708,q=i%2?r*.5:r*1.3;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath();break;
 case 'crown':g.moveTo(x-r,y+r*.8);g.lineTo(x-r,y-r*.7);g.lineTo(x-r*.45,y);g.lineTo(x,y-r);g.lineTo(x+r*.45,y);g.lineTo(x+r,y-r*.7);g.lineTo(x+r,y+r*.8);g.closePath();break;
 case 'flag':g.moveTo(x-r*.8,y+r*1.2);g.lineTo(x-r*.8,y-r*1.2);g.lineTo(x+r*1.2,y-r*.5);g.lineTo(x-r*.45,y+r*.2);g.lineTo(x-r*.45,y+r*1.2);g.closePath();break;
 case 'shield':g.moveTo(x-r*.9,y-r);g.lineTo(x+r*.9,y-r);g.lineTo(x+r*.9,y+r*.2);g.lineTo(x,y+r*1.2);g.lineTo(x-r*.9,y+r*.2);g.closePath();break;
 case 'chev':g.moveTo(x,y-r*1.1);g.lineTo(x+r*1.1,y+r*.9);g.lineTo(x+r*.45,y+r*.9);g.lineTo(x,y);g.lineTo(x-r*.45,y+r*.9);g.lineTo(x-r*1.1,y+r*.9);g.closePath();break;
 case 'bar':g.rect(x-r*1.35,y-r*.6,r*2.7,r*1.2);break;
 case 'cross':{const a=r*.38,b=r*1.1;g.moveTo(x-b,y-b+a);g.lineTo(x-b+a,y-b);g.lineTo(x,y-a);g.lineTo(x+b-a,y-b);g.lineTo(x+b,y-b+a);g.lineTo(x+a,y);g.lineTo(x+b,y+b-a);g.lineTo(x+b-a,y+b);g.lineTo(x,y+a);g.lineTo(x-b+a,y+b);g.lineTo(x-b,y+b-a);g.lineTo(x-a,y);g.closePath();break}
 case 'paw':g.arc(x,y+r*.25,r*.7,0,6.2832);g.moveTo(x-r*.5,y-r*.6);g.arc(x-r*.7,y-r*.6,r*.3,0,6.2832);g.moveTo(x+r*.3,y-r*.95);g.arc(x,y-r*.95,r*.3,0,6.2832);g.moveTo(x+r,y-r*.6);g.arc(x+r*.7,y-r*.6,r*.3,0,6.2832);break}}
function mark(x,y,kind,r,col){const R0=ROLE[kind];if(!R0)return;shapePath(ctx,R0.s,x,y,r);ctx.fillStyle=col||R0.c;ctx.fill();ctx.lineWidth=r*.32;ctx.strokeStyle=kind==='smith'?'#f3ead6':'#0c1620';ctx.lineJoin='round';ctx.stroke()}
const roleOf=a=>a.kind==='civ'||a.kind==='recruit'?a.pr:a.kind;
const CIVC=['#b5651d','#4f7f9f','#7a8f3a','#9a5a7a','#c9a24a','#5f6f8f','#8a4f3a'];
function profLook(pr,ph,e){switch(pr){
 case 'farmer':return{top:['#d6bf3a','#c9b23a','#dcc64a'][(ph*3|0)%3],legs:'#7a6a2a',hat:'straw',tool:'hoe',swingable:1};
 case 'baker':return{top:'#ffffff',legs:'#e6e0d2',apron:'#fff',hat:'toque',tool:'peel'};
 case 'smith':return{top:'#2b2d33',legs:'#1c1d22',apron:'#15161a',tool:'hammer',swingable:1,beard:'#1a1410',wide:1};
 case 'noble':return{top:'#a63ae0',cape:'#7a1fb0',hat:'hat',hatc:'#5a1590',plume:'#ffd23a',belt:'#ffd23a',legs:'#5a1590',s:1.08};
 default:return{top:['#3f8fe0','#3a7fd0','#4a9ae8'][(ph*5|0)%3],legs:'#2a4f80'}}}
function drawBeingOnWater(x,y,s){if(!isLand(x,y)){boatHull(x,y+.03,s||1,0);return true}return false}
/* how each kind of soldier looks, shifting with the era */
function soldierLook(u,e,kcol){const steel=e<2?'#8a6a45':e<5?'#8f959b':'#b9c0c7',coat=e>=7?kcol:null,gun=e>=6;
 switch(u){
 case 'knight':return{top:coat||steel,legs:e>=7?'#e9e2d0':steel,hat:e>=7?'hat':'helm',hatc:e>=7?'#22222c':steel,visor:e>=5&&e<7,plume:kcol,tool:gun&&e>=7?'gun':e<1?'club':e<2?'axe':'sword',swingable:1,shield:e<7?kcol:null,s:1.06};
 case 'archer':return{top:coat||'#4f6b3a',legs:'#5a4a35',hat:e>=7?'tricorn':'hood',hatc:e>=7?'#22222c':'#3f5a30',tool:gun?'gun':'bow',swingable:0,isArcher:1};
 case 'cav':return{top:coat||steel,hat:e>=7?'hat':'helm',hatc:e>=7?'#22222c':steel,plume:kcol,tool:'lance',flag:kcol,nolegs:1,cape:kcol,mounted:e>=1};
 case 'inf':return{top:coat||(e<3?'#8a6a45':'#7a7f86'),legs:'#5a4a35',hat:e>=7?'tricorn':e>=2?'helm':null,hatc:e>=7?'#22222c':'#8f959b',tool:gun&&e>=7?'gun':'spear',swingable:0,shield:e<6?kcol:null};
 default:return{top:'#6b5a3a',legs:'#4a3b2a',tool:'club',swingable:1,hat:null,beard:'#3a2a1a'}}}
/* a single photographed figure (dwarf miner, sorcerer): bobs, sways, and walks on split legs unless robed */
const DWP=bset('dwp',[1,2,3,4]),DWS=bset('dws',[1,2,3,4]),SOR=bset('so',[1,2,3,4]),SCA=bset('sc',[1,2,3,4]);
function photoFig(set,x,y,ph,dir,mv,h,HIP,sway){const im=set[(Math.abs(ph)*7|0)%set.length];if(!im.complete||!im.naturalWidth)return false;
 const IW=im.naturalWidth,IH=im.naturalHeight,w=h*IW/IH,t=time*7.5+ph*2,wk=mv?Math.sin(t):0,br=Math.sin(time*1.9+ph)*.006;
 ctx.save();ctx.translate(x,y);E(.01,0,Math.min(w*.45,.2),.045,'rgba(0,0,0,.3)');ctx.scale(dir,1);
 const top=-h+.02-Math.abs(Math.cos(t))*(mv?.012:0);
 const idle=mv?0:Math.sin(time*1.3+ph*3)*.012;
 if(!HIP){ /* robed or wide-stanced figures move as one piece: they rock, breathe, and their hem swings as they walk */
  ctx.translate(0,top+h);ctx.rotate(wk*.03+(sway||0)+idle);ctx.transform(1,0,wk*.05,1,0,0);ctx.scale(1,1+br);ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();return true}
 const hy=top+h*HIP,lh=h*(1-HIP);
 for(let sd=0;sd<2;sd++){const sg=sd?1:-1,sw=wk*sg,lift=mv?Math.max(0,-Math.cos(t)*sg)*.06:0;ctx.save();ctx.translate(-w/2+sd*w/2,hy);ctx.transform(1,0,sw*.2,1-lift,0,0);
  ctx.drawImage(im,sd*IW/2-(sd?1:0),IH*HIP-1,IW/2+1,IH*(1-HIP)+1,sd?-.004:0,-.004,w/2+.004,lh+.004);ctx.restore()}
 /* the body above the hips bends in two pieces, so the chest, head and weapon swing further than the waist */
 const r1=wk*.035+(sway||0)*1.1+idle,CH=HIP*.52,lo=h*(HIP-CH);
 ctx.save();ctx.translate(0,hy);ctx.rotate(r1);ctx.scale(1,1+br);ctx.drawImage(im,0,IH*CH,IW,IH*(HIP-CH),-w/2,-lo,w,lo+.004);
 ctx.translate(0,-lo);ctx.rotate(r1*.8+(sway||0)*.9-wk*.02);ctx.drawImage(im,0,0,IW,IH*CH+1,-w/2,-h*CH,w,h*CH+.008);ctx.restore();
 ctx.restore();return true}
const GPH={0:bset('g0',[1,2,3,4])},FPH={0:bset('f0',[1,2,3,4])};
/* photographed soldiers by era and troop type; a ring in the realm's colour sits under each so armies stay readable */
const SPH={0:{knight:{set:bset('k0',[1,2,3,4]),h:.8,hip:.6},archer:{set:bset('a0',[1,2,3,4]),h:.78,hip:0},cav:{set:bset('c0',[1,2,3,4]),h:.8,hip:.58},inf:{set:bset('i0',[1,2,3,4]),h:.82,hip:.6},brig:{set:bset('b0',[1,2,3,4]),h:.8,hip:.6}},
 1:{knight:{set:bset('k1',[1,2,3,4]),h:.8,hip:.62}}};
const sph=(e,u,p,h,hip,mount)=>{(SPH[e]=SPH[e]||{})[u]={set:bset(p,[1,2,3,4]),h:h||.8,hip:hip===undefined?.6:hip,mount};};
sph(1,'archer','a1');sph(1,'inf','i1');GPH[1]=bset('g1',[1,2,3,4]);FPH[1]=bset('f1',[1,2,3,4]);sph(1,'brig','b1');PHOTO[1].front.push(...bset('w1',[1,2,3,4]));const rph=(e,r,p,h,hip,work)=>{const st=bset(p,[1,2,3,4]);if(h){st.h=h;st.hip=hip;st.work=work}(RPH[e]=RPH[e]||{})[r]=st;return st};
/* people and soldiers of every age from the Iron Age on, from the supplied sheets: farmer, baker, smith, noble; knight, archer, infantry, cavalry */
rph(2,'farmer','fa2',0.765,0.551,1);rph(2,'baker','bk2',0.762,0,0.5);rph(2,'smith','sm2',0.786,0.563,1);rph(2,'noble','nb2',0.798,0,0);sph(2,'knight','k2',0.752,0.542);sph(2,'archer','a2',0.775,0);sph(2,'inf','i2',0.74,0.519);sph(2,'cav','c2',1.371,.78,'c2');rph(3,'farmer','fa3',0.786,0.563,1);rph(3,'baker','bk3',0.781,0.56,0.5);rph(3,'smith','sm3',0.802,0.572,1);rph(3,'noble','nb3',0.786,0,0);sph(3,'knight','k3',0.809,0.574);sph(3,'archer','a3',0.764,0);sph(3,'inf','i3',0.743,0.536);sph(3,'cav','c3',1.302,.78,'c3');rph(4,'farmer','fa4',0.735,0.533,1);rph(4,'baker','bk4',0.774,0,0.5);rph(4,'smith','sm4',0.774,0.557,1);rph(4,'noble','nb4',0.787,0,0);sph(4,'knight','k4',0.74,0.529);sph(4,'archer','a4',0.794,0);sph(4,'inf','i4',0.74,0.518);sph(4,'cav','c4',1.386,.78,'c4');rph(5,'farmer','fa5',0.764,0.551,1);rph(5,'baker','bk5',0.794,0.568,0.5);rph(5,'smith','sm5',0.795,0.568,1);rph(5,'noble','nb5',0.791,0,0);sph(5,'knight','k5',0.752,0.542);sph(5,'archer','a5',0.74,0);sph(5,'inf','i5',0.74,0.534);sph(5,'cav','c5',1.324,.78,'c5');rph(6,'farmer','fa6',0.742,0.537,1);rph(6,'baker','bk6',0.781,0.56,0.5);rph(6,'smith','sm6',0.783,0.561,1);rph(6,'noble','nb6',0.793,0.567,0);sph(6,'knight','k6',0.776,0.556);sph(6,'archer','a6',0.775,0);sph(6,'inf','i6',0.74,0.534);sph(6,'cav','c6',1.2,.78,'c6');rph(7,'farmer','fa7',0.72,0.516,1);rph(7,'baker','bk7',0.753,0.544,0.5);rph(7,'smith','sm7',0.773,0.556,1);rph(7,'noble','nb7',0.782,0.561,0);sph(7,'knight','k7',0.801,0.57);sph(7,'archer','a7',0.781,0);sph(7,'inf','i7',0.755,0.544);sph(7,'cav','c7',1.403,.78,'c7');rph(8,'farmer','fa8',0.761,0.549,1);rph(8,'baker','bk8',0.782,0.561,0.5);rph(8,'smith','sm8',0.777,0.558,1);rph(8,'noble','nb8',0.786,0.563,0);sph(8,'knight','k8',0.808,0.574);sph(8,'archer','a8',0.766,0);sph(8,'inf','i8',0.753,0.543);sph(8,'cav','c8',1.27,.78,'c8');rph(10,'farmer','fa10',0.789,0.565,1);rph(10,'baker','bk10',0.772,0.555,0.5);rph(10,'smith','sm10',0.752,0.543,1);rph(10,'noble','nb10',0.793,0.567,0);sph(10,'knight','k10',0.802,0.571);sph(10,'archer','a10',0.76,0);sph(10,'inf','i10',0.772,0.554);sph(10,'cav','c10',.8,.56);rph(11,'farmer','fa11',0.764,0.551,1);rph(11,'baker','bk11',0.782,0.561,0.5);rph(11,'smith','sm11',0.778,0.559,1);rph(11,'noble','nb11',0.775,0,0);sph(11,'knight','k11',0.805,0.572);sph(11,'archer','a11',0.774,0);sph(11,'inf','i11',0.806,0.573);sph(11,'cav','c11',.95,0);
GPH[2]=bset('g2',[1,2,3,4]);FPH[2]=bset('f2',[1,2,3,4]);sph(2,'brig','b2');PHOTO[2].front.push(...bset('w2',[1,2,3,4]));
/* the Modern Age has no sheet of its own yet and borrows the Industrial one. From Classical Antiquity on, commoners are a mix of farmers and smiths, brigands are armed farmers, generals are the heavy soldiers and founders the nobles */
RPH[9]=RPH[8];SPH[9]=SPH[8];
for(let e=3;e<=11;e++){const R=RPH[e],fa=R.farmer;if(!R.common){const cm=[...fa,...R.smith];cm.h=fa.h;cm.hip=fa.hip;cm.work=.6;R.common=cm}if(!SPH[e].brig)SPH[e].brig={set:fa,h:fa.h+.04,hip:fa.hip};if(!GPH[e])GPH[e]=SPH[e].knight.set;if(!FPH[e])FPH[e]=R.noble}
/*SPH-ADD*/
function photoSoldier(x,y,u,e,kcol,dir,ph,mv,sw,fall){const P=SPH[e]&&SPH[e][u];if(!P)return false;const im=P.set[(Math.abs(ph)*7|0)%P.set.length];if(!im.complete||!im.naturalWidth)return false;
 ctx.save();ctx.translate(x,y);ctx.strokeStyle=kcol;ctx.lineWidth=.035;ctx.beginPath();ctx.ellipse(0,0,.17,.06,0,0,6.283);ctx.stroke();
 if(P.mount){if(fall)ctx.rotate(dir*fall*1.3);ctx.scale(dir,1);BPH[P.mount]=BPH[P.mount]||{im:P.set,h:P.h,hip:P.hip};const o=photoBeast(P.mount,ph,mv&&!fall,0,sw,11);ctx.restore();return o}
 if(fall)ctx.rotate(dir*fall*1.45);const ok=photoFig(P.set,(sw?sw*.05*dir:0),0,ph,dir,mv&&!fall,P.h,fall?0:P.hip,sw?-sw*.12:0);ctx.restore();return ok}
/* Bronze Age chariot: a photographed car and driver behind a photographed horse */
const CH1=bset('ch1',[1,2]);
function chariot(x,y,kcol,dir,ph,mv,fall){const im=CH1[(Math.abs(ph)*7|0)%2];if(!im.complete||!im.naturalWidth)return false;const h=.95,w=h*im.naturalWidth/im.naturalHeight;
 ctx.save();ctx.translate(x,y);ctx.strokeStyle=kcol;ctx.lineWidth=.035;ctx.beginPath();ctx.ellipse(0,0,.5,.1,0,0,6.283);ctx.stroke();if(fall)ctx.rotate(dir*fall*1.2);ctx.scale(dir,1);
 E(-.3,0,w*.45,.05,'rgba(0,0,0,.28)');ctx.drawImage(im,-.3-w/2,-h+.015+(mv?Math.abs(Math.sin(time*13+ph))*.012:0),w,h);
 ctx.strokeStyle='#5a4028';ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(-.05,-.2);ctx.lineTo(.4,-.36);ctx.stroke();
 ctx.translate(.52,0);if(!photoBeast('horse',ph,mv,0,0,11)){ctx.restore();return false}ctx.restore();return true}
/* drawn stand-ins for characters that have no photographs yet */
function drawnFig(x,y,dir,ph,mv,fall,sc,o){ctx.save();ctx.translate(x,y);if(fall)ctx.rotate(dir*fall*1.4);ctx.scale(dir*sc,sc);ctx.lineCap='round';const g=mv?Math.sin(time*9+ph):0,sw=o.sw||0;
 E(0,.01,.16,.04,'rgba(0,0,0,.25)');
 Ln(-.05,-.3,-.05-g*.08,0,o.leg||'#3a2c20',.07);Ln(.05,-.3,.05+g*.08,0,o.leg||'#3a2c20',.07); /* legs */
 if(o.robe)P(o.body,[-.13,-.02,.13,-.02,.09,-.58,-.09,-.58]);else{ctx.fillStyle=o.body;ctx.fillRect(-.1,-.6,.2,.34)}
 if(o.trim){ctx.fillStyle=o.trim;ctx.fillRect(-.1,-.36,.2,.05)}
 Ln(-.1,-.55,-.17,-.34+g*.04,o.body,.06); /* back arm */
 C(0,-.69,.085,o.skin||'#e2b98f');
 if(o.hood)P(o.hood,[-.1,-.68,0,-.86,.1,-.68,.06,-.76,-.06,-.76]);if(o.hat){ctx.fillStyle=o.hat;ctx.fillRect(-.11,-.78,.22,.05);ctx.fillRect(-.07,-.86,.14,.09)}if(o.helm){ctx.fillStyle=o.helm;ctx.beginPath();ctx.arc(0,-.7,.095,3.14,6.283);ctx.fill()}
 if(o.ear)P(o.skin||'#e2b98f',[-.07,-.7,-.16,-.8,-.06,-.66]);if(o.beard)P(o.beard,[-.07,-.65,.07,-.65,0,-.5]);
 const ax=.1,ay=-.55,hx=.2+sw*.06,hy=-.4-sw*.12;Ln(ax,ay,hx,hy,o.body,.06); /* front arm */
 if(o.item)o.item(hx,hy,sw);ctx.restore()}
const DRAWNU={
 giant:(x,y,k,dir,ph,mv,sw,fall)=>drawnFig(x,y,dir,ph,mv,fall,2.3,{body:'#7a5a3a',trim:k,leg:'#5a4330',skin:'#c9a27a',beard:'#4a3424',sw,item:(hx,hy,s)=>{ctx.save();ctx.translate(hx,hy);ctx.rotate(-.5+s*.9);Ln(0,0,0,-.42,'#5a3d22',.06);E(0,-.48,.09,.13,'#4a3020');ctx.restore()}}),
 elf:(x,y,k,dir,ph,mv,sw,fall)=>drawnFig(x,y,dir,ph,mv,fall,.95,{body:'#2f7a46',trim:k,leg:'#3a4a2a',hood:'#256338',ear:1,sw:sw*.3,item:(hx,hy)=>{ctx.strokeStyle='#6b4a2a';ctx.lineWidth=.03;ctx.beginPath();ctx.arc(hx-.1,hy,.26,-1.1,1.1);ctx.stroke();ctx.strokeStyle='#e8e2d0';ctx.lineWidth=.012;ctx.beginPath();ctx.moveTo(hx+.02,hy-.23);ctx.lineTo(hx+.02,hy+.23);ctx.stroke()}}),
 spear:(x,y,k,dir,ph,mv,sw,fall)=>drawnFig(x,y,dir,ph,mv,fall,1,{body:k||'#6f8fd0',trim:'#d9d2bf',helm:'#b9c2ca',sw:sw*.4,item:(hx,hy,s)=>{Ln(hx-.12-s*.1,hy+.25,hx+.3+s*.25,hy-.5,'#6b4a2a',.03);P('#d8dde2',[hx+.3+s*.25,hy-.5,hx+.38+s*.25,hy-.64,hx+.24+s*.25,hy-.55]);E(-.12,-.42,.1,.15,'#8a2f2a');C(-.12,-.42,.03,'#e2c66a')}}),
 siege:(x,y,k,dir,ph,mv,sw,fall)=>drawnFig(x,y,dir,ph,mv,fall,1,{body:'#6b4a2a',trim:k,hat:'#3a2c20',sw,item:(hx,hy,s)=>{ctx.save();ctx.translate(hx,hy);ctx.rotate(-.3+s*1.1);Ln(0,.05,0,-.36,'#5a3d22',.04);ctx.fillStyle='#55595f';ctx.fillRect(-.1,-.46,.2,.12);ctx.restore()}}),
 healer:(x,y,k,dir,ph,mv)=>drawnFig(x,y,dir,ph,mv,0,.95,{body:'#f3f3ee',robe:1,trim:'#3f9a5a',hood:'#e2e2da',item:(hx,hy)=>{ctx.fillStyle='#8a5a2a';ctx.fillRect(hx-.06,hy,.13,.11);ctx.fillStyle='#c93a3a';ctx.fillRect(hx-.012,hy+.02,.03,.07);ctx.fillRect(hx-.03,hy+.04,.066,.03)}}),
 merchant:(x,y,k,dir,ph,mv)=>drawnFig(x,y,dir,ph,mv,0,.95,{body:'#8f3a80',trim:'#e2c66a',hat:'#5a2450',beard:'#3a2c20',item:(hx,hy)=>{E(hx,hy+.07,.07,.09,'#b98a3a');C(hx,hy-.02,.025,'#8a6420');C(hx+.03,hy+.08,.02,'#ffe07a')}}),
 scholar:(x,y,k,dir,ph,mv)=>drawnFig(x,y,dir,ph,mv,0,.95,{body:'#2f55a8',robe:1,trim:'#e2c66a',beard:'#d9d9d9',hat:'#1f3a78',item:(hx,hy)=>{ctx.fillStyle='#f0e6c8';ctx.fillRect(hx-.09,hy-.03,.18,.1);ctx.fillStyle='#b98a3a';ctx.fillRect(hx-.1,hy-.04,.02,.12);ctx.fillRect(hx+.08,hy-.04,.02,.12)}})};
function drawSoldier(x,y,u,e,kcol,dir,ph,mv,sw,fall,lod){
 if(DRAWNU[u]){DRAWNU[u](x,y,kcol,dir,ph,mv,sw||0,fall);return}
 if(UNITS[u].beast){beast(x,y,u,dir,ph,mv,lod,fall,sw);return}
 if(u==='cav'&&e===1&&chariot(x,y,kcol,dir,ph,mv,fall))return;
 if(photoSoldier(x,y,u,e,kcol,dir,ph,mv,sw,fall))return;
 if(u!=='knight'&&photoSoldier(x,y,'knight',e,kcol,dir,ph,mv,sw,fall))return;
 if(u!=='inf')photoSoldier(x,y,'inf',e,kcol,dir,ph,mv,sw,fall)}

/* ---------- animals ---------- */
const BEASTC={bear:'#6b4a30',lion:'#e0a83f',tiger:'#f08a2a',wolf:'#9aa0a6',puma:'#c99a6a',eagle:'#f3efe6',croc:'#5f9a45',elephant:'#8b8f96',boar:'#4a3628',snake:'#6f9a2a'};
const BL={bear:{len:.3,ht:.2,col:'#5a3d28',head:.085,ear:'round',tail:0,leg:.14},lion:{len:.28,ht:.15,col:'#c9973f',head:.075,ear:'round',tail:1,mane:'#8a5a22',leg:.14,tuft:1},tiger:{len:.3,ht:.15,col:'#e08a2a',head:.072,ear:'round',tail:1,stripes:1,leg:.14},
 wolf:{len:.22,ht:.11,col:'#7d8186',head:.055,ear:'point',tail:2,leg:.13,snout:1},puma:{len:.25,ht:.12,col:'#b98a5a',head:.06,ear:'round',tail:1,leg:.13}};
/* photographed beasts: a still side view made to walk — hind and fore quarters swing in turn, the body bobs */
const BPH={bear:{im:bset('bear',[1,2,3,4]),h:.4},lion:{im:bset('lion',[1,2,3,4]),h:.36},tiger:{im:bset('tiger',[1,2,3,4]),h:.34},wolf:{im:bset('wolf',[2,3,4]),h:.27},puma:{im:bset('puma',[1,2,3,4]),h:.27},croc:{im:bset('croc',[1,2,3,4]),h:.14,low:1},eagle:{im:bset('eagle',[1,2,3]),h:.34,fly:1},horse:{im:bset('horse',[1,2,3,4]),h:.68}};
function photoBeast(b,ph,mv,fall,sw,rate){const B=BPH[b];if(!B)return false;const im=B.im[(Math.abs(ph)*5|0)%B.im.length];if(!im.complete||!im.naturalWidth)return false;
 const IW=im.naturalWidth,IH=im.naturalHeight,h=B.h,w=h*IW/IH,t=time*(rate||8)+ph*2,wk=mv?Math.sin(t):0;
 if(B.fly){const alt=fall?0:.75,fl=fall?0:Math.sin(time*5+ph);E(0,0,w*.3,.04,'rgba(0,0,0,.2)');ctx.save();ctx.translate(0,-alt-h*.5+Math.sin(time*1.3+ph)*.04);ctx.rotate(.06*Math.sin(time*.9+ph));ctx.scale(1,1+fl*.13);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();return true}
 E(0,.005,w*.46,B.low?.03:.05,'rgba(0,0,0,.28)');
 if(B.low){ctx.save();ctx.translate(sw?sw*.05:0,0);ctx.rotate(wk*.025);ctx.scale(1+wk*.015,1);ctx.drawImage(im,-w/2,-h+.01,w,h);ctx.restore();return true}
 const HIP=B.hip||.56,bob=mv?Math.abs(Math.cos(t))*.012:0,top=-h+.012-bob,hy=top+h*HIP,lh=h*(1-HIP),lun=sw?sw*.06:0;
 ctx.save();ctx.translate(lun,0);
 for(let sd=0;sd<2;sd++){const sg=sd?1:-1,s2=wk*sg;ctx.save();ctx.translate(-w/2+sd*w/2,hy);ctx.transform(1,0,s2*.22,1,0,0);
  ctx.drawImage(im,sd*IW/2-(sd?1:0),IH*HIP-1,IW/2+1,IH*(1-HIP)+1,sd?-.003:0,-.003,w/2+.003,lh+.003);ctx.restore()}
 ctx.save();ctx.translate(0,hy);ctx.rotate(wk*.018-(sw?sw*.05:0));ctx.drawImage(im,0,0,IW,IH*HIP,-w/2,-h*HIP,w,h*HIP+.003);ctx.restore();
 ctx.restore();return true}
function beast(x,y,b,dir,ph,mv,lod,fall,sw){ctx.save();ctx.translate(x,y);if(fall){ctx.rotate(dir*fall*1.4)}ctx.scale(dir,1);ctx.lineCap='round';const g=mv?time*10+ph:0;
 if(lod>0&&photoBeast(b,ph,mv,fall,sw)){ctx.restore();return}
 if(b==='eagle'){const fl=Math.sin(time*7+ph),alt=fall?0:.7;E(0,0,.12,.04,'rgba(0,0,0,.18)');const yy=-alt-.1;
  P('#4a3424',[0,yy,-.34,yy-.08-fl*.16,-.26,yy+.05-fl*.05,-.05,yy+.05]);P('#5a4030',[0,yy,.34,yy-.08-fl*.16,.26,yy+.05-fl*.05,.05,yy+.05]);E(0,yy+.01,.06,.1,'#3a2a1e');C(0,yy-.09,.04,'#f3efe6');P('#e0b23a',[0,yy-.13,.02,yy-.1,-.02,yy-.1]);P('#f3efe6',[-.04,yy+.1,.04,yy+.1,0,yy+.17]);ctx.restore();return}
 if(b==='croc'){const wag=Math.sin(time*4+ph)*.05;E(0,.01,.34,.05,'rgba(0,0,0,.2)');P('#4f6b3a',[-.2,-.06,-.52,-.03+wag,-.2,-.01]);E(0,-.05,.24,.06,'#5a7a40');E(0,-.035,.22,.035,'#7d9a5a');
  const jaw=sw?sw*.06:0;P('#5a7a40',[.2,-.08,.46,-.06-jaw,.46,-.045-jaw,.2,-.04]);P('#4f6b3a',[.2,-.04,.45,-.035,.45,-.02,.2,-.01]);C(.22,-.095,.02,'#e0d24a');
  for(const lx of[-.12,.12]){Ln(lx,-.03,lx+(mv?Math.sin(g+lx*20)*.04:0),.01,'#4f6b3a',.04)}if(lod>1){ctx.fillStyle='#3f5a30';for(let i=0;i<6;i++)ctx.fillRect(-.18+i*.06,-.105,.03,.02);ctx.fillStyle='#fff';for(let i=0;i<4;i++)ctx.fillRect(.26+i*.05,-.045-jaw,.012,.018)}ctx.restore();return}
 if(b==='elephant'){const c='#8b8f96',d='#6f737a',wk=a=>mv?Math.sin(g*.6+a)*.06:0;E(0,.01,.5,.07,'rgba(0,0,0,.25)');
  for(const [lx,o] of [[-.26,0],[.22,3.1]])Ln(lx,-.45,lx+wk(o),-.01,d,.13);ctx.strokeStyle=d;ctx.lineWidth=.025;ctx.beginPath();ctx.moveTo(-.44,-.6);ctx.quadraticCurveTo(-.56,-.45,-.52,-.28);ctx.stroke();
  E(0,-.58,.44,.27,c);for(const [lx,o] of [[-.14,1.6],[.32,4.7]])Ln(lx,-.45,lx+wk(o),-.01,c,.13);
  C(.46,-.7,.19,c);E(.34,-.68,.13,.2,d);const tr=sw?sw*.12:Math.sin(time*2+ph)*.03;ctx.strokeStyle=c;ctx.lineWidth=.09;ctx.beginPath();ctx.moveTo(.6,-.64);ctx.quadraticCurveTo(.74,-.4,.68+tr,-.16-tr);ctx.stroke();
  ctx.strokeStyle='#f3efe0';ctx.lineWidth=.035;ctx.beginPath();ctx.moveTo(.54,-.56);ctx.quadraticCurveTo(.68,-.44,.8,-.52);ctx.stroke();C(.5,-.76,.018,'#1a1410');ctx.restore();return}
 if(b==='boar'){const c='#4a3628',d='#33251b',wk=a=>mv?Math.sin(g+a)*.05:0;E(0,.01,.27,.045,'rgba(0,0,0,.22)');
  for(const [lx,o] of [[-.14,0],[.12,3.1],[-.06,1.6],[.18,4.7]])Ln(lx,-.14,lx+wk(o),-.01,d,.045);E(0,-.2,.24,.13,c);
  ctx.fillStyle=d;for(let i=0;i<7;i++)P(d,[-.2+i*.055,-.3,-.17+i*.055,-.39,-.14+i*.055,-.3]);
  P(c,[.16,-.3,.4,-.2-(sw?sw*.03:0),.38,-.13,.16,-.1]);ctx.fillStyle='#d98a8a';ctx.fillRect(.37,-.2,.035,.07);P('#f3efe0',[.3,-.14,.34,-.24,.33,-.13]);C(.24,-.25,.014,'#1a1410');P(d,[.14,-.31,.17,-.4,.21,-.3]);
  Ln(-.23,-.24,-.29,-.3+Math.sin(time*6+ph)*.02,d,.02);ctx.restore();return}
 if(b==='snake'){const c='#6f9a2a',d='#4a6b1a';E(0,.01,.26,.03,'rgba(0,0,0,.2)');ctx.strokeStyle=c;ctx.lineWidth=.055;ctx.lineJoin='round';ctx.beginPath();const t0=mv?time*7+ph:ph;
  for(let i=0;i<=14;i++){const u=i/14,px=-.3+u*.48,py=-.04+Math.sin(u*9+t0)*.045*(1-u*.5);i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.quadraticCurveTo(.26,-.1,.24,-.24-(sw?sw*.05:0));ctx.stroke();
  ctx.strokeStyle=d;ctx.lineWidth=.014;ctx.setLineDash([.03,.05]);ctx.stroke();ctx.setLineDash([]);const hy=-.26-(sw?sw*.05:0);E(.27,hy,.055,.035,c);C(.29,hy-.01,.01,'#1a1410');
  ctx.strokeStyle='#c93a3a';ctx.lineWidth=.01;ctx.beginPath();ctx.moveTo(.32,hy);ctx.lineTo(.38,hy-.02);ctx.moveTo(.32,hy);ctx.lineTo(.38,hy+.02);ctx.stroke();ctx.restore();return}
 const B=BL[b],c2=shade(B.col,.72),by=-B.leg-B.ht*.6;E(0,.01,B.len*.95,.05,'rgba(0,0,0,.22)');
 const leg=(lx,o,c)=>{const a=mv?Math.sin(g+o)*.55:0;Ln(lx,by+B.ht*.3,lx+Math.sin(a)*.07,-.01,c,b==='bear'?.07:.045)};
 leg(-B.len*.7,0,c2);leg(B.len*.6,3.1,c2);
 if(B.tail){ctx.strokeStyle=B.col;ctx.lineWidth=B.tail===2?.06:.03;ctx.beginPath();ctx.moveTo(-B.len*.9,by);ctx.quadraticCurveTo(-B.len*1.4,by-(B.tail===2?.0:.1)+Math.sin(time*3+ph)*.03,-B.len*1.5,by+(B.tail===2?.08:-.12));ctx.stroke();if(B.tuft)C(-B.len*1.5,by-.12,.03,'#5a3d1a')}
 E(0,by,B.len,B.ht*.62,B.col);if(b==='bear')E(-B.len*.3,by-.03,B.len*.6,B.ht*.6,B.col);
 E(0,by+B.ht*.25,B.len*.8,B.ht*.3,shade(B.col,1.15));E(-B.len*.1,by-B.ht*.3,B.len*.7,B.ht*.2,shade(B.col,.86));
 if(lod>1){ctx.strokeStyle='rgba(20,12,6,.4)';ctx.lineWidth=.01;ctx.beginPath();ctx.ellipse(0,by,B.len,B.ht*.62,0,0,6.283);ctx.stroke();if(b==='bear'||b==='wolf'){ctx.strokeStyle=shade(B.col,.7);ctx.lineWidth=.008;ctx.beginPath();for(let i=-4;i<=4;i++){ctx.moveTo(i*B.len*.2,by-B.ht*.5);ctx.lineTo(i*B.len*.2-.015,by-B.ht*.36)}ctx.stroke()}}
 if(B.stripes){ctx.strokeStyle='#2a1a10';ctx.lineWidth=.018;ctx.beginPath();for(let i=-3;i<=3;i++){ctx.moveTo(i*B.len*.25,by-B.ht*.55);ctx.lineTo(i*B.len*.25-.02,by+B.ht*.1)}ctx.stroke()}
 leg(-B.len*.55,1.6,B.col);leg(B.len*.75,4.7,B.col);
 const hx=B.len*1.02,hy=by-B.ht*.35-(sw?sw*.03:0);
 if(B.mane){C(hx-.03,hy+.01,B.head*1.5,B.mane);C(hx-.07,hy+.05,B.head*1.2,B.mane)}
 C(hx,hy,B.head,B.col);
 if(B.ear==='point'){P(B.col,[hx-.04,hy-.03,hx-.03,hy-.1,hx,hy-.04]);P(B.col,[hx,hy-.04,hx+.02,hy-.1,hx+.035,hy-.03])}else{C(hx-.04,hy-B.head*.85,B.head*.32,c2);C(hx+.03,hy-B.head*.85,B.head*.32,c2)}
 E(hx+B.head*.8,hy+B.head*.3,B.head*(B.snout?.75:.55),B.head*.4,shade(B.col,1.2));C(hx+B.head*(B.snout?1.4:1.15),hy+B.head*.2,.014,'#1a1410');
 if(lod>1){C(hx+B.head*.35,hy-B.head*.15,.011,'#1a1410');if(sw>.6){R(hx+B.head*.7,hy+B.head*.5,.012,.025,'#fff');R(hx+B.head*1,hy+B.head*.5,.012,.025,'#fff')}}
 ctx.restore()}

/* ---------- trees ---------- */
function mkS(f){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.scale(2,2);f(g);return c}
function leafS(a,b,c){return mkS(g=>{const Q=[];for(let i=0;i<30;i++){const an=hash2(i,5)*6.283,rr=Math.sqrt(hash2(i,9))*15;Q.push([32+Math.cos(an)*rr*1.05,30+Math.sin(an)*rr*.85,4.5+hash2(i,2)*5.5])}Q.sort((p,q)=>p[1]-q[1]);
 g.fillStyle=a;g.beginPath();g.ellipse(32,34,20,16,0,0,7);g.fill();
 for(const p of Q){const gr=g.createRadialGradient(p[0]-p[2]*.4,p[1]-p[2]*.45,p[2]*.1,p[0],p[1],p[2]);gr.addColorStop(0,c);gr.addColorStop(.5,b);gr.addColorStop(1,a);g.fillStyle=gr;g.beginPath();g.arc(p[0],p[1],p[2],0,7);g.fill()}
 g.fillStyle='rgba(15,45,15,.2)';for(let i=0;i<40;i++){g.beginPath();g.arc(13+hash2(i,3)*38,14+hash2(i,9)*32,.5+hash2(i,4)*.6,0,7);g.fill()}
 g.fillStyle='rgba(215,245,160,.38)';for(let i=0;i<34;i++){g.beginPath();g.arc(13+hash2(i,31)*34,11+hash2(i,17)*26,.7+hash2(i,6)*.8,0,7);g.fill()}
 const sh=g.createLinearGradient(14,0,52,0);sh.addColorStop(0,'rgba(255,255,220,.10)');sh.addColorStop(.55,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,20,10,.28)');g.globalCompositeOperation='source-atop';g.fillStyle=sh;g.fillRect(0,0,64,64);g.globalCompositeOperation='source-over'})}
function pineS(a,b){return mkS(g=>{for(let i=0;i<5;i++){const y=52-i*9.5,w=19-i*3.4;g.fillStyle=a;g.beginPath();g.moveTo(32,y-19);for(let j=0;j<=6;j++){const x=32+w-(2*w)*j/6;g.lineTo(x,y-(j%2?3.2:0))}g.closePath();g.fill();
  g.fillStyle=b;g.beginPath();g.moveTo(32,y-19);for(let j=3;j<=6;j++){const x=32+w-(2*w)*j/6;g.lineTo(x,y-(j%2?3.2:0))}g.closePath();g.fill();
  g.strokeStyle='rgba(8,34,18,.45)';g.lineWidth=.7;g.beginPath();for(let j=-3;j<=3;j++){g.moveTo(32+j*w*.3,y-1);g.lineTo(32+j*w*.12,y-11)}g.stroke();
  g.fillStyle='rgba(190,230,170,.22)';g.beginPath();g.moveTo(32,y-19);g.lineTo(32-w*.8,y-2);g.lineTo(32-w*.45,y-3);g.closePath();g.fill()}})}
const TS=[leafS('#24531f','#3f8a35','#63ad4b'),leafS('#2a5c1c','#4f9433','#7fbb55'),pineS('#1e4d2e','#2f6d40'),pineS('#234f3a','#3a7a55')];
/* photographs of real trees: broadleaf = oak, birch; conifer = spruce, pine; four of each */
const TPH=[];['oak','birch','spruce','pine'].forEach(n=>{for(let i=1;i<=4;i++)TPH.push(mkIm('tr-'+n+'-'+i))});
const MPH=[];for(let i=1;i<=16;i++)MPH.push(mkIm('mer-'+i));
const TPHH=[1.3,1.35,1.35,1.65]; /* height of each kind, in units of the tree's size */
const tbuf=new Float32Array(5*30000);
function drawClutter(x0,y0,x1,y1){ctx.lineCap='round';const fl=[],rk=[],rd=[];
 ctx.strokeStyle='rgba(52,104,40,.8)';ctx.lineWidth=.017;ctx.beginPath();
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x,t=type[i];if(isWaterT(t)||townMask[i])continue;const r=rnd[i];
  if(t===GRASS||t===HILLS){for(let k=0;k<(t===GRASS?3:1);k++){const bx=x+hash2(x*5+k,y*3),by=y+hash2(x*2,y*7+k),sw=Math.sin(time*2.4+bx*1.3+by)*.022;for(let q=-1;q<=1;q++){ctx.moveTo(bx+q*.022,by);ctx.lineTo(bx+q*.05+sw,by-.085-(q===0?.035:0))}}
   if(t===GRASS&&r>.62)fl.push(x+hash2(x,y*11),y+hash2(x*13,y),(r*40|0)%3)}
  if(t===MARSH)for(let k=0;k<3;k++)rd.push(x+hash2(x*7+k,y),y+hash2(x,y*5+k));
  if((t===HILLS||t===TUNDRA||t===DESERT||t===SAND||t===MOUNT)&&r>.5)rk.push(x+hash2(x*3,y*17),y+hash2(x*19,y*3),.03+r*.05)}
 ctx.stroke();
 const FC=['#f4e04a','#f6f3ec','#e07fb0'];for(let i=0;i<fl.length;i+=3){C(fl[i],fl[i+1],.024,FC[fl[i+2]]);C(fl[i],fl[i+1],.009,'#c98a2a')}
 ctx.strokeStyle='#6f8a45';ctx.lineWidth=.02;ctx.beginPath();for(let i=0;i<rd.length;i+=2){const sw=Math.sin(time*2+rd[i]*2)*.03;ctx.moveTo(rd[i],rd[i+1]);ctx.lineTo(rd[i]+sw,rd[i+1]-.24)}ctx.stroke();
 ctx.strokeStyle='#6b4a2c';ctx.lineWidth=.035;ctx.beginPath();for(let i=0;i<rd.length;i+=2){const sw=Math.sin(time*2+rd[i]*2)*.03;ctx.moveTo(rd[i]+sw*.8,rd[i+1]-.2);ctx.lineTo(rd[i]+sw,rd[i+1]-.27)}ctx.stroke();
 for(let i=0;i<rk.length;i+=3){const q=rk[i+2];E(rk[i]+q*.3,rk[i+1]+q*.25,q*1.1,q*.45,'rgba(0,0,0,.22)');E(rk[i],rk[i+1],q,q*.7,'#8a8780');E(rk[i]-q*.25,rk[i+1]-q*.22,q*.5,q*.32,'#b3b0a8')}}
function drawTrees(x0,y0,x1,y1){let n=0;
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x,t=type[i];if(isWaterT(t)||(townMask[i]&&t!==FOREST))continue;const r=rnd[i];let c=0;
  if(t===FOREST)c=townMask[i]?(r>.5?1:0):r>.45?2:1; /* a settlement in a forest keeps about half its trees standing among the houses */else if(t===MOUNT)c=0;else{ /* scattered trees thicken toward a forest edge */
   let nf=0;if(x>0&&type[i-1]===FOREST)nf++;if(x<W-1&&type[i+1]===FOREST)nf++;if(y>0&&type[i-W]===FOREST)nf++;if(y<H-1&&type[i+W]===FOREST)nf++;
   const base=t===GRASS?.06:t===DESERT||t===SAND?0:.1;c=r>1-base-nf*.22?1:0}
  for(let k=0;k<c&&n<tbuf.length-5;k++){const bx=x+.15+.7*hash2(x*3+k,y),by=y+.3+.65*hash2(x,y*3+k+11),sz=.8+.5*hash2(x+k*7,y+5);
   const con=(t===TUNDRA||t===HILLS&&r>.5||vnoise(x*.13+9,y*.13)>.6)?2:0,g=.5+.5*Math.sin(x*.09+y*.06-time*1.1);
   const sw=(Math.sin(time*2.6+r*6.3+k*2)*.035+g*(.07+.035*Math.sin(time*5.3+x*.7+y)))*sz;
   const grp=con?(t===TUNDRA?(r>.8?1:0):vnoise(x*.19+40,y*.19+3)>.42?1:0):(vnoise(x*.19+40,y*.19+3)>.56?1:0); /* stands of one kind: oak or birch, spruce or pine */
   tbuf[n++]=bx;tbuf[n++]=by;tbuf[n++]=sw;tbuf[n++]=sz;tbuf[n++]=(con?8:0)+grp*4+(((r*9973|0)+k)&3)}}
 ctx.fillStyle='rgba(10,30,20,.22)';ctx.beginPath();for(let i=0;i<n;i+=5){const bx=tbuf[i]+.14*tbuf[i+3],by=tbuf[i+1]+.03,s=tbuf[i+3];ctx.moveTo(bx+.3*s,by);ctx.ellipse(bx,by,.3*s,.11*s,0,0,6.283)}ctx.fill();
 const ok=im=>im.complete&&im.naturalWidth>0;
 ctx.strokeStyle='#5b4127';ctx.lineWidth=.07;ctx.lineCap='butt';ctx.beginPath();for(let i=0;i<n;i+=5){if(ok(TPH[tbuf[i+4]]))continue;ctx.moveTo(tbuf[i],tbuf[i+1]);ctx.lineTo(tbuf[i]+tbuf[i+2]*.5,tbuf[i+1]-.4*tbuf[i+3])}ctx.stroke();
 const bend=n<=5*2600; /* up close each tree leans from its roots in the wind; from far away the whole tree shifts, which is much cheaper */
 for(let i=0;i<n;i+=5){const s=tbuf[i+3],c=tbuf[i+4],im=TPH[c];
  if(!ok(im)){ctx.drawImage(TS[(c>>3)*2+(c&1)],tbuf[i]-.5*s+tbuf[i+2],tbuf[i+1]-1.02*s,s,s);continue}
  const h=s*TPHH[c>>2],w=h*im.naturalWidth/im.naturalHeight,sw=tbuf[i+2]*1.25;
  if(bend){ctx.save();ctx.transform(1,0,-sw/h,1,tbuf[i],tbuf[i+1]);ctx.drawImage(im,-w/2,-h*.975,w,h);ctx.restore()}
  else ctx.drawImage(im,tbuf[i]-w/2+sw*.5,tbuf[i+1]-h*.975,w,h)}}

/* ---------- towns ---------- */
function drawWall(t,r,e,front,lod){if(e<2||e>7)return;const a0=front?0:Math.PI,a1=front?Math.PI:2*Math.PI,ry=r*.78,cy=t.y-.15;
 const col=e===2?'#7b5735':e<5?'#a9a59c':'#9c9a94',hw=e===2?.3:e>=5?.46:.38,gap=.13;
 ctx.lineCap='butt';ctx.strokeStyle=front?col:shade(col,.8);ctx.lineWidth=hw;
 if(front){ctx.beginPath();ctx.ellipse(t.x,cy-hw/2,r,ry,0,0,Math.PI/2-gap);ctx.stroke();ctx.beginPath();ctx.ellipse(t.x,cy-hw/2,r,ry,0,Math.PI/2+gap,Math.PI);ctx.stroke()}
 else{ctx.beginPath();ctx.ellipse(t.x,cy-hw/2,r,ry,0,a0,a1);ctx.stroke()}
 ctx.strokeStyle=shade(col,front?1.15:.95);ctx.lineWidth=.05;ctx.setLineDash(e===2?[.06,.08]:[.12,.1]);ctx.beginPath();ctx.ellipse(t.x,cy-hw-.02,r,ry,0,a0,a1);ctx.stroke();ctx.setLineDash([]);
 if(lod>1&&e>2){ctx.strokeStyle='rgba(0,0,0,.12)';ctx.lineWidth=.012;ctx.beginPath();ctx.ellipse(t.x,cy-hw*.5,r,ry,0,a0,a1);ctx.stroke()}
 if(e>=3){const nt=e>=5?8:4;for(let i=0;i<nt;i++){const a=i/nt*6.283+.4;if((Math.sin(a)>0)!==front)continue;const x=t.x+Math.cos(a)*r,y=cy+Math.sin(a)*ry;cyl(x,y,.22,hw+.3,col);if(e>=5)cone(x,y-hw-.3,.27,.34,'#6a4a40');else for(let q=-1;q<=1;q++)R(x+q*.14-.04,y-hw-.36,.08,.07,col)}}
 if(front){const gx=t.x,gy=cy+ry;box(gx-.32,gy,.64,.22,hw+.28,col,shade(col,1.12));ctx.fillStyle='#2e2a22';ctx.beginPath();ctx.arc(gx,gy-.22,.15,Math.PI,0);ctx.fill();ctx.fillRect(gx-.15,gy-.22,.3,.22)}}
/* each crop has its own look at four stages: 0 sown, 1 growing, 2 ripe, 3 harvested. Painted once into a small tile, then stretched over the field */
const CTILE={};
/* photographs of real fields: ripe grain for the cereals and vine rows for the vineyards, four of each; every field takes its own and a second one is laid faintly over it */
const FPHO={wheat:[],vine:[]};for(const n in FPHO)for(let i=1;i<=4;i++){const im=new Image();im.src='img/fld-'+n+'-'+i+'.jpg';FPHO[n].push(im)}
function cropTile(crop,st,v){const id=crop.id,cer=['emmer','barley','rye','oats','wheat'].includes(id),set=cer&&st===2?FPHO.wheat:id==='grapes'&&st>=1?FPHO.vine:null;
 if(!set||!set.every(im=>im.complete&&im.naturalWidth>0))return cropTile0(crop,st);
 v=(v|0)&3;const key=id+st+'p'+v;if(CTILE[key])return CTILE[key];const c=document.createElement('canvas');c.width=160;c.height=100;const g=c.getContext('2d'),base=cer?['wheat','emmer','oats','rye','barley'].indexOf(id):0;
 g.drawImage(set[(base+v)%4],0,0,160,100);g.globalAlpha=.3;g.drawImage(set[(base+v+(cer?1:2))%4],0,0,160,100);g.globalAlpha=1;
 if(id==='grapes'&&st===3){g.globalCompositeOperation='multiply';g.fillStyle='#e0a45a';g.fillRect(0,0,160,100);g.globalCompositeOperation='source-over'}
 if(id==='grapes'&&st===2){for(let k=0;k<90;k++){g.fillStyle=k%2?'#5a2f7a':'#4a2566';g.beginPath();g.arc(hash2(k,3)*160,hash2(k,7)*100,1.1,0,7);g.fill()}}
 return CTILE[key]=c}
function cropTile0(crop,st){const key=crop.id+st;if(CTILE[key])return CTILE[key];const c=document.createElement('canvas');c.width=160;c.height=100;const g=c.getContext('2d'),id=crop.id,rn=(a,b)=>hash2(a*7.3+st,b*3.1+id.length);
 const L=(x1,y1,x2,y2,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()},D=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()},El=(x,y,rx,ry,col,rot)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,7);g.fill()};
 g.lineCap='round';g.fillStyle=st===3?'#bfa878':'#74563a';g.fillRect(0,0,160,100);
 for(let y=4;y<100;y+=6)L(0,y,160,y,st===3?'rgba(120,95,55,.35)':'rgba(40,25,12,.28)',1.4);
 const cereal=['emmer','barley','rye','oats','wheat'].includes(id),tree=id==='olives',vine=id==='grapes';
 if(tree){for(let r=0;r<3;r++)for(let q=0;q<5;q++){const x=18+q*31+(r%2)*10,y=30+r*30;El(x+2,y+2,11,4,'rgba(0,0,0,.25)');L(x,y,x,y-9,'#5a4630',2.4);El(x,y-15,10,8.5,'#6f8468');El(x-3,y-17,6,5,'#93a88a');if(st===2)for(let k=0;k<7;k++)D(x-7+rn(q+k,r)*14,y-20+rn(k,q+r)*10,1.1,'#2c2a3a');if(st===3)for(let k=0;k<4;k++)D(x-8+rn(k,q)*16,y+1+rn(q,k)*3,1,'#2c2a3a')}return CTILE[key]=c}
 if(vine){for(let r=0;r<5;r++){const y=18+r*19;L(4,y-9,156,y-9,'rgba(60,45,30,.7)',.8);for(let x=8;x<160;x+=24)L(x,y,x,y-11,'#6a5238',1.8);
   for(let x=6;x<158;x+=5.5){const yy=y-8+rn(x,r)*5;if(st===0){L(x,yy+2,x+3,yy-1,'#5a4630',1)}else{D(x,yy,3.2,st===3?(rn(r,x)>.5?'#b5852f':'#9a4a2a'):(rn(x,r+1)>.5?'#4f8a3a':'#3f7430'));if(st===2&&rn(x,r+2)>.45){D(x,yy+4,1.7,'#5a2f7a');D(x+1.2,yy+5.6,1.4,'#6d3f92');D(x-.9,yy+5.8,1.3,'#4a2566')}}}}return CTILE[key]=c}
 if(st===3){for(let k=0;k<150;k++){const x=rn(k,1)*160,y=rn(k,2)*100;L(x,y,x+1,y-2.5,'rgba(150,120,60,.8)',.9)}
  if(cereal)for(let k=0;k<5;k++){const x=20+k*30,y=30+(k%2)*38;El(x+1,y+1,7,2.5,'rgba(0,0,0,.2)');g.fillStyle='#d9bd62';g.beginPath();g.moveTo(x-5,y);g.lineTo(x,y-13);g.lineTo(x+5,y);g.fill();L(x-3,y-7,x+3,y-7,'#8a6a30',1)}
  else for(let k=0;k<26;k++)El(rn(k,5)*160,rn(k,6)*100,4,2,'rgba(70,48,28,.55)');return CTILE[key]=c}
 if(st===0){for(let y=7;y<100;y+=6)for(let x=3+rn(y,1)*3;x<160;x+=5){L(x,y,x-.8,y-2.2,'#8fbf55',1);L(x,y,x+.9,y-2,'#7fb04a',1)}return CTILE[key]=c}
 const ripe=st===2,gr=crop.g,rc=crop.c;
 if(cereal){const hgt={emmer:9,barley:9,rye:13,oats:10,wheat:11}[id],sc=ripe?rc:(id==='rye'?'#8fa58a':gr),ec=ripe?shade(rc,.82):shade(gr,.8);
  for(let y=10;y<104;y+=5)for(let x=2+rn(y,2)*3;x<160;x+=3.4){const sw=(rn(x,y)-.5)*2.4,h2=hgt*(.85+rn(y,x)*.3);L(x,y,x+sw,y-h2,sc,1);
   if(id==='oats'){for(let k=0;k<3;k++)D(x+sw+(k-1)*1.6,y-h2+1+k*1.3,.9,ripe?'#e6d6a6':'#a9c070')}
   else{El(x+sw,y-h2-1.6,id==='wheat'?1.5:1.1,id==='rye'?3.4:2.6,ec,sw*.1);if(id==='barley'){L(x+sw,y-h2-3,x+sw-2.2,y-h2-7,ec,.5);L(x+sw,y-h2-3,x+sw+2.2,y-h2-7,ec,.5);L(x+sw,y-h2-3,x+sw,y-h2-7.5,ec,.5)}if(id==='emmer')L(x+sw-1,y-h2-1.6,x+sw+1,y-h2-1.6,shade(ec,.7),.6)}}}
 else if(id==='peas'){for(let y=14;y<104;y+=11)for(let x=5+rn(y,3)*4;x<160;x+=9){L(x-2.5,y,x,y-11,'#8a6a45',.9);L(x+2.5,y,x,y-11,'#8a6a45',.9);for(let k=0;k<5;k++)D(x-3+rn(x+k,y)*6,y-2-k*1.9,2,k%2?'#5f9a44':'#4a8438');if(!ripe)for(let k=0;k<2;k++)D(x-2+rn(k,x+y)*4,y-4-rn(x,k)*6,.9,'#f6f1f6');else for(let k=0;k<3;k++){const px=x-3+rn(k+2,x)*6,py=y-3-rn(y,k)*6;L(px,py,px+.6,py+3,'#b9d67a',1.3)}}}
 else if(id==='turnips'||id==='beet'){const bt=id==='beet';for(let y=13;y<104;y+=10)for(let x=6+((y/10)|0)%2*5;x<160;x+=10.5){for(let k=0;k<6;k++){const an=-1.57+(k-2.5)*.5,l=5+rn(x+k,y)*3;if(bt)L(x,y,x+Math.cos(an)*l*.55,y+Math.sin(an)*l*.55,'#a02a4a',1);g.save();g.translate(x+Math.cos(an)*l*.7,y+Math.sin(an)*l*.7);g.rotate(an);El(0,0,l*.55,bt?2.3:1.7,bt?(k%2?'#3f7a3a':'#4f8f44'):(k%2?'#5fa04a':'#73b558'));g.restore()}
   if(ripe){D(x,y+.5,2.6,bt?'#8f1f45':'#efe6ee');if(!bt){g.fillStyle='#9a4a9a';g.beginPath();g.arc(x,y+.5,2.6,3.3,6.1);g.fill()}}}}
 else if(id==='potato'){for(let y=12;y<104;y+=11){g.fillStyle='rgba(50,32,18,.5)';g.fillRect(0,y-1,160,4);for(let x=4+rn(y,4)*4;x<160;x+=8){for(let k=0;k<6;k++)D(x-3.5+rn(x,y+k)*7,y-2-rn(k,x)*5,2.2,ripe?(k%3?'#6f8a3a':'#9a9a45'):(k%2?'#2f6a30':'#3f7f3a'));if(!ripe&&rn(x,y)>.4){D(x+rn(y,x)*3-1.5,y-6,1.1,'#fff');D(x+rn(y,x)*3-1.5,y-6,.45,'#e6c22a')}}}
  if(ripe)for(let k=0;k<12;k++)El(rn(k,8)*160,6+rn(k,9)*90,2.2,1.6,'#c9a56a')}
 else if(id==='maize'){for(let y=18;y<106;y+=9)for(let x=4+rn(y,5)*4;x<160;x+=7){const h2=15+rn(x,y)*3,sc=ripe?'#b5a04a':'#4f9438';L(x,y,x,y-h2,sc,1.3);for(let k=0;k<3;k++){const yy=y-4-k*4,d=k%2?1:-1;g.strokeStyle=ripe?'#a8a04a':'#5fa844';g.lineWidth=1.1;g.beginPath();g.moveTo(x,yy);g.quadraticCurveTo(x+d*4,yy-3,x+d*6.5,yy+1.5);g.stroke()}
   L(x,y-h2,x-1.8,y-h2-3,'#d9c880',.7);L(x,y-h2,x+1.8,y-h2-3,'#d9c880',.7);if(ripe)El(x+1.6,y-h2*.55,1.5,3.4,'#f0c838',.25)}}
 return CTILE[key]=c}
function fieldDraw(t,f,crop,ph,lod){const fx=t.x+f.dx,fy=t.y+f.dy;ctx.save();ctx.translate(fx,fy);ctx.rotate(f.rot);
 const peren=crop.id==='grapes'||crop.id==='olives',st=ph<.18?0:ph<.55?1:ph<.86?2:3;
 R(-f.w/2-.03,-f.h/2-.03,f.w+.06,f.h+.06,'rgba(70,50,30,.35)');
 if(lod>0){ctx.drawImage(cropTile(crop,st,Math.abs(f.dx*7+f.dy*13)|0),-f.w/2,-f.h/2,f.w,f.h)}
 else{let col;if(peren)col='#8a9a5a';else if(st===0)col='#7a5c3c';else if(st===1)col=crop.g;else if(st===2)col=crop.c;else col='#cdbb8a';R(-f.w/2,-f.h/2,f.w,f.h,col)}
 ctx.restore()}
/* a town in decay: brown smog, rubble and weeds over the broken paving */
function decayHaze(t,S){const R=sprawlR(t),w=t.worn||0;ctx.save();
 for(let i=0;i<4;i++){const a=time*.12+i*1.7,ox=Math.cos(a)*R*.3,oy=Math.sin(a*1.2)*R*.18,g2=ctx.createRadialGradient(t.x+ox,t.y+oy,0,t.x+ox,t.y+oy,R*.9);g2.addColorStop(0,'rgba(70,52,34,'+(.18+w*.35).toFixed(2)+')');g2.addColorStop(1,'rgba(70,52,34,0)');ctx.fillStyle=g2;ctx.beginPath();ctx.arc(t.x+ox,t.y+oy,R*.9,0,7);ctx.fill()}
 if(S>=9){const n=Math.floor(20+w*70);for(let i=0;i<n;i++){const an=hsh(t.id*2+i)*6.283,r=R*Math.sqrt(hsh(t.id+i*5)),x=t.x+Math.cos(an)*r,y=t.y+Math.sin(an)*r*.8,q=tAt(x,y);if(isWaterT(q))continue;const k=i%3;ctx.fillStyle=k===0?'rgba(58,50,44,.85)':k===1?'rgba(84,110,52,.75)':'rgba(30,26,24,.7)';
   if(k===1){ctx.beginPath();ctx.arc(x,y,.12+hsh(i)*.14,0,7);ctx.fill()}else{ctx.beginPath();ctx.moveTo(x-.2,y+.06);ctx.lineTo(x-.05,y-.12-hsh(i)*.12);ctx.lineTo(x+.08,y-.04);ctx.lineTo(x+.22,y+.06);ctx.closePath();ctx.fill()}}}
 ctx.restore()}
/* a sick town lies under a drifting haze, with the dead marked by small crosses */
function plagueHaze(t,S){const D=PLAGUES.find(q=>q.id===t.plague.id),R=townRad(t)+2.5,x=t.x,y=t.y;ctx.save();
 for(let i=0;i<5;i++){const a=time*.25+i*1.26,ox=Math.cos(a)*R*.35,oy=Math.sin(a*1.3)*R*.2,g2=ctx.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,R*.75);g2.addColorStop(0,'rgba(120,150,60,'+(.06+.5*Math.min(.5,t.plague.I||.1)).toFixed(2)+')');g2.addColorStop(1,'rgba(120,150,60,0)');ctx.fillStyle=g2;ctx.beginPath();ctx.arc(x+ox,y+oy,R*.75,0,7);ctx.fill()}
 ctx.strokeStyle=D.col;ctx.globalAlpha=.55+.25*Math.sin(time*3);ctx.lineWidth=Math.max(1.5/S,.09);ctx.setLineDash([.5,.35]);ctx.beginPath();ctx.ellipse(x,y,R,R*.8,0,0,7);ctx.stroke();ctx.restore()}
function drawTown(t,S){if(t.plague)plagueHaze(t,S);const k=t.k,e=k.era,pop=tpop(t),tier=tierOf(t),lod=S<9?0:S<26?1:2;
 if(S<5.5){R(t.x-.7,t.y-.7,1.4,1.4,k.color);R(t.x-.42,t.y-.42,.84,.84,'#f3ead6');return}
 const n=clamp(Math.ceil(pop/PERHOUSE[e]),1,t.slots.length-10);
 if(t.drawN!==n){t.drawN=n;t.drawList=t.slots.slice(10,10+n).filter(s=>isLand(t.x+s.dx,t.y+s.dy)).sort((a,b)=>a.dy-b.dy)}
 const rad=townRad(t),walled=tier>=1&&n>=10;
 /* trodden ground and streets */
 let wooded=0;for(const o of [[0,0],[-2,0],[2,0],[0,-2],[0,2],[-3,-2],[3,2]])if(tAt(t.x+o[0],t.y+o[1])===FOREST)wooded++;wooded=wooded>=3&&e<9;
 /* in woodland the cleared ground is only a faint leaf-litter patch, and trees stand in front of the houses as well as behind */
 E(t.x,t.y-.1,rad*.92,rad*.72,wooded?'rgba(74,70,40,.16)':e>=8?'rgba(120,120,125,.35)':'rgba(150,125,90,.3)');
 if(lod>0&&n>6){ctx.strokeStyle=e>=8?'rgba(70,72,78,.6)':e>=3?'rgba(170,160,140,.7)':'rgba(120,95,60,.5)';ctx.lineWidth=.16;ctx.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.5;ctx.moveTo(t.x,t.y);ctx.lineTo(t.x+Math.cos(a)*rad,t.y-.1+Math.sin(a)*rad*.78)}ctx.stroke()}
 if(walled)drawWall(t,rad,e,false,lod);
 DKW=t.worn||0;const grow=clamp((n-4)/28,0,1),sp=t.buildings.slice(-8),items=t.drawList.map(s=>({y:t.y+s.dy,s}));
 sp.forEach((b,i)=>{const a=i/Math.max(3,sp.length)*6.283+.4,q=sp.length>4?1.25:1;items.push({y:t.y+Math.sin(a)*1.6*q,b,x:t.x+Math.cos(a)*2.3*q})});items.sort((a,b)=>a.y-b.y);
 for(const it of items){if(it.b)drawSpecial(it.b,it.x,it.y,k.color,lod);else drawHouse(t.x+it.s.dx,it.y,e,it.s.v,tier,lod,grow)}
 if(walled)drawWall(t,rad,e,true,lod);
 if(wooded){const nT=Math.min(16,6+Math.floor(rad*2.5)),id=t.id||1;for(let i=0;i<nT;i++){const an=hsh(id*3.7+i)*6.283,rr=rad*(.45+hsh(id+i*7.3)*.6),x=t.x+Math.cos(an)*rr,y=t.y+.25+Math.abs(Math.sin(an))*rr*.78,im=TPH[(i*5+id)&15];
   if(!im.complete||!im.naturalWidth||!isLand(x,y))continue;const sz=.9+.5*hsh(i*11+id),h=sz*TPHH[((i*5+id)&15)>>2],w=h*im.naturalWidth/im.naturalHeight,sw=Math.sin(time*2.6+i*2+id)*.04*sz;
   E(x+.14*sz,y+.03,.3*sz,.11*sz,'rgba(10,30,20,.22)');ctx.save();ctx.transform(1,0,-sw/h,1,x,y);ctx.drawImage(im,-w/2,-h*.975,w,h);ctx.restore()}}
 /* boats and the boatyard */
 if(t.shore){const sx=t.shore[0],sy=t.shore[1];for(let i=0;i<t.boats;i++)boatHull(sx+.9+i*.75,sy+.55+Math.sin(time*2+i)*.02,1.1,e>=1);
  if(t.boat){const p=t.boat.prog;R(sx-.45,sy+.05,.9,.05,'#7a5a36');ctx.strokeStyle='#8a6238';ctx.lineWidth=.03;ctx.beginPath();const ribs=Math.ceil(p*8);for(let i=0;i<ribs;i++){const rx=sx-.32+i*.09;ctx.moveTo(rx,sy+.04);ctx.quadraticCurveTo(rx+.02,sy-.14,rx+.05,sy-.18)}ctx.stroke();if(p>.5){ctx.fillStyle='rgba(107,74,44,'+(p-.3).toFixed(2)+')';ctx.beginPath();ctx.moveTo(sx-.36,sy-.02);ctx.quadraticCurveTo(sx,sy+.1,sx+.4,sy-.06);ctx.lineTo(sx+.32,sy-.12);ctx.lineTo(sx-.3,sy-.1);ctx.fill()}
   for(let i=0;i<Math.min(4,Math.ceil(p*4)+1);i++){ctx.lineCap='butt';Ln(sx-.9,sy+.2-i*.06,sx-.5,sy+.2-i*.06,'#7a5a36',.055)}}}
 /* villagers going about their day */
 if(S>=12){const want=Math.min(12,2+Math.floor(pop/8));while(t.amb.length<want){const r=Math.random(),pr=r<.5?'farmer':r<.62?'baker':r<.74?'smith':r<.8?'noble':'common';if(t.prof[pr]<1&&pr!=='farmer'&&pr!=='common'){t.amb.push({pr:'common',x:t.x,y:t.y,tx:t.x,ty:t.y,ph:Math.random()*9,w:0});continue}t.amb.push({pr,x:t.x,y:t.y,tx:t.x,ty:t.y,ph:Math.random()*9,w:0})}
  if(t.amb.length>want)t.amb.length=want;
  for(const a of t.amb){const d=Math.hypot(a.tx-a.x,a.ty-a.y);
   if(d<.08){a.w-=.016;if(a.w<=0){a.w=1+Math.random()*3;if(a.pr==='farmer'&&t.nf>0){const f=t.fields[(Math.random()*t.nf)|0];a.tx=t.x+f.dx+(Math.random()-.5)*.6;a.ty=t.y+f.dy+(Math.random()-.5)*.4}else{const an=Math.random()*6.283,r=Math.random()*rad*.8;a.tx=t.x+Math.cos(an)*r;a.ty=t.y+Math.sin(an)*r*.78}if(!isLand(a.tx,a.ty)){a.tx=a.x;a.ty=a.y}}}
   else{a.x+=(a.tx-a.x)/d*.014;a.y+=(a.ty-a.y)/d*.014;a.dir=a.tx<a.x?-1:1}
   if(S<48)mark(a.x,a.y-.95,a.pr,Math.max(4/S,.07));
   if(photoMan(a.x,a.y,a.ph,a.dir||1,d>=.08,d>=.08&&a.ty<a.y-.3,e,a.pr))continue;
   pman(a.x,a.y,a.ph,a.dir||1,d>=.08,e,a.pr)}}
}

/* ---------- battles ---------- */
/* shells, bombs, missiles and drones in flight, and where they land */
/* photographs of explosions, four of each: shell bursts, bomb fireballs with smoke, missile flashes with a shock ring, and the blue plasma of the Future ages */
const EXP={};['shell','bomb','missile','plasma'].forEach(n=>{EXP[n]=bset('ex-'+n,[1,2,3,4])});
/* one explosion at q = 0..1 of its life: a flash, a fireball that swells fast and then slows, and a fade as the smoke lifts */
function expl(x,y,kind,q,seed,sz){const im=EXP[kind][seed&3];if(!im.complete||!im.naturalWidth)return false;if(q>=1||q<0)return true;
 const g=1-Math.pow(1-Math.min(1,q*2.4),3),s=sz*(.22+.9*g)*(kind==='bomb'?1+q*.35:1),a=q<.5?1:Math.max(0,1-(q-.5)/.5),w=s*im.naturalWidth/im.naturalHeight;
 ctx.save();if(q<.2){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-q/.2;{const gr=ctx.createRadialGradient(x,y-.1,0,x,y-.1,sz*.55);gr.addColorStop(0,kind==='plasma'?'rgba(150,215,255,.7)':'rgba(255,236,190,.7)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y-.1,sz*.55,0,7);ctx.fill()}ctx.globalCompositeOperation='source-over'}
 ctx.globalAlpha=a;ctx.drawImage(im,x-w/2,y-s*(kind==='missile'||kind==='plasma'?.55:.82)-q*(kind==='bomb'?.6:.15),w,s);
 if(kind==='plasma'&&q<.6){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-q/.6)*.6;ctx.drawImage(im,x-w*.62,y-s*.68,w*1.24,s*1.24)}ctx.restore();return true}
function drawStrikes(S,vis){for(const s of strikes){if(s.rt===undefined)s.rt=time;const age=time-s.rt,dur=s.kind==='shell'?.9:s.kind==='bomb'?1.7:s.kind==='missile'?1.5:2;if(age>dur+1.3)continue;if(!vis(s.x1,s.y1,12)&&!vis(s.x0,s.y0,12))continue;
  const dx=s.x1-s.x0,dy=s.y1-s.y0,dist=Math.hypot(dx,dy)||1,p=Math.min(1,age/dur),lw=Math.max(.03,1.2/S);
  if(p<1){if(s.kind==='bomb'){/* a bomber crosses high above and lets go over the target */
     const px=s.x0+dx*(p*1.35-.1),py=s.y0+dy*(p*1.35-.1)-3.2,d=dx<0?-1:1;E(px,py+3.2,.5,.12,'rgba(0,0,0,.18)');ctx.save();ctx.translate(px,py);ctx.scale(d,1);P('#59626d',[-.55,0,.5,-.05,.62,.02,.5,.08,-.55,.07]);P('#454d57',[-.1,.02,.12,.02,-.2,.42,-.34,.42]);P('#454d57',[-.5,0,-.38,0,-.56,-.22,-.62,-.22]);ctx.restore();
     if(p>.62){const q=(p-.62)/.38;C(s.x1-dx*.03*(1-q),s.y1-3.2*(1-q*q),.07,'#22262c')}}
   else{const h=s.kind==='shell'?dist*.22:s.kind==='missile'?dist*.3:1.6,arc=q=>[s.x0+dx*q,s.y0+dy*q-(s.kind==='drone'?h*Math.min(1,q*6,(1-q)*6):4*h*q*(1-q))],a=arc(p);
    if(s.kind!=='shell'){ctx.strokeStyle=s.kind==='missile'?'rgba(235,235,235,.55)':'rgba(120,200,255,.35)';ctx.lineWidth=lw*2;ctx.beginPath();for(let q=Math.max(0,p-.35);q<=p;q+=.03){const b=arc(q);q===Math.max(0,p-.35)?ctx.moveTo(b[0],b[1]):ctx.lineTo(b[0],b[1])}ctx.stroke()}
    const b=arc(Math.max(0,p-.02)),an=Math.atan2(a[1]-b[1],a[0]-b[0]);ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(an);
    if(s.kind==='shell')E(0,0,.09,.04,'#1c1c20');else if(s.kind==='missile'){P('#e6e8ea',[-.22,-.035,.16,-.035,.26,0,.16,.035,-.22,.035]);P('#c23a2a',[-.22,-.035,-.3,-.09,-.14,-.035]);P('#c23a2a',[-.22,.035,-.3,.09,-.14,.035]);C(-.27,0,.05,'#ffb347')}
    else if(vehPhoto(['dstealth','dsurv','dquad'][((s.x0*7+s.y0*3)|0)%3],(s.x1+s.y1)|0,.75)){}
    else{P('#2b3138',[-.14,-.03,.14,-.03,.2,0,.14,.03,-.14,.03]);R(-.03,-.2,.05,.4,'#2b3138');C(.12,0,.02,'#7fd0ff')}ctx.restore()}}
  else{const q=(age-dur)/1.3,r=.25+q*1.1;if(expl(s.x1,s.y1,s.e>=11?'plasma':s.kind==='bomb'?'bomb':s.kind==='missile'?'missile':'shell',q,(s.x1*7+s.y1*3)|0,s.kind==='shell'?2:s.kind==='bomb'?3.2:2.8))continue;ctx.globalAlpha=Math.max(0,1-q*1.6);C(s.x1,s.y1-.1,r*.8,'#ffd27a');C(s.x1,s.y1-.1,r*.45,'#fff6d8');ctx.globalAlpha=Math.max(0,.75-q*.75);C(s.x1-.1,s.y1-.4-q*1.2,r*.9,'#4a4038');C(s.x1+.3,s.y1-.2-q*.9,r*.7,'#5b5048');C(s.x1,s.y1-.7-q*1.6,r*.6,'#6b6058');ctx.globalAlpha=1;
   if(q<.25&&s.kind!=='shell'){ctx.strokeStyle='rgba(255,240,200,'+(.6-q*2.4).toFixed(2)+')';ctx.lineWidth=lw*2;ctx.beginPath();ctx.ellipse(s.x1,s.y1,r*2.2,r*.8,0,0,7);ctx.stroke()}}}}
function battleVis(b){if(!b.vis)b.vis={A:[],D:[],dead:[],lt:time};const V=b.vis;
 let ta=0,td=0;for(const a of b.att)ta+=armySize(a);for(const a of b.def)td+=armySize(a);const sc=Math.min(1,46/Math.max(ta,td,1)); /* both sides shown at one scale, so the larger army looks larger */
 const sync=(list,arms,side)=>{const want={};for(const a of arms)for(const u in a.units)want[u]=(want[u]||0)+a.units[u];
  for(const u in want)want[u]=Math.ceil(want[u]*sc-.3);
  const have={};for(const f of list)have[f.u]=(have[f.u]||0)+1;
  for(const u in want)for(let i=have[u]||0;i<want[u];i++)list.push({u,side,ph:Math.random()*9,x:side*(2.6+Math.random()*1.6),y:(Math.random()-.5)*4.2,op:null,ch:-9,na:0});
  /* a soldier lost in the reckoning falls where he fights: by choice one who is locked in a duel, and the one who beat him is left standing */
  for(const u in have)while(have[u]>(want[u]||0)){let v=-1,best=-1;for(let i=0;i<list.length;i++){const f=list[i];if(f.u!==u)continue;const q=(f.op&&f.eng?2:f.op?1:0)+Math.random()*.9;if(q>best){best=q;v=i}}
   if(v<0)break;const f=list[v];list.splice(v,1);have[u]--;f.gone=true;V.dead.push({u:f.u,x:b.x+f.x,y:b.y+f.y,t:time,side,k:arms[0]?arms[0].k:null});
   const o=f.op;if(o&&!o.gone){o.ch=time;if(o.op===f)o.op=null}}};
 sync(V.A,b.att,1);sync(V.D,b.def,-1);if(V.dead.length>70)V.dead.splice(0,V.dead.length-70);
 /* every soldier seeks out an enemy of his own, closes with him and fights him; spare men join a fight already going */
 const dt=clamp(time-V.lt,0,.08);V.lt=time;const all=V.A.concat(V.D);
 for(const f of all){f.na=0;if(f.op&&f.op.gone)f.op=null}for(const f of all)if(f.op)f.op.na++;
 const step=(list,foes)=>{const melee=list.some(f=>f.u!=='archer');list.forEach((f,i)=>{const holds=f.u==='archer'&&melee&&!(f.op&&f.op.op===f&&f.eng);
   if(holds&&f.op&&f.op.op!==f)f.op=null;
   if(!f.op&&!holds&&foes.length&&time-f.ch>.7){let bo=null,bd=1e9;for(const o of foes){const d=Math.hypot((o.x-f.x)*.6,(o.y-f.y)*1.8)+o.na*3;if(d<bd){bd=d;bo=o}}
    if(bo){f.op=bo;bo.na++;if(!bo.op)bo.op=f}}
   let tx,ty;if(f.op){const o=f.op,gang=o.op!==f;tx=o.x+f.side*.42;ty=gang?o.y+(f.ph%2<1?.3:-.3):(o.y+f.y)/2}else{tx=f.side*(holds?2.6+(i%3)*.4:1.6+(i%4)*.45);ty=f.y}
   const dx=tx-f.x,dy=ty-f.y,d=Math.hypot(dx,dy),sp=(f.u==='cav'||UNITS[f.u].beast?2.3:1.45)*(.4+(f.ph%1)*1.2)*dt; /* some rush ahead and some hang back, so the duels are scattered over the field */
   if(d>.04){const m=Math.min(sp,d)/d;f.x+=dx*m;f.y+=dy*m;f.mv=d>.12}else f.mv=false;
   /* fighters keep clear of everyone but their own opponent, so each duel can be seen on its own */
   for(const o of all){if(o===f||o===f.op||o.op===f)continue;const qx=f.x-o.x,qy=f.y-o.y,q=qx*qx+qy*qy*2.2;if(q<.3&&q>1e-4){const m=(.55-Math.sqrt(q))*dt*2.4/Math.sqrt(q);f.x+=qx*m;f.y+=qy*m}}
   f.x=clamp(f.x,-4.3,4.3);f.y=clamp(f.y,-2.3,2.3);f.eng=!!f.op&&Math.hypot(f.op.x-f.x,f.op.y-f.y)<.7})};
 step(V.A,V.D);step(V.D,V.A);return V}
function drawBattle(b,S){const V=battleVis(b),lod=S<9?0:S<26?1:2,ak=b.att[0]?b.att[0].k:null,dk=b.town?b.town.k:(b.def[0]?b.def[0].k:null);if(!dk)return;
 if(S<7){C(b.x,b.y,5/S+Math.sin(time*8)*1.5/S,'rgba(255,200,80,.9)');return}
 E(b.x,b.y+.2,4.7,2.6,'rgba(120,95,60,.26)');
 /* from the Industrial Age battles are fought with shells, bombs and missiles; Future armies fight with blue plasma */
 {const be=Math.max(ak?ak.era:0,dk.era);if(be>=8)for(let i=0;i<(be>=10?4:3);i++){const T=1.5+i*.41,pz=(time+i*.9+((b.x*3.1+b.y*1.7)%1))/T,q=pz%1,n=Math.floor(pz);expl(b.x+(hsh(n*7+i)-.5)*5,b.y+(hsh(n*13+i+3)-.5)*2.4,be>=11?'plasma':be>=10?(i%2?'missile':'shell'):i%2?'bomb':'shell',q,n+i,be>=11?2.1:be>=10?1.8:1.5)}}
 for(const d of V.dead){const age=time-d.t;if(age>9)continue;ctx.globalAlpha=clamp(1-(age-5)/4,0,1);drawSoldier(d.x,d.y,d.u,d.k?d.k.era:0,d.k?d.k.color:'#888',d.side>0?-1:1,1,0,0,Math.min(1,age*2.5),lod);ctx.globalAlpha=1}
 const all=[];
 const place=(list,side,k,foes)=>{for(const f of list){const sw=f.eng?(Math.sin(time*7+f.ph*3)+1)/2:0,o=f.op,ca=time-f.ch,hop=ca<.8?Math.abs(Math.sin(ca*11))*.16*(1-ca/.8):0;
   f.px=b.x+f.x-(o&&f.eng&&sw>.75?Math.sign(f.x-o.x)*.1:0);f.py=b.y+f.y;all.push({f,side,k,sw,hop,foes,dir:o?(o.x<f.x?-1:1):-side})}};
 if(ak)place(V.A,1,ak,V.D);place(V.D,-1,dk,V.A);all.sort((p,q)=>p.f.py-q.f.py);
 for(const o of all){const f=o.f;drawSoldier(f.px,f.py-o.hop,f.u,o.k.era,o.k.color,o.dir,f.ph,f.mv||f.eng,o.sw,0,lod);
  /* archers, and later the men with firearms, pick a target of their own and shoot at it */
  if(f.u==='archer'&&!f.eng&&lod>0&&o.foes.length){const n=Math.floor(time*.9+f.ph),p=(time*.9+f.ph)%1,tg=o.foes[Math.floor(hsh(n*5+f.ph*11)*o.foes.length)%o.foes.length],tx=b.x+tg.x,ty=b.y+tg.y-.3,gun=o.k.era>=7;
   if(gun){if(p<.18){Ln(f.px,f.py-.4,f.px+(tx-f.px)*(p/.18),f.py-.4+(ty-f.py+.4)*(p/.18),'rgba(255,225,130,.85)',.02);C(f.px+o.dir*.2,f.py-.42,.07,'rgba(255,240,170,'+(1-p/.18).toFixed(2)+')')}}
   else{const ax=f.px+(tx-f.px)*p,ay=f.py-.35+(ty-f.py+.35)*p-Math.sin(p*Math.PI)*.8,sl=Math.cos(p*Math.PI)*.1;Ln(ax,ay,ax-Math.sign(tx-f.px)*.12,ay+sl,'#d9cfa8',.018)}}
  /* where two fighters meet: a spark on each blow and the dust they kick up */
  const op=f.op;if(op&&f.eng&&(op.op!==f||o.side>0)&&lod>0){const mx=(f.px+b.x+op.x)/2,my=(f.py+b.y+op.y)/2,ph=(time*1.75+f.ph*.48)%1;
   if(ph<.22){ctx.strokeStyle='rgba(255,238,160,'+(1-ph/.22).toFixed(2)+')';ctx.lineWidth=.022;ctx.beginPath();for(let q=0;q<5;q++){const an=q*1.257+f.ph,r=.05+ph*.5;ctx.moveTo(mx,my-.34);ctx.lineTo(mx+Math.cos(an)*r,my-.34+Math.sin(an)*r)}ctx.stroke()}
   const dp=(time*.8+f.ph)%1;C(mx+(dp-.5)*.3,my-.03-dp*.22,.08+dp*.2,'rgba(170,150,120,'+(.2*(1-dp)).toFixed(2)+')')}}
 /* commanders behind their lines */
 if(ak){const g=b.att.find(a=>!a.pack);if(g)drawGeneral(b.x+5,b.y-.2,ak,-1,g.ph,false,lod)}
 {const g=b.def.find(a=>!a.pack);if(g)drawGeneral(b.x-5,b.y-.2,dk,1,g.ph,false,lod)}}
function drawGeneral(x,y,k,dir,ph,mv,lod){const col=k?k.color:'#ddd',e=k?k.era:0;
 if(GPH[e]&&photoFig(GPH[e],x,y,ph,dir,mv,.88,.6)){ctx.strokeStyle='#5a3d22';ctx.lineWidth=.03;ctx.beginPath();ctx.moveTo(x-.3*dir,y);ctx.lineTo(x-.3*dir,y-1.05);ctx.stroke();const w=Math.sin(time*4+ph)*.03;P(col,[x-.3*dir,y-1.05,x-.3*dir+.3*dir,y-.99+w,x-.3*dir,y-.86]);return}
}
function drawArmy(a,S){const lod=S<9?0:S<26?1:2,k=a.k,col=k?k.color:'#ddd';
 /* an army that shuffles on the spot must not flip its whole formation from side to side, nor start and stop walking, many times a second */
 const want=a.dir||1;if(a.vdir===undefined)a.vdir=want;if(want!==a.vdir){if(a.fs===undefined||a.fs>time)a.fs=time;if(time-a.fs>.7){a.vdir=want;a.fs=undefined}}else a.fs=undefined;if(a.mv)a.mvT=time;
 if(a.mvT>time)a.mvT=undefined;const dir=a.vdir,mv=time-(a.mvT===undefined?-9:a.mvT)<.35;
 if(a.state==='battle')return;
 if(S<12){const r=Math.max(4.2/S,.15),us=[];let tt=0;for(const u in a.units)tt+=a.units[u];for(const u in a.units){const n=Math.min(6,Math.ceil(a.units[u]/Math.max(1,tt)*10-.3));for(let i=0;i<n;i++)us.push(u)}
  us.forEach((u,i)=>{const cx=a.x-dir*(r*2.6+Math.floor(i/3)*r*2.5),cy=a.y+(i%3-1)*r*2.4;if(UNITS[u].beast)mark(cx,cy,'beast',r,BEASTC[u]);else mark(cx,cy,u,r,u==='inf'?col:null)});
  if(!a.pack){mark(a.x,a.y,'general',r*1.5,'#e02b2b');C(a.x-r*.2,a.y+r*.1,r*.45,col)}return}
 const onW=!isLand(a.x,a.y),units=[];let tot=0;for(const u in a.units)tot+=a.units[u];const sc=tot>40?40/tot:1;
 for(const u in a.units){const n=Math.ceil(a.units[u]*sc-.3);for(let i=0;i<n;i++)units.push(u);}
 /* each man keeps his own face: it depends on his place within his own troop type, not on how many of the other types stand before him */
 const seen={},own=units.map(u=>{seen[u]=(seen[u]||0)+1;return seen[u]*1.7+u.length*.31});
 if(onW){const nb=Math.min(5,1+Math.floor(units.length/8));for(let i=0;i<nb;i++)boatHull(a.x-i*.7*dir,a.y+(i%2)*.4,1.5,k&&k.era>=1);if(!a.pack)drawGeneral(a.x,a.y-.05,k,dir,a.ph,false,lod);return}
 const wide=lod>1&&!!SPH[k?k.era:-1],per=wide?4:8;
 units.forEach((u,i)=>{const c=i%per,r=Math.floor(i/per),ux=a.x-dir*(.5+r*(wide?.62:.36)+(wide&&c%2?.3:0))-(a.pack?hash2(i,3)*.5:0),uy=a.y+(c-(per-1)/2)*(wide?.4:.3)+(a.pack?hash2(i,7)*.3:0);
  if(u==='eagle'||UNITS[u].beast)beast(ux,uy,u,dir,i*1.3,mv,lod);else drawSoldier(ux,uy,u,k.era,col,dir,own[i],mv,0,0,lod)});
 if(!a.pack)drawGeneral(a.x,a.y,k,dir,a.ph,mv,lod)}

/* ---------- everything else that walks ---------- */
function drawAgent(a,S){if(a.kind==='mer')return; /* mer-warriors are drawn with the water things below */
 const lod=S<9?0:S<26?1:2,mv=!!a.mv;
 if(a.kind==='job'){if(S<12){mark(a.x,a.y-(S>=7?.2:0),a.j,Math.max(4.6/S,.16));return}if(S<48)mark(a.x,a.y-.95,a.j,Math.max(4/S,.07));DRAWNU[a.j](a.x,a.y,null,a.dir||1,a.ph,mv);return}
 const want=a.dir||1;if(a.vdir===undefined)a.vdir=want;if(want!==a.vdir){if(a.fs===undefined||a.fs>time)a.fs=time;if(time-a.fs>.45){a.vdir=want;a.fs=undefined}}else a.fs=undefined;const dir=a.vdir;
 const rk=a.kind==='beast'?'beast':a.kind==='settler'?'founder':roleOf(a);
 if(S<12){mark(a.x,a.y-(S>=7?.2:0),rk,Math.max(4.6/S,.16),a.kind==='beast'?BEASTC[a.b]:a.kind==='settler'?a.k.color:null);return}
 if(a.kind!=='beast')drawBeingOnWater(a.x,a.y,1);
 if(S<48&&a.kind!=='beast')mark(a.x,a.y-(a.kind==='miner'?.72:.95),rk,Math.max(4/S,.07));
 switch(a.kind){
 case 'founder':{const fe=kingdoms.length?Math.min(...kingdoms.map(k=>k.era)):0;if(FPH[fe])photoFig(FPH[fe],a.x,a.y,a.ph,dir,mv,.84,.6);break}
 case 'settler':{const se=a.k.era;for(let i=0;i<5;i++)pman(a.x-dir*(.34+i*.26),a.y+.14*(i%2?1:-1),a.ph+i,dir,mv,se,i<3?'farmer':'common');
  if(FPH[se]&&photoFig(FPH[se],a.x,a.y,a.ph,dir,mv,.84,.6)){ctx.strokeStyle='#5a3d22';ctx.lineWidth=.03;ctx.beginPath();ctx.moveTo(a.x-.26*dir,a.y);ctx.lineTo(a.x-.26*dir,a.y-1);ctx.stroke();P(a.k.color,[a.x-.26*dir,a.y-1,a.x+.04*dir,a.y-.94+Math.sin(time*4+a.ph)*.03,a.x-.26*dir,a.y-.82])}break}
 case 'civ':pman(a.x,a.y,a.ph,dir,mv,a.town?a.town.k.era:0,a.pr);break;
 case 'recruit':pman(a.x,a.y,a.ph,dir,mv,a.town?a.town.k.era:(a.army&&a.army.k?a.army.k.era:0),a.pr);break;
 case 'miner':{const sg=a.swing?Math.sin(time*9+a.ph)*.07:0;if(sg){ctx.save();ctx.translate(a.x,a.y);ctx.rotate(dir*sg);ctx.translate(-a.x,-a.y)}photoFig(a.carry?DWS:DWP,a.x,a.y,a.ph,dir,mv,.56,.74);if(sg)ctx.restore()}
  if(a.swing&&lod>0){const ph=(time*3+a.ph)%1;C(a.x+dir*.25,a.y-.1-ph*.2,.02,'#ddd');C(a.x+dir*.32,a.y-.05-ph*.12,.015,DEPC[a.ore.d])}break;
 case 'wood':{const sw=a.swing?(Math.sin(time*8+a.ph)+1)/2:0,we=a.town?a.town.k.era:0;pman(a.x,a.y,a.ph,dir,mv,we,'farmer',a.swing?(sw-.35)*.24:0);
  /* the axe in his hands as he chops, chips flying; the log on his shoulder as he carries it home */
  if(a.swing){const an=-1.9+sw*1.6,hx=a.x+dir*.12,hy=a.y-.42,tx=hx+dir*Math.cos(an)*.34,ty=hy+Math.sin(an)*.34;Ln(hx,hy,tx,ty,'#6b4a2a',.03);P('#b9c0c7',[tx,ty-.05,tx+dir*.09,ty-.02,tx+dir*.08,ty+.07,tx,ty+.04]);if(sw>.8)for(let i=0;i<3;i++)C(a.x+dir*(.3+hsh(i+a.ph)*.14),a.y-.12-hsh(i*3+a.ph)*.18,.016,'#d9b98a')}
  if(a.log){ctx.fillStyle='#7a5230';ctx.fillRect(a.x-.24,a.y-.66,.48,.1);C(a.x+.24,a.y-.61,.05,'#d9b98a')}break}
 case 'sorc':{if(a===selSorc){ctx.strokeStyle='rgba(140,240,160,'+(.6+.3*Math.sin(time*6)).toFixed(2)+')';ctx.lineWidth=.05;ctx.beginPath();ctx.ellipse(a.x,a.y,.4,.16,0,0,6.283);ctx.stroke();ctx.strokeStyle='rgba(140,240,160,.25)';ctx.lineWidth=.04;ctx.setLineDash([.6,.5]);ctx.beginPath();ctx.arc(a.x,a.y,16,0,6.283);ctx.stroke();ctx.setLineDash([])}
  if(a.fx&&time-a.fx<3){const p=(time-a.fx)/3;for(let i=0;i<3;i++){const q=(p+i*.2)%1;ctx.strokeStyle='rgba(140,240,160,'+(.8*(1-q)).toFixed(2)+')';ctx.lineWidth=.12;ctx.beginPath();ctx.arc(a.x,a.y,q*16,0,6.283);ctx.stroke()}}
  {const cs=a.fx&&time-a.fx<3;if(photoFig(cs?SCA:SOR,a.x,a.y,a.ph,dir,mv,.82,0,cs?Math.sin(time*6)*.03:0)){if(!cs)for(let i=0;i<3;i++){const q=time*1.5+i*2.1;C(a.x+Math.cos(q)*.3,a.y-.4+Math.sin(q*1.3)*.2,.018,'rgba(160,255,180,.8)')}break}}
  break}
 case 'beast':if(a.b==='croc'||isLand(a.x,a.y)||a.b==='eagle')beast(a.x,a.y,a.b,dir,a.ph,mv,lod);else{boatHull(a.x,a.y,.1,0);beast(a.x,a.y,a.b,dir,a.ph,mv,lod)}break}
}
function drawOre(x,y,d,lod){const cx=x+.5,cy=y+.62;E(cx,cy+.04,.3,.08,'rgba(0,0,0,.2)');P('#7d7a74',[cx-.28,cy+.04,cx-.2,cy-.2,cx-.02,cy-.28,cx+.1,cy+.04]);P('#96938c',[cx-.04,cy+.04,cx+.06,cy-.18,cx+.22,cy-.14,cx+.3,cy+.04]);P('#6a6761',[cx-.14,cy+.06,cx-.08,cy-.08,cx+.08,cy-.1,cx+.14,cy+.06]);
 const c=DEPC[d];C(cx-.14,cy-.12,.045,c);C(cx+.1,cy-.08,.05,c);C(cx,cy-.02,.035,c);if(lod>1){C(cx-.2,cy-.02,.025,c);C(cx+.2,cy-.02,.03,c);C(cx-.13,cy-.13,.015,'rgba(255,255,255,.7)')}}

let selSorc=null,hoverBrush=null;
/* ---- the motor age and after: paved ground, road networks, traffic and aircraft ---- */
function hsh(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
const NET={t:-9,segs:[],n:-1};
function sprawlR(t){return townRad(t)+(t.k.era>=11?2.5+Math.min(7,Math.log10(tpop(t)+10)*1.5):t.k.era>=10?1.5+Math.min(3,Math.log10(tpop(t)+10)*.6):.6)}
function roadNet(){if(time-NET.t<3&&NET.t<=time&&NET.n===towns.length)return NET.segs;NET.t=time;NET.n=towns.length;const segs=[],seen=new Set(),mod=towns.filter(t=>t.k.era>=9);
 for(const t of mod){const near=mod.filter(o=>o!==t).map(o=>[(o.x-t.x)**2+(o.y-t.y)**2,o]).filter(q=>q[0]<80*80).sort((p,q)=>p[0]-q[0]).slice(0,t.k.era>=11?4:3);
  for(const [d2,o] of near){const key=Math.min(t.id,o.id)+'_'+Math.max(t.id,o.id);if(seen.has(key))continue;seen.add(key);if(!landLine(t.x,t.y,o.x,o.y))continue;segs.push({x0:t.x,y0:t.y,x1:o.x,y1:o.y,len:Math.sqrt(d2),era:Math.min(t.k.era,o.k.era),id:t.id*7+o.id})}
  /* streets running out from the town into its suburbs */
  const e=t.k.era,ns=e>=11?8:e>=10?6:4,R=sprawlR(t)+(e>=11?5:3);for(let i=0;i<ns;i++){const an=i/ns*6.283+hsh(t.id)*3,x1=t.x+Math.cos(an)*R,y1=t.y+Math.sin(an)*R*.8;if(landLine(t.x,t.y,x1,y1))segs.push({x0:t.x,y0:t.y,x1,y1,len:R,era:e,id:t.id*31+i,loc:1,w:t.worn||0})}}
 NET.segs=segs;return segs}
const CARC=['#c8362f','#2f5fa8','#e8e6df','#1f2328','#d9a514','#4d7a4a','#8f9499','#7a2f8f'];
const PVI=['a','b'].map(n=>{const im=new Image();im.src='img/pv-'+n+'.webp';return {im,pat:null}});
function drawPaving(S,vis){for(const t of towns){const e=t.k.era;if(e<9||!vis(t.x,t.y,16))continue;const R=sprawlR(t);
  /* paving covers only the dry, buildable land inside the city's reach: never sea, lakes, rivers or mountains */
  {const key=R.toFixed(1)+'_'+terrV;if(!t.pv||t.pv.key!==key){const p=new Path2D(),cx=Math.floor(t.x),cy=Math.floor(t.y),rr=Math.ceil(R);for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=W||y>=H)continue;if(((x+.5-t.x)/R)**2+((y+.5-t.y)/(R*.8))**2>1)continue;const ty=type[y*W+x];if(isWaterT(ty)||ty===MOUNT)continue;p.rect(x-.02,y-.02,1.04,1.04)}t.pv={key,path:p}}}
  ctx.save();ctx.clip(t.pv.path);
  const dk=(t.worn||0)>=.2,pv=PVI[e>=10?1:0];
  /* photographed asphalt under the whole city, tinted darker for the Future and brown where the city is falling apart */
  if(S>=5&&pv.im.complete&&pv.im.naturalWidth){if(!pv.pat)pv.pat=ctx.createPattern(pv.im,'repeat');pv.pat.setTransform(new DOMMatrix([5/512,0,0,5/512,0,0]));ctx.fillStyle=pv.pat;ctx.fillRect(t.x-R,t.y-R,R*2,R*2);
   ctx.fillStyle=dk?'rgba(66,52,38,.5)':e>=11?'rgba(28,36,52,.5)':e>=10?'rgba(60,62,66,.18)':'rgba(40,40,42,.12)';ctx.fillRect(t.x-R,t.y-R,R*2,R*2)}
  else{ctx.fillStyle=dk?'rgba(66,58,50,.86)':e>=11?'rgba(70,76,86,.82)':'rgba(96,98,100,.6)';ctx.fillRect(t.x-R,t.y-R,R*2,R*2)}
  if(S>=7){ctx.strokeStyle=dk?'rgba(30,26,22,.5)':e>=11?'rgba(120,220,255,.35)':'rgba(40,42,46,.6)';ctx.lineWidth=e>=11?.07:.09;ctx.beginPath();const st=e>=11?1.1:1.5;for(let x=-Math.ceil(R);x<=R;x+=st){ctx.moveTo(t.x+x,t.y-R);ctx.lineTo(t.x+x,t.y+R)}for(let y=-Math.ceil(R);y<=R;y+=st){ctx.moveTo(t.x-R,t.y+y);ctx.lineTo(t.x+R,t.y+y)}ctx.stroke();
   if(e>=11&&S>=12){for(let i=0;i<40;i++){const bx=t.x+(hsh(t.id*3+i)-.5)*2*R,by=t.y+(hsh(t.id*5+i*7)-.5)*1.6*R;if((bx-t.x)**2+(by-t.y)**2<(townRad(t)+.5)**2)continue;{const q=tAt(bx+.3,by+.3);if(isWaterT(q)||q===MOUNT)continue}const w=.35+hsh(i)*.4;ctx.fillStyle=i%5?'rgba(150,160,172,.9)':'rgba(90,200,170,.85)';ctx.fillRect(bx,by,w,w*.8);ctx.fillStyle='rgba(20,24,30,.35)';ctx.fillRect(bx+w,by+.12,.14,w*.8)}}}
  ctx.restore()}}
/* photographs of vehicles seen from above, nose up, four of each: prop 1940s airliner, jet 1960s jet, wide modern jet, fplane future aircraft; car20, car50, carm, pod; dsurv, dstealth, dquad and dhex drones */
const VPH={};['prop','jet','wide','fplane','car20','car50','carm','pod','dsurv','dstealth','dquad','dhex'].forEach(n=>{VPH[n]=[1,2,3,4].map(i=>{const im=new Image();im.src='img/veh-'+n+'-'+i+'.webp';return im})});
/* draws one, centred on the current origin and pointing along +x, len map squares long; false if its picture has not loaded */
function vehPhoto(set,i,len){const im=VPH[set][i&3];if(!im.complete||!im.naturalWidth)return false;const w=len*im.naturalWidth/im.naturalHeight;ctx.rotate(Math.PI/2);ctx.drawImage(im,-w/2,-len/2,w,len);ctx.rotate(-Math.PI/2);return true}
/* photographs of road surfaces, laid along every road. RDT[era] = [surface between towns, surface of local streets]; full:1 means the picture is one whole road, edge to edge */
const RDI={};[['flag','#664833'],['gravel','#3a3634'],['cobble','#515458'],['block','#5f4c42'],['asph','#3c3f44'],['stripe','#4a4441',1],['conc','#7e7e7e'],['black','#1b1c1f'],['two','#5a5751',1],['dual','#707072',1]].forEach(q=>{const im=new Image();im.src='img/rd-'+q[0]+'.webp';RDI[q[0]]={im,col:q[1],full:q[2]||0,pat:null}});
const RDT={3:['flag','flag'],4:['gravel','gravel'],5:['cobble','cobble'],6:['block','block'],7:['block','cobble'],8:['asph','cobble'],9:['two','stripe'],10:['dual','two'],11:['black','black']};
function roadStrip(x0,y0,x1,y1,w,key,S){const R=RDI[key],len=Math.hypot(x1-x0,y1-y0);if(!R||len<.01)return;
 if(w*S<3.5||!R.im.complete||!R.im.naturalWidth){ctx.strokeStyle=R.col;ctx.lineWidth=Math.max(w,1.6/S);ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();return}
 if(!R.pat)R.pat=ctx.createPattern(R.im,'repeat');const tw=R.full?w:Math.max(w*2,.42),k=tw/R.im.naturalWidth;
 ctx.save();ctx.translate(x0,y0);ctx.rotate(Math.atan2(y1-y0,x1-x0)-Math.PI/2);R.pat.setTransform(new DOMMatrix([k,0,0,k,-tw/2,0]));ctx.fillStyle=R.pat;ctx.fillRect(-w/2,0,w,len);
 if(!R.full){ctx.fillStyle='rgba(0,0,0,.28)';const eg=Math.max(w*.07,.6/S);ctx.fillRect(-w/2,0,eg,len);ctx.fillRect(w/2-eg,0,eg,len)}ctx.restore()}
function drawRoads(S,vis){const segs=roadNet();if(!segs.length)return;ctx.lineCap='round';
 for(const pass of [0,1])for(const s of segs){if(!vis((s.x0+s.x1)/2,(s.y0+s.y1)/2,s.len/2+2))continue;const e=s.era,w=(s.loc?.7:1)*(e>=11?.46:e>=10?.5:.34);
  if(!pass)roadStrip(s.x0,s.y0,s.x1,s.y1,w,(RDT[e]||RDT[11])[s.loc?1:0],S);
  else if(S>=12&&e>=11){ctx.strokeStyle='rgba(110,225,255,.8)';ctx.lineWidth=Math.max(.025,.8/S);ctx.beginPath();ctx.moveTo(s.x0,s.y0);ctx.lineTo(s.x1,s.y1);ctx.stroke()}}
 if(S<6)return;
 /* traffic: every vehicle keeps its lane and its speed, so the roads look busy without any bookkeeping */
 for(const s of segs){const e=s.era,dens=(e>=11?1.5:e>=10?.9:.4)*(s.loc?.8:1)*(1-Math.min(.85,(s.w||0)*1.5)),n=Math.min(90,Math.ceil(s.len*dens)),dx=(s.x1-s.x0)/s.len,dy=(s.y1-s.y0)/s.len,an=Math.atan2(dy,dx),lane=(e>=11?.12:e>=10?.09:.06)*(s.loc?.7:1);
  for(let j=0;j<n;j++){const h=hsh(s.id*13+j),fw=j%2===0,sp=(1.1+hsh(s.id+j*3)*1.4)*(e>=11?1.5:1);let u=(h+time*sp/s.len)%1;if(!fw)u=1-u;const l2=lane*(1+(j%4>1&&e>=10?1.1:0))*(fw?1:-1),x=s.x0+(s.x1-s.x0)*u-dy*l2,y=s.y0+(s.y1-s.y0)*u+dx*l2;if(!vis(x,y,1))continue;
   const big=j%7===3,L=(big?.42:.24)*(e>=11?1.1:1),Wd=big?.15:.12;
   if(S<14){ctx.fillStyle=e>=11?'#bff3ff':CARC[j%8];ctx.fillRect(x-.09,y-.09,.18,.18);continue}
   ctx.save();ctx.translate(x,y);ctx.rotate(an+(fw?0:Math.PI));
   if(vehPhoto(e>=11?'pod':e>=10?(j%5?'carm':'car50'):e>=9?(j%3?'car50':'car20'):'car20',j>>1,L*(big?1.15:1.5))){ctx.restore();continue}
   if(e>=11){ctx.fillStyle='rgba(110,225,255,.35)';ctx.fillRect(-L*1.4,-Wd*.3,L*.9,Wd*.6);ctx.fillStyle=j%3?'#eef4f8':'#9fb6c6';ctx.beginPath();ctx.ellipse(0,0,L/2,Wd/2,0,0,7);ctx.fill();ctx.fillStyle='rgba(30,60,90,.8)';ctx.beginPath();ctx.ellipse(L*.08,0,L*.22,Wd*.3,0,0,7);ctx.fill()}
   else{ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(-L/2+.03,-Wd/2+.04,L,Wd);ctx.fillStyle=big?(j%2?'#d8d4c8':'#b5452f'):CARC[j%8];ctx.fillRect(-L/2,-Wd/2,L,Wd);if(S>=22){ctx.fillStyle='rgba(170,210,235,.9)';if(big)ctx.fillRect(L/2-.08,-Wd/2+.015,.06,Wd-.03);else{ctx.fillRect(L*.08,-Wd/2+.015,L*.2,Wd-.03);ctx.fillRect(-L*.32,-Wd/2+.015,L*.14,Wd-.03)}}}
   ctx.restore()}}}
/* air routes between the towns of the flying ages; shared with the globe */
function airRoutes(){const mod=towns.filter(t=>t.k.era>=9);if(mod.length<2)return [];const out=[];let m=0;for(const t of mod)m+=t.k.era>=11?1.6:t.k.era>=10?.9:.35;const n=Math.min(48,Math.ceil(m));
 for(let i=0;i<n;i++){const a=mod[Math.floor(hsh(i*3+1)*mod.length)],b=mod[Math.floor(hsh(i*5+2)*mod.length)];if(a===b)continue;const d=Math.hypot(b.x-a.x,b.y-a.y);if(d<6)continue;const e=Math.min(a.k.era,b.k.era),v=e>=11?9:e>=10?6.5:3.2,ph=hsh(i*7)+time*v/d,leg=Math.floor(ph)%2,u=ph%1;
  out.push({x:leg?b.x+(a.x-b.x)*u:a.x+(b.x-a.x)*u,y:leg?b.y+(a.y-b.y)*u:a.y+(b.y-a.y)*u,an:Math.atan2(b.y-a.y,b.x-a.x)+(leg?Math.PI:0),e,u,i})}return out}
function drawAir(S,vis){for(const p of airRoutes()){const s=Math.max(.9,15/S)*(p.e>=11?1.1:p.e>=10?1:.75),alt=Math.sin(Math.min(1,Math.min(p.u,1-p.u)*8)*1.57),hx=p.x,hy=p.y-alt*s*1.6;if(!vis(hx,hy,s*8))continue;
  ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(p.x+s*.3,p.y+s*.3,s*.5,s*.22,p.an,0,7);ctx.fill();
  ctx.save();ctx.translate(hx,hy);ctx.rotate(p.an);
  if(p.e>=10){const g2=ctx.createLinearGradient(-s*7,0,-s*.4,0);g2.addColorStop(0,'rgba(255,255,255,0)');g2.addColorStop(1,p.e>=11?'rgba(140,230,255,.6)':'rgba(255,255,255,.55)');ctx.strokeStyle=g2;ctx.lineWidth=s*.1;ctx.beginPath();ctx.moveTo(-s*7,-s*.16);ctx.lineTo(-s*.4,-s*.16);ctx.moveTo(-s*7,s*.16);ctx.lineTo(-s*.4,s*.16);ctx.stroke()}
  if(vehPhoto(p.e>=11?'fplane':p.e>=10?(p.i%4?'wide':'jet'):(p.i%2?'jet':'prop'),p.i>>1,s*1.7)){ctx.restore();continue}
  if(p.e>=11){ctx.fillStyle='#dfe7ee';ctx.beginPath();ctx.moveTo(s*.6,0);ctx.lineTo(-s*.45,-s*.5);ctx.lineTo(-s*.25,0);ctx.lineTo(-s*.45,s*.5);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(110,225,255,.9)';ctx.fillRect(-s*.3,-s*.05,s*.12,s*.1)}
  else{ctx.fillStyle=p.e>=10?'#f4f6f8':'#b9c0b0';ctx.beginPath();if(p.e>=10){ctx.moveTo(s*.1,0);ctx.lineTo(-s*.25,-s*.5);ctx.lineTo(-s*.38,-s*.5);ctx.lineTo(-s*.12,0);ctx.lineTo(-s*.38,s*.5);ctx.lineTo(-s*.25,s*.5)}else{ctx.rect(-s*.02,-s*.5,s*.2,s)}ctx.closePath();ctx.fill();
   ctx.beginPath();ctx.ellipse(0,0,s*.55,s*.075,0,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(-s*.42,0);ctx.lineTo(-s*.56,-s*.2);ctx.lineTo(-s*.5,0);ctx.lineTo(-s*.56,s*.2);ctx.closePath();ctx.fill();
   if(p.e<10){ctx.strokeStyle='rgba(60,60,60,.5)';ctx.lineWidth=s*.03;ctx.beginPath();ctx.arc(s*.56,0,s*.16,0,7);ctx.stroke()}}
  ctx.restore()}
 /* flying cars swarm over the cities of the future */
 if(S>=7)for(const t of towns){if(t.k.era<11||!vis(t.x,t.y,14))continue;const R=sprawlR(t),n=14+Math.min(26,Math.floor(Math.log10(tpop(t)+10)*6));for(let i=0;i<n;i++){const r=R*(.25+hsh(t.id+i*9)*.95),w=(.25+hsh(i*4+t.id)*.5)*(i%2?1:-1),a=hsh(i*11+t.id)*6.283+time*w,x=t.x+Math.cos(a)*r,y=t.y+Math.sin(a)*r*.7-1.2-hsh(i)*1.2;
   ctx.fillStyle='rgba(0,0,0,.15)';ctx.fillRect(x+.1,y+1.3+hsh(i)*1.2,.16,.08);
   if(S>=16){ctx.save();ctx.translate(x,y);ctx.rotate(a+(w>0?Math.PI/2:-Math.PI/2));const ok=vehPhoto('dhex',i,.55);ctx.restore();if(ok)continue}
   ctx.fillStyle=i%4?'#eaf6ff':'#ffd27a';ctx.fillRect(x-.09,y-.04,.18,.08);ctx.fillStyle='rgba(110,225,255,.6)';ctx.fillRect(x-.09-.12*Math.sign(-Math.sin(a)*w),y-.02,.1,.04)}}}
function draw(){
 if(gl){gl.viewport(0,0,wc.width,wc.height);gl.uniform2f(U.uRes,wc.width,wc.height);gl.uniform3f(U.uCam,cam.x,cam.y,cam.s);gl.uniform1f(U.uT,time);gl.uniform1f(U.uDet,clamp((cam.s-3)/7,.15,1));gl.uniform2f(U.uWorld,W,H);gl.uniform1i(U.uLand,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,lc.width,lc.height);
 if(!gl){ctx.fillStyle='#0d3b66';ctx.fillRect(0,0,lc.width,lc.height)}
 const S=cam.s,k=S*dpr;ctx.setTransform(k,0,0,k,-cam.x*k,-cam.y*k);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 const x0=Math.max(0,Math.floor(cam.x)-1),y0=Math.max(0,Math.floor(cam.y)-1),x1=Math.min(W-1,Math.ceil(cam.x+vw/S)+1),y1=Math.min(H-1,Math.ceil(cam.y+vh/S)+2);
 ctx.drawImage(tcv,x0*PX,y0*PX,(x1-x0+1)*PX,(y1-y0+1)*PX,x0,y0,x1-x0+1,y1-y0+1);
 if(S>=9){for(let cy=Math.floor(y0/CH);cy<=Math.floor(y1/CH);cy++)for(let cx=Math.floor(x0/CH);cx<=Math.floor(x1/CH);cx++){const c=chunks.get(cx+cy*4096);if(c)ctx.drawImage(c,cx*CH,cy*CH,CH+.02,CH+.02);else if(c===undefined)chunkQ.push([cx,cy])}}
 const vis=(x,y,m)=>x>x0-m&&x<x1+m&&y>y0-m&&y<y1+m,lod=S<9?0:S<26?1:2;LODG=lod;
 /* borders */
 for(const t of towns){if(!vis(t.x,t.y,t.rad+1))continue;ctx.fillStyle=t.k.color;ctx.globalAlpha=.16;ctx.beginPath();ctx.arc(t.x,t.y,t.rad,0,6.283);ctx.fill();ctx.globalAlpha=.85;ctx.strokeStyle=t.k.color;ctx.lineWidth=Math.max(2.5/S,.12);ctx.stroke();ctx.globalAlpha=1;
  if(t.k.mad>year){const pu=.5+.5*Math.sin(time*6+t.id);ctx.strokeStyle='#d84cf0';ctx.globalAlpha=.45+.45*pu;ctx.lineWidth=Math.max(3/S,.18);ctx.setLineDash([.9,.5]);ctx.lineDashOffset=-time*2;ctx.beginPath();ctx.arc(t.x,t.y,t.rad+.6+pu*.4,0,6.283);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=.10+.08*pu;ctx.fillStyle='#d84cf0';ctx.beginPath();ctx.arc(t.x,t.y,t.rad,0,6.283);ctx.fill();ctx.globalAlpha=1}}
 /* a town changing hands: a ring in the conqueror's colour sweeps out over it */
 for(let i=flashes.length-1;i>=0;i--){const f=flashes[i];if(f.rt===undefined||f.rt>time)f.rt=time;const a=time-f.rt;if(a>3.5){flashes.splice(i,1);continue}if(curP&&f.p&&f.p!==curP.id)continue;const u=a/3.5;ctx.globalAlpha=(1-u)*.5;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(f.x,f.y,f.r*(.2+u*.9),0,7);ctx.fill();ctx.globalAlpha=1-u;ctx.strokeStyle=f.c;ctx.lineWidth=Math.max(4/S,.3);ctx.beginPath();ctx.arc(f.x,f.y,f.r*(.2+u*1.1),0,7);ctx.stroke();ctx.globalAlpha=1}
 /* boats being built at the shore, fleets on the water, fresh stumps, and the mer-warriors */
 for(let i=chops.length-1;i>=0;i--){const c=chops[i];if(c.rt===undefined||c.rt>time)c.rt=time;const u=(time-c.rt)/6;if(u>1){chops.splice(i,1);continue}if(curP&&c.p&&c.p!==curP.id)continue;ctx.globalAlpha=1-u;ctx.fillStyle='#6b4a2a';ctx.beginPath();ctx.arc(c.x,c.y,.22,0,7);ctx.fill();ctx.fillStyle='#d9b98a';ctx.beginPath();ctx.arc(c.x,c.y,.12,0,7);ctx.fill();ctx.globalAlpha=1}
 const hull=(x,y,L,mast,col)=>{ctx.fillStyle=col||'#6b4226';ctx.beginPath();ctx.moveTo(x-L,y-.12);ctx.quadraticCurveTo(x,y+.55,x+L,y-.12);ctx.closePath();ctx.fill();ctx.strokeStyle='#2e1c10';ctx.lineWidth=.07;ctx.stroke();if(mast){ctx.beginPath();ctx.moveTo(x,y-.1);ctx.lineTo(x,y-1.25);ctx.stroke();ctx.fillStyle='#efe6cf';ctx.beginPath();ctx.moveTo(x+.05,y-1.2);ctx.lineTo(x+.75,y-.55);ctx.lineTo(x+.05,y-.4);ctx.closePath();ctx.fill()}};
 for(const a of armies){if(a.dead||!a.k)continue;
  if(a.state==='ship')continue;
  if(a.fleet&&wetT(a.x,a.y)){const n=Math.min(3,Math.max(1,Math.round(a.fleet.n/3))),big=a.fleet.kind!=='canoes';for(let i=0;i<n;i++)hull(a.x+(i-(n-1)/2)*1.7,a.y+.45+.06*Math.sin(time*2+i),big?1.2:.8,big,a.fleet.kind==='battleships'?'#5a6068':'#6b4226')}}
 for(const m of agents){if(m.kind!=='mer'||m.dead)continue;const n=Math.min(14,Math.max(1,Math.round(m.n))),fighting=m.fight&&year-m.fight<1.5;
  for(let i=0;i<n;i++){const an=i*2.4+m.ph,x=m.x+Math.cos(an)*(i?.9+.35*Math.floor((i-1)/5):0),y=m.y+Math.sin(an)*(i?.65+.25*Math.floor((i-1)/5):0)+.08*Math.sin(time*2.3+i);
   ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=.05;ctx.beginPath();ctx.ellipse(x,y+.18,.5+.08*Math.sin(time*3+i),.16,0,0,7);ctx.stroke();
   /* photographs of mer-warriors, 16 of them: 1-4 bone tridents, 5-8 shell armour and coral swords, 9-12 bronze spearmen, 13-16 iron. Later ages add the later kinds to the mix */
   {const pool=m.k?clamp((m.k.era+1)*4,4,16):4,im=MPH[(Math.floor(m.ph*13)+i*5)%pool];
    if(im.complete&&im.naturalWidth>0){const iw=im.naturalWidth,ih=im.naturalHeight,Hh=1.55*(ih>=iw?1:ih/iw),Wd=Hh*iw/ih,N=cam.s>=14?12:1,t9=time*9+i*2.1,st=fighting?Math.max(0,Math.sin(t9)):0;
     ctx.save();ctx.translate(x+(m.dir||1)*st*.16,y);ctx.scale(m.dir||1,1);ctx.rotate(.07*Math.sin(time*1.7+i*2)+(fighting?.2*Math.sin(t9):0));
     /* the body is drawn in bands that slide sideways in a travelling wave, growing toward the tail, so the tail beats as it swims */
     for(let j=0;j<N;j++){const wg=Math.pow(j/N,1.6),dx=.11*Math.sin(time*(m.mv?5:3.2)+i-j*.65)*wg*(m.mv?1.5:1);ctx.drawImage(im,0,j*ih/N,iw,ih/N,-Wd/2+dx,-Hh*.6+j*Hh/N,Wd,Hh/N+.012)}
     ctx.restore();continue}}
   ctx.fillStyle='#1f9e93';ctx.beginPath();ctx.ellipse(x,y,.24,.3,0,0,7);ctx.fill();ctx.fillStyle='#bfeee6';ctx.beginPath();ctx.arc(x,y-.34,.17,0,7);ctx.fill();
   ctx.strokeStyle=fighting?'#ffd34a':'#d9c98a';ctx.lineWidth=.07;const tx=x+.34*(m.dir||1);ctx.beginPath();ctx.moveTo(tx,y+.25);ctx.lineTo(tx,y-.8);ctx.moveTo(tx-.14,y-.62);ctx.lineTo(tx-.14,y-.82);ctx.moveTo(tx+.14,y-.62);ctx.lineTo(tx+.14,y-.82);ctx.moveTo(tx-.14,y-.62);ctx.lineTo(tx+.14,y-.62);ctx.stroke()}
  if(cam.s>=7){ctx.save();ctx.translate(m.x,m.y+(MPH[0].complete&&MPH[0].naturalWidth?1.85:1.05));ctx.scale(.034,.034);ctx.font='600 13px Georgia,serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(5,12,20,.85)';const tx=Math.round(m.n)+' mer-warriors'+(m.k?' of '+m.k.name:'');ctx.strokeText(tx,0,0);ctx.fillStyle=fighting?'#ffd34a':'#bfeee6';ctx.fillText(tx,0,0);ctx.restore()}}
 /* wildfires where a hot star is burning the land */
 for(let i=fires.length-1;i>=0;i--){const f=fires[i];if(f.rt===undefined||f.rt>time)f.rt=time;const a=time-f.rt;if(a>2.6){fires.splice(i,1);continue}if(curP&&f.p&&f.p!==curP.id)continue;const u=a/2.6,fl=.7+.3*Math.sin(time*18+f.x*3);ctx.globalAlpha=(1-u)*.85;ctx.fillStyle='#ff5a1e';ctx.beginPath();ctx.arc(f.x,f.y-u*.25,.62*fl,0,7);ctx.fill();ctx.fillStyle='#ffd34a';ctx.beginPath();ctx.arc(f.x,f.y-.12-u*.3,.32*fl,0,7);ctx.fill();ctx.globalAlpha=(1-u)*.35;ctx.fillStyle='#3a3a3a';ctx.beginPath();ctx.arc(f.x+u*.6,f.y-.6-u*1.4,.4+u*.5,0,7);ctx.fill();ctx.globalAlpha=1}
 /* roads between a realm's towns */
 for(const kd of kingdoms){if(kd.era<3||kd.era>=9||kd.towns.length<2)continue;const rk=RDT[kd.era][0],rw=kd.era>=8?.24:kd.era>=5?.2:.18;
  for(const t of kd.towns){let b=null,bd=1e9;for(const o of kd.towns){if(o===t||(o.id>t.id&&kd.towns.length>2))continue;const d=(o.x-t.x)**2+(o.y-t.y)**2;if(d<bd){bd=d;b=o}}if(b&&bd<60*60&&vis((t.x+b.x)/2,(t.y+b.y)/2,Math.sqrt(bd)/2+2)&&landLine(t.x,t.y,b.x,b.y))roadStrip(t.x,t.y,b.x,b.y,rw,rk,cam.s)}}
 /* fields through the farming year */
 if(S>=5)for(const t of towns){if(!vis(t.x,t.y,10))continue;const e=t.k.era,fpf=Math.max(1,PERHOUSE[e]*.6),nf=clamp(Math.ceil(t.prof.farmer/fpf),0,t.fields.length);t.nf=nf;if(t.fc&&t.nfc!==nf){t.nfc=nf;syncCrops(t)}const ph=(time/60+(t.id||0)*.137)%1; /* seasons shown on a slow real-time clock: tied to the game year they flashed, since a year passes in about a second */
  const cs=t.crops.map(id=>CROPS.find(c=>c.id===id)).filter(c=>c&&c.era<=e);if(!cs.length)continue;
  const TR=townRad(t);for(let i=0;i<t.fields.length;i++){const f=t.fields[i];if(f.an===undefined)f.an=Math.atan2(f.dy,f.dx);const rr=TR+1.3+(i%5)*1.15;f.dx=Math.cos(f.an)*rr;f.dy=Math.sin(f.an)*rr*.8}
  for(let i=0;i<nf;i++){const f=t.fields[i],ty=tAt(t.x+f.dx,t.y+f.dy);if(isWaterT(ty)||ty===MOUNT||ty===FOREST||townMask[clamp((t.y+f.dy)|0,0,H-1)*W+clamp((t.x+f.dx)|0,0,W-1)])continue;const fc=(f.crop&&CROPS.find(c=>c.id===f.crop&&c.era<=e))||cs[i%cs.length];fieldDraw(t,f,fc,(ph+i*.173)%1,lod)}}
 if(S>=8){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const d=dep[y*W+x];if(d&&!isWaterT(type[y*W+x]))drawOre(x,y,d,lod)}
  if(S>=24)drawClutter(x0,y0,x1,y1);
  drawTrees(x0,y0,x1,y1)}
 /* towns, people, armies and battles, back to front */
 if(towns.some(t=>t.k.era>=9)){drawPaving(S,vis);drawRoads(S,vis)}
 const list=[];for(const t of towns)if(vis(t.x,t.y,9))list.push({y:t.y+2,o:t,k:0});
 for(const a of agents)if(vis(a.x,a.y,2))list.push({y:a.y,o:a,k:1});
 for(const a of armies)if(vis(a.x,a.y,5))list.push({y:a.y,o:a,k:2});
 for(const b of battles)if(vis(b.x,b.y,6))list.push({y:b.y+1.2,o:b,k:3});
 list.sort((p,q)=>p.y-q.y);
 for(const it of list){if(it.k===0){drawTown(it.o,S);if((it.o.worn||0)>=.2)decayHaze(it.o,S)}else if(it.k===1)drawAgent(it.o,S);else if(it.k===2)drawArmy(it.o,S);else drawBattle(it.o,S)}
 if(strikes.length)drawStrikes(S,vis);
 if(towns.some(t=>t.k.era>=9))drawAir(S,vis);
 /* atomic explosions: flash, fireball, shock ring, then the cloud */
 for(let i=nukes.length-1;i>=0;i--){const n=nukes[i];if(n.rt===undefined||n.rt>time)n.rt=time;const a=time-n.rt;if(a>18){nukes.splice(i,1);continue}if(curP&&n.p&&n.p!==curP.id)continue;const x=n.x,y=n.y;ctx.save();
  if(a<1.2){const f=1-a/1.2,g2=ctx.createRadialGradient(x,y,0,x,y,60);g2.addColorStop(0,'rgba(255,255,255,'+f.toFixed(2)+')');g2.addColorStop(.3,'rgba(255,250,220,'+(f*.8).toFixed(2)+')');g2.addColorStop(1,'rgba(255,240,200,0)');ctx.fillStyle=g2;ctx.fillRect(x-60,y-60,120,120)}
  if(a<7){const r=Math.min(5.5,1+a*2.2),f=Math.max(0,1-a/7),g2=ctx.createRadialGradient(x,y,0,x,y,r);g2.addColorStop(0,'rgba(255,255,235,'+f.toFixed(2)+')');g2.addColorStop(.45,'rgba(255,170,50,'+(f*.95).toFixed(2)+')');g2.addColorStop(.8,'rgba(200,50,20,'+(f*.7).toFixed(2)+')');g2.addColorStop(1,'rgba(60,20,10,0)');ctx.fillStyle=g2;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
  if(a<4.5){const r=a*4.2;ctx.strokeStyle='rgba(255,255,255,'+(.75*(1-a/4.5)).toFixed(2)+')';ctx.lineWidth=.35+a*.12;ctx.beginPath();ctx.ellipse(x,y,r,r*.8,0,0,7);ctx.stroke()}
  if(a>.8){const u=Math.min(1,(a-.8)/5),f=a>12?Math.max(0,1-(a-12)/6):1,h=u*9,cw=2+u*3.2;ctx.globalAlpha=.92*f;ctx.fillStyle='#5b5048';ctx.beginPath();ctx.moveTo(x-.9,y);ctx.quadraticCurveTo(x-.5,y-h*.5,x-.8-u*.4,y-h);ctx.lineTo(x+.8+u*.4,y-h);ctx.quadraticCurveTo(x+.5,y-h*.5,x+.9,y);ctx.closePath();ctx.fill();
   for(let j=0;j<9;j++){const q=hsh(j+i*5),px=x+(q-.5)*cw*1.7,py=y-h-(hsh(j*3)-.3)*cw*.5,r=cw*(.32+hsh(j*7)*.28);const g3=ctx.createRadialGradient(px,py-r*.3,0,px,py,r);g3.addColorStop(0,a<6?'#f0b070':'#8d8078');g3.addColorStop(1,'#4a403a');ctx.fillStyle=g3;ctx.beginPath();ctx.arc(px,py,r,0,7);ctx.fill()}
   ctx.fillStyle='#6a5e56';ctx.beginPath();ctx.ellipse(x,y+.1,2+u*2.5,.7+u*.5,0,0,7);ctx.fill()}
  ctx.restore()}
 /* soldiers felling trees and building their boats at the shore, drawn over the ranks */
 for(const a of armies){if(a.dead||!a.k)continue;
  if(a.state==='ship'&&a.ship){const s=a.ship,pr=clamp(s.cut/s.need,0,1),big=a.k.era>3;ctx.globalAlpha=.35+.65*pr;hull(a.x+1.4,a.y+.5,big?1.3:.9,big&&pr>.6);ctx.globalAlpha=1;
   ctx.fillStyle='rgba(10,16,28,.75)';ctx.fillRect(a.x+.3,a.y+1.25,2.2,.26);ctx.fillStyle='#e2b657';ctx.fillRect(a.x+.3,a.y+1.25,2.2*pr,.26);
   if(s.cx!==undefined){const kc=a.k.color||a.k.col||'#c9b27a';
    /* soldiers out of the ranks: two felling the tree, one carrying a log down to the hull */
    for(let i=0;i<2;i++){const px=s.cx+(i?.75:-.75),py=s.cy+.15,sw=(Math.sin(time*8+i*1.6)+1)/2,d=i?-1:1;ctx.save();ctx.translate(px,py);ctx.rotate(d*(sw-.35)*.22);ctx.translate(-px,-py);drawSoldier(px,py,'inf',a.k.era,kc,d,i*2.3+a.ph,false,sw,0,2);ctx.restore();
     const an=-1.9+sw*1.6,hx=px+d*.12,hy=py-.42,tx=hx+d*Math.cos(an)*.34,ty=hy+Math.sin(an)*.34;Ln(hx,hy,tx,ty,'#6b4a2a',.03);P('#b9c0c7',[tx,ty-.05,tx+d*.09,ty-.02,tx+d*.08,ty+.07,tx,ty+.04])}
    {const u=(time*.25)%1,lx=s.cx+(a.x+1.4-s.cx)*u,ly=s.cy+(a.y+.5-s.cy)*u;drawSoldier(lx,ly,'inf',a.k.era,kc,a.x+1.4<s.cx?-1:1,a.ph+5,true,0,0,2);ctx.fillStyle='#7a5230';ctx.fillRect(lx-.3,ly-.7,.6,.11);C(lx+.3,ly-.645,.055,'#d9b98a')}
    ctx.strokeStyle='rgba(107,74,42,.55)';ctx.lineWidth=.06;ctx.setLineDash([.3,.3]);ctx.beginPath();ctx.moveTo(s.cx,s.cy);ctx.lineTo(a.x+1.4,a.y+.5);ctx.stroke();ctx.setLineDash([])}}}
 /* starships leaving for other worlds */
 for(let i=launches.length-1;i>=0;i--){const l=launches[i];if(!curP||l.p!==curP.id){if(l.rt===undefined)l.rt=time;if(time-l.rt>9)launches.splice(i,1);continue}if(l.rt===undefined||l.rt>time)l.rt=time;const a=time-l.rt;if(a>9){launches.splice(i,1);continue}
  const s=Math.max(1.2,22/S),h=a<1.2?0:(a-1.2)*(a-1.2)*s*.9,x=l.x+1.5,y=l.y-h;ctx.save();
  for(let j=0;j<14;j++){const q=hsh(j+i*9),py=l.y-h*q*.95,r=s*(.35+q*.8)*(1+a*.15);ctx.fillStyle='rgba(235,235,235,'+(.28*(1-a/9)).toFixed(2)+')';ctx.beginPath();ctx.arc(x+(hsh(j*3)-.5)*s*(.6+a*.2),py+s*.9,r,0,7);ctx.fill()}
  const fl=s*(1+.4*Math.sin(time*40));ctx.fillStyle='rgba(255,170,60,.9)';ctx.beginPath();ctx.moveTo(x-s*.16,y+s*.5);ctx.lineTo(x,y+s*.5+fl);ctx.lineTo(x+s*.16,y+s*.5);ctx.fill();ctx.fillStyle='rgba(255,245,200,.95)';ctx.beginPath();ctx.moveTo(x-s*.08,y+s*.5);ctx.lineTo(x,y+s*.5+fl*.55);ctx.lineTo(x+s*.08,y+s*.5);ctx.fill();
  ctx.fillStyle='#e9eef2';ctx.beginPath();ctx.moveTo(x,y-s*.75);ctx.quadraticCurveTo(x+s*.2,y-s*.3,x+s*.16,y+s*.5);ctx.lineTo(x-s*.16,y+s*.5);ctx.quadraticCurveTo(x-s*.2,y-s*.3,x,y-s*.75);ctx.fill();
  ctx.fillStyle='#b23a2f';ctx.beginPath();ctx.moveTo(x-s*.16,y+s*.2);ctx.lineTo(x-s*.36,y+s*.55);ctx.lineTo(x-s*.16,y+s*.5);ctx.moveTo(x+s*.16,y+s*.2);ctx.lineTo(x+s*.36,y+s*.55);ctx.lineTo(x+s*.16,y+s*.5);ctx.fill();ctx.fillStyle='#3d6fa8';ctx.beginPath();ctx.arc(x,y-s*.25,s*.07,0,7);ctx.fill();ctx.restore()}
 /* labels */
 ctx.setTransform(dpr,0,0,dpr,0,0);
 if(time-(draw.cs||-9)>2||draw.cs>time){draw.cs=time;surveyLand()}
 if(S<26){ctx.textAlign='center';ctx.lineJoin='round';for(const c of continents){if(!c.name)continue;const px=Math.sqrt(c.area)*S*.16;if(px<9)continue;const f=Math.min(46,Math.max(11,px)),sx=(c.ax+.5-cam.x)*S,sy=(c.ay+.5-cam.y)*S-(S>=3.2?f*.9:0);
   ctx.font='italic '+(c.isle?'':'600 ')+f.toFixed(0)+'px Georgia,serif';try{ctx.letterSpacing=(f*.22).toFixed(0)+'px'}catch(e){}
   ctx.globalAlpha=S<12?.8:.5;ctx.strokeStyle='rgba(8,14,22,.6)';ctx.lineWidth=3;ctx.strokeText(c.name.toUpperCase(),sx,sy);ctx.fillStyle='#f6edd8';ctx.fillText(c.name.toUpperCase(),sx,sy)}
  ctx.globalAlpha=1;try{ctx.letterSpacing='0px'}catch(e){}}
 if(S>=3.2){ctx.textAlign='center';ctx.lineJoin='round';for(const t of towns){if(!vis(t.x,t.y,6))continue;const sx=(t.x-cam.x)*S,sy=(t.y-cam.y)*S+Math.min(70,S*3.4)+10,cap=t.k.capital===t;
   ctx.font=(cap?'600 14px ':'600 12px ')+'Georgia,serif';const txt=(cap?'★ ':'')+t.name+(t.k.mad>year?' \u26a1 MAD':'');ctx.lineWidth=3.5;ctx.strokeStyle='rgba(8,16,26,.85)';ctx.strokeText(txt,sx,sy);ctx.fillStyle=t.k.color;ctx.fillText(txt,sx,sy);
   ctx.font='11px Georgia,serif';const p=fmt(tpop(t))+(S>=7?' · '+eraN(t.k):'');ctx.strokeText(p,sx,sy+13);ctx.fillStyle='#f3ead6';ctx.fillText(p,sx,sy+13);
   if(S>=9){const full=(t.press||0)>=.85,q=((t.worn||0)>=.2?'\u26a0 in decay \u00b7 ':'')+'\u2698 '+fmt(t.np)+' nourishment \u00b7 feeds '+fmt(t.K)+' \u00b7 land limit '+fmt(t.Kmax||t.K);ctx.font='10.5px Georgia,serif';ctx.strokeText(q,sx,sy+26);ctx.fillStyle=full?'#ffb38a':'#cfe6a8';ctx.fillText(q,sx,sy+26)}
   if(t.plague){const q='\u2620 '+PLAGUES.find(d=>d.id===t.plague.id).n+' \u00b7 '+plaguePhase(t.plague)+' \u00b7 '+fmt((t.plague.I||0)*t.plague.p0)+' sick \u00b7 '+fmt(t.plague.dead)+' dead',yy=sy+(S>=9?40:26);ctx.font='600 11px Georgia,serif';ctx.strokeText(q,sx,yy);ctx.fillStyle='#d9f07a';ctx.fillText(q,sx,yy)}}}
 for(const a of armies){if(S<6||!a.k||!vis(a.x,a.y,3)||a.state==='battle')continue;const n=Math.ceil(armySize(a));if(!n&&a.state!=='muster')continue;const sx=(a.x-cam.x)*S,sy=(a.y-cam.y)*S-S*1.05;ctx.font='11px Georgia,serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(8,16,26,.85)';const tx=(a.pack?'🐾 ':'⚔ ')+n;ctx.strokeText(tx,sx,sy);ctx.fillStyle='#fff';ctx.fillText(tx,sx,sy);
  /* what the army is doing, so it is clear why it is or is not attacking */
  if(S>=9&&!a.pack){const w=a.state==='march'&&a.target?'attacking '+a.target.name:a.state==='ship'?'felling trees to build '+boatKind(a.k):a.state==='hunt'?'hunting an enemy army':a.state==='defend'&&a.target?'going to defend '+a.target.name:a.state==='retreat'?'going home':a.why||'';if(w){ctx.font='italic 10px Georgia,serif';ctx.strokeText(w,sx,sy-12);ctx.fillStyle=a.state==='march'||a.state==='hunt'?'#ffd27a':'#cfd8e6';ctx.fillText(w,sx,sy-12)}}}
 for(const b of battles){if(!vis(b.x,b.y,6)||S<6)continue;const sx=(b.x-cam.x)*S,sy=(b.y-cam.y)*S-S*1.9;ctx.font='600 12px Georgia,serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(8,16,26,.85)';const tx=(b.town?'Battle of '+b.town.name:'Battle '+b.name)+' — '+Math.ceil(sideSize(b.att))+' against '+Math.ceil(sideSize(b.def));ctx.strokeText(tx,sx,sy);ctx.fillStyle='#ffd27a';ctx.fillText(tx,sx,sy)}
 if(hoverBrush){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(hoverBrush[0],hoverBrush[1],hoverBrush[2]*S,0,6.283);ctx.stroke()}
}
