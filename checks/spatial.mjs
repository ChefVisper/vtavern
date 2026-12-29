import {test} from 'node:test';
import assert from 'node:assert/strict';
import {record,newWorld,paint,tile,doorSides,locationName,key,SIZE} from '../game/world.js';
import {zones,zoneAt,enclosure,putTag,boundary} from '../game/rooms.js';
import {sees} from '../game/vision.js';
import {perform,advance} from '../game/engine.js';
import {perception,choose} from '../game/ai.js';
import {settings} from '../game/director.js';
import {updateNeeds} from '../game/life.js';

import {prepare} from '../game/generation.js';
import {placeRule} from '../game/prompt.js';
import {writingContext,continueText} from '../game/writing.js';
import {replaceMessage} from '../game/journal.js';

const director=settings({version:2});
const doors=[
  [22,19,'Balcony','Sitting room'],[23,30,'Sitting room','Hall'],[32,30,'Bedroom 2','Hall'],
  [41,30,'Bedroom 1','Hall'],[44,23,'Bedroom 1','En suite'],[22,34,'Hall','Living room'],
  [39,34,'Hall','Kitchen'],[45,34,'Hall','Bathroom'],[32,40,'WC','Entry'],[31,45,'Entry','Garden']
];
test('all Willow House interiors agree with their physical boundaries, including furniture and the Entry arch',()=>{
  const s=newWorld('home'),mapped=new Set();
  assert.equal(zones(s).length,11);
  for(const z of zones(s)){
    const k=z.tiles.values().next().value;
    assert.deepEqual(enclosure(s,k%SIZE,Math.floor(k/SIZE)).tiles,z.tiles,z.name);
    for(const pos of z.tiles){
      assert.ok(!mapped.has(pos));mapped.add(pos);
      const x=pos%SIZE,y=Math.floor(pos/SIZE);
      assert.equal(boundary(tile(s,x,y).obj),false);
      assert.equal(locationName(s,{x,y}),z.name);
    }
  }
  for(let x=16;x<=48;x++)for(let y=19;y<=45;y++)
    assert.equal(mapped.has(key(x,y)),!boundary(tile(s,x,y).obj),[x,y].join(','));
  assert.equal(zoneAt(s,{x:SIZE+45,y:34}),undefined);
  putTag(s,45,33,'Corridor','Outside the bedrooms');
  assert.equal(locationName(s,{x:31,y:34}),'Entry');
  assert.equal(locationName(s,{x:31,y:33}),'Corridor');
  assert.deepEqual(doorSides(s,{x:45,y:34}),['Corridor','Bathroom']);
});
test('all ten doorways remain thresholds whether closed or open',()=>{
  const s=newWorld('home');
  for(const [x,y,...sides] of doors){
    assert.equal(tile(s,x,y).obj,'door');
    for(const kind of ['door','open']){
      assert.ok(paint(s,x,y,kind));
      assert.equal(zoneAt(s,{x,y}),undefined);
      assert.equal(locationName(s,{x,y}),'Doorway');
      assert.deepEqual(doorSides(s,{x,y}).sort(),sides.sort());
    }
  }
});
test('closed bathroom blocks sight from Hall, opening reveals people and fixtures without teleporting anyone',()=>{
  const s=newWorld('home'),{p,alice}=s.people;
  Object.assign(alice,{x:45,y:33,facing:'S'});Object.assign(p,{x:45,y:35,facing:'N'});
  for(const mode of ['advanced','classic']){
    s.options.vision=mode;
    for(const kind of ['door','open','door']){
      paint(s,45,34,kind);
      const visible=kind==='open';
      assert.equal(sees(s,alice,p),visible);assert.equal(sees(s,p,alice),visible);
      const v=perception(s,alice,false,false,director);
      assert.equal(v.place,'Hall');
      assert.equal(v.nearby.some(b=>b.id==='p'),visible);
      assert.ok(v.objects.some(o=>o.ref==='45,34'&&o.kind===kind));
      assert.equal(v.objects.some(o=>o.kind==='sink'),visible);
    }
  }
  s.options.vision='advanced';
  s.options.visionPartitions=false;assert.ok(sees(s,alice,p));
  s.options.visionPartitions=true;assert.ok(!sees(s,alice,p));
  paint(s,45,34,'lamp');assert.ok(!sees(s,alice,p));
  s.options.vision='all';assert.ok(sees(s,alice,p));
});
test('one AP at a time, the room changes on crossing the threshold and not on issuing visit',()=>{
  const s=newWorld('home'),a=s.people.alice;
  Object.assign(a,{x:45,y:32,facing:'S'});
  let plan={action:'visit',room:'Bathroom'};
  for(const [y,place] of [[33,'Hall'],[34,'Doorway'],[35,'Bathroom'],[36,'Bathroom'],[37,'Bathroom']]){
    assert.ok(perform(s,a,plan,1));plan=a.plan;
    assert.equal(a.y,y);assert.equal(locationName(s,a),place);
    assert.equal(a.memory.some(e=>e.text.includes('arrives in Bathroom')),y===37);
  }
  assert.equal(plan,null);
});


