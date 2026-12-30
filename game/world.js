import {collection,stockDyes} from './styles.js';
import {invalidateVision,seesGesture,seesFace} from './vision.js';
import {clock,direction,identity,mainId} from './scene.js';
import {initialActions} from './actions.js';
import {zoneAt,invalidateRooms,boundary,threshold} from './rooms.js';
import {chance,invalidateSound} from './hearing.js';
import {audible,remember} from './roleplay.js';
import {furnish,houseRegion,categories} from './house.js';
export const nodes = s => s.world==='home'?houseRegion:s.world==='blank'?[{name:s.title||'Meadow',about:'Open ground',icon:'Trees',spawn:[32,32]}]:regions;
export function locationName(s,a){
  const n=a.node??s.node;
  if(threshold(tile(s,a.x,a.y,n)?.obj))return 'Doorway';
  return zoneAt(s,a)?.name||(s.world==='home'?'Garden':nodes(s)[n].name);
}
export function doorSides(s,p){
  const node=p.node??s.node,sides=new Set();
  for(const [dx,dy] of dirs){
    const x=p.x+dx,y=p.y+dy,t=tile(s,x,y,node);
    if(t&&!boundary(t.obj))sides.add(locationName(s,{x,y,node}));
  }
  return [...sides];
}
// All coordinates are local to a node. Only edits, never generated terrain, enter a save.
export const SIZE = 64;
export const regions = [
  {name:'Pinewood', icon:'Trees', about:'Old campsite', spawn:[32,34]},
  {name:'Ember Inn', icon:'Beer', about:'Tavern and courtyard', spawn:[32,34]},
  {name:'Market Square', icon:'Store', about:'Village center', spawn:[32,34]}
];
export const objects = Object.assign({open:'Open door'},...Object.values(categories));
export const floors = Object.keys(categories.Floors);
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
function generate(n,home) {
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
  if(home)furnish(put,rect);
  else if(n===1){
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
  if(!inBounds(x,y)||!nodes(s)[n])return null;
  const id=s.world+":"+n;
  if(!bases.has(id))bases.set(id,s.world==='blank'?
    Array.from({length:SIZE*SIZE},()=>({terrain:'grass',obj:''})):generate(n,s.world==='home'));
  return s.edits[n][key(x,y)]||bases.get(id)[key(x,y)];
}
export function applyTiles(s,changes){
  invalidateRooms(s);invalidateSound(s);invalidateVision(s);
  for(const [k,t] of changes)s.edits[s.node][k]=t;
}
export function paint(s,x,y,type){
  const t=tile(s,x,y);
  if(!t||occupant(s,x,y)||!(type==='erase'||Object.hasOwn(objects,type)))return false;
  const next=floors.includes(type)?{...t,terrain:type}:{terrain:t.terrain,obj:type==='erase'?'':type};
  applyTiles(s,[[key(x,y),next]]);
  return true;
}
export const tiers = ['I','II','III','IV','V'];
export const modes = ['Active','Hidden','Resisted'];
export const slots = {head:'Head',neck:'Neck',hands:'Hands',coat:'Upper outer',body:'Upper inner',vest:'Upper underwear',legs:'Lower outer',lining:'Lower inner',underwear:'Underwear',belt:'Belt',feet:'Feet',ring:'Accessory'};
export const dimensions = ['Friendship','Trust','Respect','Attraction','Fear','Resentment','Familiarity'];
export function extraClothes(){
  return {...collection(),...Object.fromEntries([
    ['gardenHat','Garden hat','head','#b2975d','A straw brim tied with a faded green ribbon.'],
    ['raincoat','Raincoat','coat','#bc7a40','Amber oilcloth with a deep hood and a wooden toggle.'],
    ['cardigan','Knit cardigan','coat','#778f7b','Soft sage wool, mended at both elbows.'],
    ['blouse','Cotton blouse','body','#98b7c5','Sky blue cotton with a row of pearl buttons.'],
    ['mittens','Mittens','hands','#8c545c','Warm wool joined by a long, braided cord.'],
    ['scarf','Silk scarf','neck','#9885bd','A violet scarf embroidered with swallows.'],
    ['slippers','House slippers','feet','#9f7871','Soft felt with a quiet sole.'],
    ['bracelet','Braided bracelet','ring','#6fbbb1','Two strands of turquoise thread with a silver knot.']
  ].map(([id,name,slot,color,desc])=>[id,{name,slot,color,desc}]))};
}
function catalog(){
  const perks={},effects={},clothes={};
  function perk(id,name,desc,color,levels=[],body=false){perks[id]={name,desc,color,levels,body}}
  perk('kind','Kind','Notices when others need help and offers it freely.','#8bc7ab');
  perk('hot','Short-Tempered','Impatient. Even small setbacks can make their voice rise.','#f19375',
    ['Gets tense easily.','Runs out of patience quickly.','Snaps at people.','Often gives in to anger.','Explodes at the smallest setback.']);
  perk('jealous','Jealous','Feels threatened when someone close gives others attention.','#bc9bee',
    ['Occasionally uneasy.','Struggles to share attention.','Questions perceived rivals.','Frequently possessive.','Jealousy dominates decisions.']);
  perk('flowers','Flower Lover','Notices wildflowers and cares for plants.','#ec9bb4');
  perk('gambler','Gambling Addict','Has difficulty turning down a wager.','#e2b178');
  perk('quiet','Quiet','Listens first and speaks when necessary.','#90b2eb');
  perk('tall','Tall','Tall in stature.','#acaeed',[],true);
  perk('strong','Athletic','An athletic build.','#afcb97',[],true);
  for(const [id,name,desc,color,duration] of [
    ['tired','Tired','Moves two fewer tiles per turn.','#a5b2cf',5],
    ['drunk','Drunk','Unsteady. Moves one fewer tile.','#d5a5e0',6],
    ['wound','Wounded','Moves three fewer tiles due to injury.','#f48a7f',8],
    ['leg','Broken Leg','Can only move one tile per turn.','#ed9696',12],
    ['sleep','Sleeping','Cannot act or speak until awake.','#8faae2',3],
    ['happy','Cheerful','Warm and talkative.','#e6c075',4],
    ['wet','Sweaty','Sweaty and uncomfortable.','#8bbacf',3]
  ]) effects[id]={name,desc,color,duration};
  for(const [id,name,slot,desc] of [
    ['briefs','Cotton briefs','underwear','Soft cotton underwear.'],['vest','Camisole','vest','A light base layer.'],
    ['tights','Tights','lining','Wool tights.'],['shorts','Linen shorts','lining','A lightweight inner layer.'],
    ['jacket','Field jacket','coat','Waxed canvas.'],['skirt','Pleated skirt','legs','Dark green wool.'],
    ['boots','Leather boots','feet','Thick soles for muddy trails.'],['shirt','Linen shirt','body','Loose, off-white linen.'],
    ['pants','Trousers','legs','Dark gray weave.'],['cloak','Travel cloak','coat','A road cloak with a silver clasp.'],
    ['belt','Leather belt','belt','Brass buckle.'],['charm','Moon pendant','neck','A thin silver chain.'],
    ['cap','Felt hat','head','Wide brim.'],['glove','Gloves','hands','Wool-lined leather.'],
    ['ring','Signet ring','ring','Engraved with a bird.']
  ]) clothes[id]={name,slot,desc,color:stockDyes[id]};
  return {needs:{},dna:{},feelings:{},perks,effects,clothes:{...clothes,...extraClothes()},actions:initialActions()};
}
export function person(id,name,x,y,node,look,raw,goal,perks=[],mood='Calm'){
  return {id,name,x,y,node,look,raw,goal,mood,facing:'S',publicCard:true,age:'',height:'',weight:'',motivation:'',include:true,
    perks:perks.map(k=>({id:k,mode:'Active',tier:1})),effects:[],facts:[],pins:'',gear:{underwear:'briefs',vest:'vest',body:'shirt',legs:'pants',feet:'boots',belt:'belt'},
    relations:{},memory:[],plan:null,seated:false,locked:{}};
}
export function relation(a,id){return a.relations[id]||[20,25,30,0,0,0,15]}
export function newWorld(world="inn"){
  const cast=[
    person('p','You',32,34,1,0,'A traveler new to the village.','Find a room for the night.',['kind','strong']),
    person('alice','Alice',28,31,1,1,'A 26-year-old florist and longtime friend of Katie.','Find the missing silver die.',['flowers','jealous'],'Curious'),
    person('katie','Katie',26,32,1,2,'Niece of the innkeeper. Often plays dice with Alice.','Convince Alice to play one more round.',['gambler','kind'],'Cheerful'),
    person('bram','Bram',32,27,1,3,'A terse innkeeper. Collects the glasses before closing time.','Wipe down the bar and check on guests.',['hot','strong'],'Busy'),
    person('john','John',37,34,1,4,'A traveling bard. Keeps his lyrics to himself.','Finish the song for tonight.',['quiet','tall'],'Distracted'),
    person('emma','Emma',39,31,1,5,'A forest ranger traveling with John.','Gather provisions for tomorrow.',['kind'],'Tired'),
    person('mira','Mira',30,32,0,2,'A hunter who collects news from travelers.','Tend the campfire.',['quiet']),
    person('leo','Leo',34,32,2,3,'A spice seller at the market.','Close up shop.',['hot'])
  ];
  const people=Object.fromEntries(cast.map(a=>[a.id,a]));
  const outfits={
    p:{coat:'cloak',belt:'pouch'},
    alice:{body:'blouse',legs:'skirt',neck:'charm',feet:'laceups',belt:'sash'},
    katie:{body:'stripe',legs:'culottes',neck:'bow',ring:'bangles',feet:'slippers'},
    bram:{body:'tunic',belt:'pouch',hands:'cuffs'},
    john:{coat:'cardigan',neck:'scarf',head:'cap',ring:'ring'},
    emma:{coat:'jacket',legs:'cargo',hands:'glove',belt:'pouch'},
    mira:{coat:'raincoat',head:'woolCap',legs:'cargo',hands:'mittens'},
    leo:{body:'stripe',belt:'sash',head:'gardenHat',feet:'sandals'}
  };
  for(const [id,gear] of Object.entries(outfits))Object.assign(people[id].gear,gear);
  people.alice.age=26;
  Object.assign(people.alice,{
    personality:'Attentive and practical. Offers help through small favors before asking personal questions.',
    mannerisms:'Rolls a loose stem or a scrap of twine between her fingers when thinking.',
    example:'“Give it another day. Half the flowers in that window looked dead on Monday.”'
  });
  Object.assign(people.katie,{
    personality:'Quick to tease a friend, slow to admit a loss. Quietly looks out for anyone left out of the group.',
    mannerisms:'Counts on her knuckles and leans across the table when a story catches her interest.',
    example:'“One last round. And this time you can count the dice yourself.”'
  });
  people.bram.mannerisms='Checks the door between tasks. Rarely uses two words when one will do.';
  people.emma.personality='Used to long silences on the trail. Notices weather, wet footprints and changes in the light.';
  people.john.personality='Tries out phrases under his breath. Deflects praise with a dry joke.';
  people.alice.perks[1]={id:'jealous',mode:'Hidden',tier:2};
  people.katie.perks[0].mode='Resisted';people.bram.perks[0].tier=2;
  people.alice.relations.katie=[86,74,65,0,0,5,90];people.katie.relations.alice=[80,90,53,0,0,0,85];
  people.emma.effects.push({id:'tired',left:5});people.emma.seated=true;
  const s={version:2,sequence:0,time:{minutes:1170,step:5},worldContext:'',controlled:'p',tags:[],pending:{},world,notes:'',node:1,turn:1,rounds:[0,0,0],people,order:cast.map(a=>a.id),edits:[{},{},{}],
    catalog:catalog(), log:[], options:{vision:'advanced',visionRadius:2,visionRange:12,visionAngle:100,visionOverlay:false,hearing:'classic',overlay:false,neighbors:false,grid:false,labels:true,interval:3,budget:1}};
  for(const a of cast)a.facing=direction(a,a.id==='p'?people.alice:people.p);
  if(world==='blank'){
    s.node=0;s.rounds=[0];s.edits=[{}];s.order=['p'];
    s.people={p:person('p','You',32,32,0,0,'A traveler in a new place.','Explore the landscape.')};
    return s;
  }
  if(world==='home'){
    s.node=0;s.rounds=[0];s.edits=[{}];s.order=['p','alice','katie'];
    s.people=Object.fromEntries(s.order.map(id=>[id,people[id]]));
    Object.assign(people.p,{node:0,x:22,y:39,raw:'A resident of Willow House.',goal:'Settle in for the evening.'});
    Object.assign(people.alice,{node:0,x:26,y:37,raw:'Alice is a florist and a longtime friend of Katie. She tends the balcony garden.',goal:'Bring the plants indoors before the storm.'});
    Object.assign(people.katie,{node:0,x:20,y:39,raw:'Katie shares the house with Alice. She enjoys cooking and card games.',goal:'Decide what to cook for dinner.'});
    for(const a of Object.values(s.people))a.facing=direction(a,a.id==='p'?people.alice:people.p);
    record(s,null,'Rain taps against the living room windows. A half-finished puzzle covers the coffee table.');
    record(s,people.alice,'I left the basil on the balcony. Is it still raining?','say','katie');
    record(s,people.katie,'Give it five minutes. I can hear the gutters from here.','say','alice');
    return s;
  }
  record(s,null,'The rain has stopped. Logs crackle in the hearth.');
  record(s,people.alice,'Katie, have you seen my silver die? It was right here.','say','katie');
  record(s,people.katie,'It rolled off the table. Have you checked under the fireplace?','say','alice');
  record(s,people.bram,'sets two mugs on the bar.','act');
  return s;
}
// Objects that break sight also muffle speech. Trace from center to center.
export function perceives(s,a,b,radius=9) {
  if(a.node!==b.node || distance(a,b)>radius)return false;
  const steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  for(let i=1;i<steps;i++){
    const t=tile(s,Math.round(a.x+(b.x-a.x)*i/steps),Math.round(a.y+(b.y-a.y)*i/steps),a.node);
    if(!t||['wall','door','window','shelf','lamp','hearth','dresser','fridge','cupboard'].includes(t.obj)) return false;
  }
  return true;
}
export const playerOf=s=>s.people[s.controlled||'p'];
// Roll exactly once per listener and line. The log, request queue and memory
// all consume that same result, even if the speaker later walks away.
export function record(s,a,text,kind='scene',to='',random=Math.random){
  const now=clock(s);
  s.sequence=(s.sequence||0)+1;
  const entry={id:s.sequence,turn:s.turn,pov:mainId(s),day:now.day,time:now.time,from:a?.id||'',name:a?identity(s,a):'',text,kind,to};
  const observed=new Set();
  const speech=kind==='say',byEar=audible(kind);
  if(a){
    const witnesses=kind==='intent'?[a]:byEar&&s.options.hearing==='all'?Object.values(s.people):local(s);
    for(const witness of witnesses){
      if(a!==witness){
        if(byEar){
          const p=chance(s,witness,a);
          if(p<=0||p<1&&random()>=p)continue;
        }else if(!seesGesture(s,witness,a,text))continue;
      }
      observed.add(witness.id);
      if(a===playerOf(s)&&speech&&to===witness.id)remember(witness,entry.name+' said “'+text+'”',s.turn,{event:entry.id,from:a.id});
      const memory={...entry};
      if(!byEar&&witness!==a&&!seesFace(s,witness,a))memory.backView=true;
      witness.memory.push(memory);if(witness.memory.length>32)witness.memory.shift();
    }
  }
  if(s.options.rp&&a)entry.audience=[...observed];
  if(s.options.rp||!a||observed.has(playerOf(s).id)){
    // Keep the writer's location on the log only, after distributing
    // memories. Hearing a line must never disclose its source tile.
    if(a)entry.at={region:nodes(s)[a.node].name,place:locationName(s,a)};
    s.log.push(entry);if(s.log.length>180)s.log.shift();
  }
  return observed;
}
