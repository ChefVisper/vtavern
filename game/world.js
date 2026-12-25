// All coordinates are local to a node. Only edits, never generated terrain, enter a save.
export const SIZE = 64;
export const regions = [
  {name:'Çamlık', icon:'Trees', about:'Eski kamp alanı', spawn:[32,34]},
  {name:'Köz Hanı', icon:'Beer', about:'Taverna ve avlusu', spawn:[32,34]},
  {name:'Pazar Yeri', icon:'Store', about:'Köy meydanı', spawn:[32,34]}
];
export const objects = {
  floor:'Ahşap', stone:'Taş', grass:'Çimen', rug:'Halı', wall:'Duvar', door:'Kapı',
  chair:'Sandalye', table:'Masa', bar:'Tezgâh', shelf:'Raf', hearth:'Şömine',
  barrel:'Fıçı', plant:'Bitki', lamp:'Fener', tree:'Çam', crate:'Sandık', well:'Kuyu',
  window:'Pencere', open:'Açık kapı', stall:'Tezgâh örtüsü', fire:'Kamp ateşi'
};
export const floors = ['floor','stone','grass','rug'];
export const inBounds = (x,y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const key = (x,y) => y*SIZE+x;
export const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
export const local = s => s.order.map(id=>s.people[id]).filter(a=>a.node===s.node);
export const occupant = (s,x,y) => local(s).find(a=>a.x===x && a.y===y);
export function noise(x,y,n=0) {
  let z = Math.imul((x+239)*71+(y+152)*9031+n*18181, 2654435761);
  z = Math.imul(z ^ (z>>>16), 0x45d9f3b);
  return ((z^(z>>>16))>>>0)/4294967296;
}
const bases = new Map();
function generate(n) {
  const cells = [];
  function put(x,y,obj){cells[key(x,y)].obj = obj}
  function rect(x,y,w,h,terrain) {
    for(let i=x;i<x+w;i++) for(let j=y;j<y+h;j++) cells[key(i,j)]={terrain,obj:''};
  }
  for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++){
    const path = y>=41 && y<=43 || (x>=31 && x<=33 && y>=30);
    const r = noise(x,y,n);
    cells.push({terrain:path?'stone':'grass',obj:!path && r<(n===0?.27:.16)?'tree':''});
  }
  if(n===1){
    rect(21,24,23,17,'grass');
    rect(22,25,21,15,'floor');
    rect(30,31,5,7,'rug');
    rect(31,39,3,2,'stone');
    for(let x=22;x<=42;x++) {put(x,25,'wall'); put(x,39,'wall')}
    for(let y=26;y<=38;y++) {put(22,y,'wall'); put(42,y,'wall')}
    put(32,39,'door');
    for(let x=29;x<=35;x++){put(x,25,'shelf');put(x,28,'bar')}
    for(const x of [30,32,34]) put(x,29,'chair');
    for(const x of [27,37,39]) put(x,25,'window');
    for(const [x,y] of [[25,26],[39,37]]) put(x,y,'hearth');
    for(const [x,y] of [[25,31],[37,31],[25,36],[37,35]]){
      put(x,y,'table'); put(x+1,y,'table');
      put(x-1,y,'chair'); put(x+2,y,'chair'); put(x+1,y-1,'chair'); put(x,y+1,'chair');
    }
    for(const [x,y] of [[23,26],[23,27],[24,27],[41,26],[40,26],[41,27],[23,38],[24,38],[41,38]]) put(x,y,'barrel');
    for(const [x,y] of [[28,26],[36,26],[23,33],[41,33],[29,38],[35,38]]) put(x,y,'plant');
    for(const [x,y] of [[22,29],[42,29],[22,35],[42,35],[31,39],[33,39]]) put(x,y,'lamp');
    put(40,27,'crate'); put(24,26,'crate');
  } else if(n===0) {
    rect(27,27,11,13,'grass'); rect(31,35,3,6,'stone');
    put(32,32,'fire');put(30,32,'chair');put(34,32,'chair');put(35,29,'crate');put(35,30,'barrel');
    for(let x=28;x<32;x++) put(x,28,'stall');
  } else {
    rect(23,25,19,15,'stone'); put(32,30,'well');
    for(const x of [25,36]) for(const y of [27,35]){
      for(let i=0;i<4;i++) {put(x+i,y,'stall');put(x+i,y+2,'bar')}
      put(x-1,y+2,'barrel');put(x+4,y+1,'lamp');
    }
    put(32,27,'plant');put(32,37,'plant');
  }
  return cells;
}
export function tile(s,x,y,n=s.node){
  if(!inBounds(x,y)||!regions[n])return null;
  if(!bases.has(n)) bases.set(n,generate(n));
  return s.edits[n][key(x,y)]||bases.get(n)[key(x,y)];
}
export function paint(s,x,y,type){
  const t=tile(s,x,y);
  if(!t||occupant(s,x,y)||!(type==='erase'||Object.hasOwn(objects,type)))return false;
  s.edits[s.node][key(x,y)] = floors.includes(type)?{...t,terrain:type}:{...t,obj:type==='erase'?'':type};
  return true;
}
export const tiers = ['I','II','III','IV','V'];
export const modes = ['Active','Hidden','Resisted'];
export const slots = {head:'Baş',neck:'Boyun',body:'Üst',coat:'Dış giyim',hands:'Eller',belt:'Bel',legs:'Alt',feet:'Ayak',ring:'Aksesuar'};
export const dimensions = ['Dostluk','Güven','Saygı','Çekim','Korku','Kırgınlık','Tanışıklık'];
function catalog(){
  const perks={},effects={},clothes={};
  function perk(id,name,desc,color,levels=[],body=false){perks[id]={name,desc,color,levels,body}}
  perk('kind','Kind','Başkalarının ihtiyaçlarını fark eder, kolayca yardım teklif eder.','#8bc7ab');
  perk('hot','Short-Tempered','Sabırsızdır. Küçük aksiliklerde bile sesi yükselebilir.','#f19375',
    ['Çabuk gerilir.','Sabrını erken kaybeder.','Sert çıkışlar yapar.','Sıklıkla öfkesine yenilir.','En ufak terslikte parlar.']);
  perk('jealous','Jealous','Yakın olduğu kişilerin başkalarıyla ilgilenmesini kıskanır.','#bc9bee',
    ['Bazen huzursuz olur.','İlgiyi paylaşmakta zorlanır.','Rakiplerini sorgular.','Sık sık sahiplenici davranır.','Kıskançlığı kararlarını yönetir.']);
  perk('flowers','Flower Lover','Kır çiçeklerine dikkat eder, bitkilerle ilgilenir.','#ec9bb4');
  perk('gambler','Gambling Addict','Bir bahsi geri çevirmekte çok zorlanır.','#e2b178');
  perk('quiet','Quiet','Gerektiğinde konuşmayı, diğer zamanlarda dinlemeyi tercih eder.','#90b2eb');
  perk('tall','Tall','Uzun boylu.','#acaeed',[],true);
  perk('strong','Athletic','Atletik yapılı.','#afcb97',[],true);
  for(const [id,name,desc,color,duration] of [
    ['tired','Tired','Hareket mesafesi iki kare azalır.','#a5b2cf',5],
    ['drunk','Drunk','Dengesi bozuk. Bir kare daha az yürür.','#d5a5e0',6],
    ['wound','Wounded','Yaralı olduğu için yavaş hareket eder.','#f48a7f',8],
    ['leg','Broken Leg','Tur başına yalnız bir kare ilerleyebilir.','#ed9696',12],
    ['sleep','Sleeping','Uyanana kadar hareket edemez ve konuşamaz.','#8faae2',3],
    ['happy','Cheerful','Sıcakkanlı ve konuşkan davranır.','#e6c075',4],
    ['wet','Sweaty','Terlemiş ve rahatsız.','#8bbacf',3]
  ]) effects[id]={name,desc,color,duration};
  for(const [id,name,slot,desc] of [
    ['boots','Deri çizme','feet','Çamurlu patikalar için kalın tabanlı.'],['shirt','Keten gömlek','body','Bol kesim, kırık beyaz.'],
    ['pants','Kumaş pantolon','legs','Koyu gri dokuma.'],['cloak','Gezgin pelerini','coat','Gümüş tokalı bir yol pelerini.'],
    ['belt','Deri kemer','belt','Pirinç tokalı.'],['charm','Ay kolyesi','neck','İnce gümüş zincir.'],
    ['cap','Keçe şapka','head','Geniş kenarlı.'],['glove','Eldiven','hands','İçi yünlü deri eldiven.'],
    ['ring','Mühür yüzüğü','ring','Üstünde bir kuş işlemesi var.']
  ]) clothes[id]={name,slot,desc,color:'#d9bd94'};
  return {perks,effects,clothes};
}
export function person(id,name,x,y,node,look,raw,goal,perks=[],mood='Sakin'){
  return {id,name,x,y,node,look,raw,goal,mood,age:'',height:'',weight:'',motivation:'',include:true,
    perks:perks.map(k=>({id:k,mode:'Active',tier:1})),effects:[],gear:{body:'shirt',legs:'pants',feet:'boots',belt:'belt'},
    relations:{},memory:[],plan:null,seated:false,locked:{}};
}
export function relation(a,id){return a.relations[id]||[20,25,30,0,0,0,15]}
export function newWorld(){
  const cast=[
    person('p','Sen',32,34,1,0,'Köye yeni ulaşmış bir gezgin.','Geceyi geçirecek bir yer bul.',['kind','strong']),
    person('alice','Alice',28,31,1,1,'26 yaşında bir çiçekçi. Katie ile eski dost. Biraz kıskanç, ama bunu henüz fark etmedi.','Kayıp gümüş zarı bul.',['flowers','jealous'],'Meraklı'),
    person('katie','Katie',26,32,1,2,'Han sahibinin yeğeni. Alice ile sık sık zar oynar.','Alice’i bir el daha oynamaya ikna et.',['gambler','kind'],'Neşeli'),
    person('bram','Bram',32,27,1,3,'Hancı. Lafı uzatmaz. Kapanıştan önce bardakları toplar.','Tezgâhı temizle, konuklarla ilgilen.',['hot','strong'],'Meşgul'),
    person('john','John',37,34,1,4,'Gezgin ozan. Şarkı sözlerini kimseye göstermiyor.','Bu geceki şarkıyı bitir.',['quiet','tall'],'Dalgın'),
    person('emma','Emma',39,31,1,5,'Orman bekçisi. John ile birlikte yolculuk ediyor.','Yarın için erzak topla.',['kind'],'Yorgun'),
    person('mira','Mira',30,32,0,2,'Yolculardan haber toplayan bir avcı.','Kamp ateşini canlı tut.',['quiet']),
    person('leo','Leo',34,32,2,3,'Pazarda baharat satıyor.','Dükkânı kapat.',['hot'])
  ];
  const people=Object.fromEntries(cast.map(a=>[a.id,a]));
  people.p.gear.coat='cloak';people.alice.gear.neck='charm';people.alice.age=26;
  people.alice.perks[1]={id:'jealous',mode:'Hidden',tier:2};
  people.katie.perks[0].mode='Resisted';people.bram.perks[0].tier=2;
  people.alice.relations.katie=[86,74,65,0,0,5,90];people.katie.relations.alice=[80,90,53,0,0,0,85];
  people.emma.effects.push({id:'tired',left:5});people.emma.seated=true;
  const s={version:1,node:1,turn:1,rounds:[0,0,0],people,order:cast.map(a=>a.id),edits:[{},{},{}],
    catalog:catalog(), log:[], options:{neighbors:false,grid:false,labels:true,interval:3,budget:1}};
  record(s,null,'Yağmur dindi. Ocaktaki odunların çıtırtısı hanı dolduruyor.');
  record(s,people.alice,'Katie, gümüş zarımı gördün mü? Az önce buradaydı.','say','katie');
  record(s,people.katie,'Masadan yuvarlandı. Şöminenin altına baktın mı?','say','alice');
  record(s,people.bram,'tezgâha iki kupa bırakıyor.','act');
  return s;
}
// Objects that break sight also muffle speech. Trace from center to center.
export function perceives(s,a,b,radius=9) {
  if(a.node!==b.node || distance(a,b)>radius)return false;
  const steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  for(let i=1;i<steps;i++){
    const t=tile(s,Math.round(a.x+(b.x-a.x)*i/steps),Math.round(a.y+(b.y-a.y)*i/steps),a.node);
    if(!t||['wall','door','window','shelf','lamp','hearth'].includes(t.obj)) return false;
  }
  return true;
}
export function record(s,a,text,kind='scene',to=''){
  const entry={turn:s.turn,from:a?.id||'',text,kind,to};
  const radius=kind==='say'?9:12;
  if(!a||perceives(s,s.people.p,a,radius)){
    s.log.push(entry); if(s.log.length>180)s.log.shift();
  }
  if(!a)return;
  for(const witness of local(s)){
    if(!perceives(s,witness,a,radius)||witness.effects.some(e=>e.id==='sleep'&&a!==witness))continue;
    witness.memory.push({...entry});if(witness.memory.length>32)witness.memory.shift();
  }
}