function payload(s,a,c,generation={}){
  const data=perception(s,a,true,false,c);
  const out=prepare({provider:'openrouter',director:c,generation},'',data,true);
  const [system,input]=out.body.messages;
  return {system:system.content,v:JSON.parse(input.content),out};
}
function hallway(){
  const s=newWorld('home'),{p,alice}=s.people;
  Object.assign(alice,{x:45,y:33,facing:'S',plan:{action:'visit',room:'Bathroom'}});
  Object.assign(p,{x:45,y:36,facing:'N'});
  return {s,p,alice};
}
test('actual V1 and V2 requests keep Hall separate from both an invitation and a visible destination',()=>{
  for(const c of [null,director])for(const rp of ['live','omniscient','god']){
    const {s,p,alice}=hallway();
    s.options.rp=rp;s.options.hearing='all';
    s.pending.alice={from:'p',speech:'Come to the bathroom.',directive:'visit',room:'Bathroom'};
    record(s,p,'Come to the bathroom.','say','alice');
    const prompt=()=>payload(s,alice,c,c?{}:{systemPrompt:'Custom instructions.'});
    const {v,system}=prompt();
    assert.ok(system.includes(placeRule));
    assert.equal(v.place,'Hall');assert.equal(v.region,'Willow House');
    assert.deepEqual(v.position,[45,33]);assert.equal(v.possibleDestination,'Bathroom');
    assert.deepEqual(v.travel,{destination:'Bathroom',insideDestination:false});
    assert.equal(v.nearby.length,0);assert.equal(v.heard[0].id,'p');
    assert.equal(v.heard[0].place,undefined);assert.equal(v.heard[0].x,undefined);
    assert.equal(v.objects.some(o=>o.place==='Bathroom'),false);
    assert.ok(!v.roomGuide.some(o=>o.name==='Bathroom'));
    const door=v.objects.find(o=>o.ref==='45,34');
    assert.equal(door.state,'closed');assert.equal(door.inReach,true);
    assert.deepEqual(door.connects,['Hall','Bathroom']);
    paint(s,45,34,'open');
    const opened=prompt().v;
    assert.equal(opened.nearby.find(b=>b.id==='p').place,'Bathroom');
    assert.equal(opened.place,'Hall');assert.equal(opened.travel.insideDestination,false);
    const sink=opened.objects.find(o=>o.ref==='44,38');
    assert.equal(sink.place,'Bathroom');assert.equal(sink.distance,6);assert.equal(sink.inReach,false);
    Object.assign(alice,{y:34});
    assert.deepEqual(prompt().v.doorway,['Hall','Bathroom']);assert.equal(prompt().v.travel.insideDestination,false);
    Object.assign(alice,{y:35});
    assert.equal(prompt().v.place,'Bathroom');assert.equal(prompt().v.travel.insideDestination,true);
    Object.assign(alice,{y:38});
    assert.equal(prompt().v.objects.find(o=>o.ref==='44,38').inReach,true);
  }
});
test('modular scene layers, template expansion and the vision switch filter the same tiles',()=>{
  const {s,alice}=hallway();
  paint(s,45,34,'open');paint(s,44,33,'crate');
  const template='{{region}}|{{zone}}|{{position}}|{{travel}}|{{items}}|{{blocks}}|{{structures}}';
  const get=(...ids)=>{
    const c=settings({version:2,input:12000,blocks:[{id:'custom7',text:template},...ids.map(id=>({id,on:false}))]});
    return payload(s,alice,c).v;
  };
  const full=get(),parts=full.guidance[0].split('|');
  assert.deepEqual(parts.slice(0,3),['Willow House','Hall','[45,33]']);
  assert.deepEqual(JSON.parse(parts[3]),full.travel);
  assert.ok(JSON.parse(parts[4]).some(v=>v.kind==='crate'&&v.place==='Hall'));
  assert.equal(JSON.parse(parts[5]).underfoot,'floor');
  assert.equal(JSON.parse(parts[5]).N,'runner');
  assert.ok(JSON.parse(parts[6]).some(v=>v.state==='open'));
  assert.ok(JSON.parse(parts[6]).some(v=>v.kind==='wall'));
  assert.ok(get('items').objects.every(o=>boundary(o.kind)));
  assert.ok(get('structures').objects.every(o=>!boundary(o.kind)));
  assert.equal(get('blocks').blocks,undefined);
  const blind=get('vision');
  assert.deepEqual(blind.objects,[]);assert.equal(blind.blocks,undefined);assert.equal(blind.place,'Hall');
  const hidden=get('location');
  for(const k of ['place','position','region','doorway','travel','roomGuide'])assert.equal(hidden[k],undefined);
  assert.ok(hidden.objects.every(o=>!o.place&&!o.connects));
  assert.ok(hidden.nearby.every(b=>!b.place));
  assert.equal(get('activity').travel,undefined);
  assert.equal(get('location','items','blocks','structures').guidance[0],'||||[]||[]');
});
test('context trimming keeps actual place and travel status, templates only reference surviving records',()=>{
  const {s,alice}=hallway();s.options.vision='all';
  const c=settings({version:2,input:3300,blocks:[{id:'custom1',text:'{{zone}} {{items}}'},{id:'custom2',text:'{{structures}}'}]});
  const {v,out}=payload(s,alice,c);
  assert.ok(out.trimmed);assert.ok(out.tokens<=3300);
  assert.equal(v.place,'Hall');assert.equal(v.travel.insideDestination,false);
  assert.equal(v.guidance[0],'Hall '+JSON.stringify(v.objects.filter(o=>!boundary(o.kind))));
  assert.deepEqual(JSON.parse(v.guidance[1]),v.objects.filter(o=>boundary(o.kind)));
});
test('region and room use the acting character’s node and current custom tag',()=>{
  const s=newWorld(),a=s.people.mira;
  assert.equal(payload(s,a,director).v.region,'Pinewood');
  assert.equal(payload(s,a,director).v.place,'Pinewood');
  const {s:home,alice}=hallway();
  putTag(home,45,33,'Upper passage','Floorboards creak here.');
  const v=payload(home,alice,director).v;
  assert.equal(v.place,'Upper passage');
  assert.ok(v.roomGuide.find(r=>r.name===v.place).description.includes('creak'));
  assert.deepEqual(v.objects.find(o=>o.kind==='door').connects,['Upper passage','Bathroom']);
});
const modelConfig={provider:'openrouter',url:'https://example.invalid',director};
test('a multi-turn walk sends the pre-move tile on each real End Turn request and never grants sight across a closed door',async t=>{
  const {s,p,alice}=hallway(),requests=[];
  Object.assign(p,{x:43,y:32});
  Object.assign(alice,{x:45,y:32});
  Object.assign(s.options,{rp:'live',maxAP:1,interval:0});
  t.mock.method(globalThis,'fetch',async(_,init)=>{
    requests.push(JSON.parse(JSON.parse(init.body).messages[1].content));
    return Response.json({choices:[{message:{content:'{"action":"wait","beat":"She pauses briefly."}'}}]});
  });
  const model=(state,a,asked,check)=>choose(modelConfig,state,a,asked,check);
  for(let turn=0;turn<4;turn++)await advance(s,{target:'alice'},model,director);
  assert.deepEqual(requests.map(v=>[v.self.id,v.place,v.travel.insideDestination]),[
    ['alice','Hall',false],['alice','Hall',false],['alice','Doorway',false],['alice','Bathroom',true]
  ]);
  assert.ok(requests.slice(0,2).every(v=>!v.objects.some(o=>o.place==='Bathroom')));
  assert.ok(requests[2].objects.some(o=>o.place==='Bathroom'&&!o.inReach));
});
test('Continue keeps the actor’s current area, trims secondary detail and uses the original room on old messages',async t=>{
  const {s,alice}=hallway();s.options.rp='omniscient';
  for(let i=0;i<10;i++)record(s,alice,'A long exchange. '.repeat(30),'say');
  const first=s.log.at(-1);
  let sent;
  t.mock.method(globalThis,'fetch',async(_,init)=>{
    sent=JSON.parse(JSON.parse(init.body).messages[1].content);
    return Response.json({choices:[{message:{content:'stops.'}}]});
  });
  const cfg={...modelConfig,generation:{context:1500,maxTokens:250}};
  await continueText(cfg,s,alice.id,'She');
  assert.equal(sent.place,'Hall');assert.equal(sent.travel.insideDestination,false);
  assert.equal(sent.prefix,'She');assert.ok(sent.recent.length<10);
  Object.assign(alice,{x:45,y:37,plan:null});
  assert.equal(writingContext(s,alice.id,'').place,'Bathroom');
  await continueText(cfg,s,alice.id,'She',first);
  assert.equal(sent.place,'Hall');assert.equal(sent.objects,undefined);
  delete first.at;
  assert.equal(writingContext(s,alice.id,'',first).place,undefined);
});
test('Live writing and historical edits never reveal an unheard route or an unseen area to a listener',()=>{
  const {s,p,alice}=hallway();Object.assign(s.options,{rp:'live',hearing:'all'});
  record(s,alice,'Wait for me.','say','p');
  const first=s.log.at(-1);
  assert.equal(first.at.place,'Hall');assert.equal(p.memory.at(-1).at,undefined);
  assert.equal(writingContext(s,alice.id,'',first).place,undefined);
  assert.equal(writingContext(s,alice.id,'').place,undefined);
  replaceMessage(s,[first],'"Just a moment."');
  assert.equal(p.memory.at(-1).at,undefined);
  assert.ok(!JSON.stringify(perception(s,p,false,false,director).history).includes('"Hall"'));
  paint(s,45,34,'open');
  const v=writingContext(s,alice.id,'',null,director);
  assert.equal(v.place,'Hall');assert.equal(v.travel,undefined);
  assert.ok(!v.objects.some(o=>o.ref==='47,33'));
  assert.ok(v.objects.some(o=>o.kind==='open'));
  const off=settings({version:2,blocks:[{id:'location',on:false},{id:'vision',on:false}]});
  const disabled=writingContext(s,p.id,'',null,off);
  assert.equal(disabled.place,undefined);assert.deepEqual(disabled.objects,[]);
});
test('full existing prompt profiles keep custom blocks and new switches after a settings round trip',()=>{
  const layers=['location','items','blocks','structures'];
  const old=director.blocks.filter(b=>!layers.includes(b.id));
  while(old.length<40)old.push({id:'custom'+old.length,on:true,text:'Guide '+old.length});
  const migrated=settings({version:2,blocks:old});
  assert.equal(migrated.blocks.length,44);
  for(const b of migrated.blocks)if(layers.includes(b.id))b.on=false;
  const saved=settings(JSON.parse(JSON.stringify(migrated)));
  for(const id of layers)assert.equal(saved.on[id],false);
  assert.equal(saved.blocks.find(b=>b.id==='custom39').text,'Guide 39');
});
test('a turn spent in the bathroom doorway does not count as standing outdoors in rain',()=>{
  const {s,p,alice}=hallway();
  paint(s,45,34,'open');alice.y=34;
  const c=settings({version:2,climate:'rain',flags:{climateEffects:true}});
  updateNeeds(s,[p,alice],c);
  assert.equal(alice.life.needs.discomfort,p.life.needs.discomfort);
});
