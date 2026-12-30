import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld, tile, dirs, distance, paint, local, perceives, record, relation} from '../game/world.js';
import {advance as advanceRound, addEffect, cycle, range, pathTo, travel, perform} from '../game/engine.js';
import {choose, endpoint, fill, perception} from '../game/ai.js';

// Deterministic model fixtures exercise the turn engine without provider access.
function fixture(s,a){
  const line=s.pending[a.id],say=line?.speech||'',target=line?.from;
  if(/sarıl|hug/i.test(say))return {action:'hug',target,say:'Come here, then.'};
  if(/dışarı/i.test(say))return {action:'exit',target,say:'I’ll get the door.'};
  if(/yemek/.test(say))return {action:'eat',target};
  if(/uzaklaş/.test(say))return {action:'away',target};
  if(/saç|hair/i.test(say))return {action:'approach',target};
  if(line?.room)return {action:'wait',target,accept:true,say:'I’ll meet you there.'};
  if(session(s,a))return {action:'wait',act:'tries to pin the other thumb.'};
  if(a.goal?.startsWith('Finished: Go to Kitchen')&&s.rounds[s.node]>=a.nextTask)
    return {action:'visit',room:'Balcony'};
  return {action:'wait'};
}
const advance=(s,input,model=fixture)=>advanceRound(s,input,model);

test('a wall blocks both diagonal shortcuts, an occupied destination allows swapping',()=>{
  const s=newWorld(),p=s.people.p;
  paint(s,32,33,'wall');
  const path=pathTo(s,p,{x:32,y:32});
  assert.equal(path.length,4);
  let prev=p;
  for(const q of path){assert.equal(distance(q,prev),1);assert.notEqual(tile(s,q.x,q.y).obj,'wall');prev=q}
  assert.deepEqual(pathTo(s,p,s.people.alice).at(-1),{x:s.people.alice.x,y:s.people.alice.y});
  assert.equal(paint(s,p.x,p.y,'barrel'),false);
});
test('remote hug moves first and changes both directed bonds exactly once',async()=>{
  const s=newWorld(),{p,alice}=s.people;
  addEffect(s,alice,'leg',2);
  await advance(s,{say:'Alice, gel de sana sarılayım'});
  assert.equal(distance(p,alice),5);assert.equal(alice.plan.action,'hug');
  assert.equal(relation(p,alice.id)[0],20);
  await advance(s,{});await advance(s,{});
  assert.equal(distance(p,alice),1);assert.equal(relation(p,alice.id)[0],23);
  assert.equal(relation(alice,p.id)[0],23);
  assert.equal(s.log.filter(e=>e.from==='alice'&&e.text==='Come here, then.').length,1);
});
test('diagonal proximity cannot substitute for a free neighbor',()=>{
  const s=newWorld(),{p,alice}=s.people;
  Object.assign(alice,{x:31,y:33});
  for(const [x,y] of dirs)paint(s,p.x+x,p.y+y,'wall');
  assert.equal(perform(s,alice,{action:'hug',target:'p'}),false);
  assert.equal(relation(p,alice.id)[0],20);
});
test('exit opens a door, crosses its threshold and preserves a single reply',async()=>{
  const s=newWorld(),a=s.people.alice;
  await advance(s,{say:'Hadi dışarı çıkalım',target:'alice'});
  await advance(s,{});await advance(s,{});
  assert.equal(tile(s,32,39).obj,'open');assert.equal(a.y,40);
  assert.equal(a.memory.filter(e=>e.text==='I’ll get the door.').length,1);
});
test('eat uses a free chair adjacent to a table, retreat increases distance',async()=>{
  const s=newWorld(),{p,alice}=s.people;
  await advance(s,{say:'Masada yemek yiyelim',target:'alice'});
  assert.equal(tile(s,alice.x,alice.y).obj,'chair');assert.ok(alice.seated);
  assert.ok(dirs.some(([x,y])=>tile(s,alice.x+x,alice.y+y).obj==='table'));
  const d=distance(p,alice);await advance(s,{say:'Alice uzaklaş'});
  assert.ok(distance(p,alice)>d);assert.equal(alice.seated,false);
});
test('travel freezes inactive NPCs, their memories, plans and effects',async()=>{
  const s=newWorld();const before=structuredClone(s.people.emma);
  assert.ok(travel(s,0));for(let i=0;i<10;i++)await advance(s,{});
  assert.deepEqual(s.people.emma,before);assert.equal(s.rounds[1],0);
  assert.equal(travel(s,-1),false);assert.ok(travel(s,1));
  for(let i=0;i<5;i++)await advance(s,{});
  assert.equal(s.people.emma.effects.length,0);
});
test('a wall excludes unseen knowledge from actor prompts',()=>{
  const s=newWorld(),{p,alice,katie}=s.people;
  Object.assign(alice,{x:32,y:32,include:false});paint(s,32,33,'wall');
  const secret='sadece benim bildiğim';
  record(s,p,secret,'say');
  assert.ok(!perceives(s,p,alice));katie.raw=secret;
  const data=perception(s,alice,false,false);
  assert.ok(!JSON.stringify(data).includes(secret));
  assert.equal(data.self.background,undefined);
  assert.equal(data.self.traits[1].mode,'Hidden');
  assert.ok(data.self.traits[1].level);assert.equal(data.allowedEffects.length,0);
});
test('changing cyclic initiative controls execution and preserves an upper request budget',async()=>{
  const s=newWorld(),calls=[];
  s.order=['john','p','emma','bram','alice','katie','leo','mira'];s.options.budget=2;
  assert.deepEqual(cycle(s).map(a=>a.id),['emma','bram','alice','katie','john']);
  await advance(s,{say:'Merhaba',target:'alice'},async(_,a,asked)=>{
    calls.push([a.id,asked]);return {action:'wait'};
  });
  assert.deepEqual(calls,[['emma',false],['alice',true]]);
});
test('the third-turn check only adds known effects and respects locked fields',async()=>{
  const s=newWorld(),a=s.people.alice;let checks=[];
  const model=async(_,actor,asked,check)=>{checks.push(check);return {action:'wait',effect:'drunk'}};
  for(let i=0;i<3;i++)await advance(s,{target:'alice',say:'Hey'},model);
  assert.deepEqual(checks,[false,false,true]);assert.equal(a.effects[0].left,6);
  a.effects=[];a.locked.effects=true;
  for(let i=0;i<3;i++)await advance(s,{target:'alice',say:'Hey'},model);
  assert.deepEqual(a.effects,[]);
  addEffect(s,a,'sleep',2);assert.equal(range(a),0);addEffect(s,a,'unknown',100);
  assert.equal(a.effects.length,1);
});
test('AI auto-fill never overwrites authored values, disabled data or locks',async t=>{
  t.mock.method(globalThis,'fetch',async(_,opts)=>{
    const data=JSON.parse(JSON.parse(opts.body).messages[1].content);
    const result=data.character.characterDescription?{age:28,height:170,ids:['tired']}:{ids:[]};
    return Response.json({choices:[{message:{content:JSON.stringify(result)}}]});
  });
  const s=newWorld(),a=s.people.alice;
  a.raw='28 yaşında, 170 cm, 62 kg ve yorgun.';
  await fill({url:"https://example.invalid"},s,a,'profile');assert.equal(a.age,26);assert.equal(a.height,170);
  a.include=false;assert.equal(await fill({url:"https://example.invalid"},s,a,'effects'),0);
  a.include=true;a.locked.effects=true;assert.equal(await fill({url:"https://example.invalid"},s,a,'effects'),0);
  a.locked.effects=false;assert.equal(await fill({url:"https://example.invalid"},s,a,'effects'),1);
});
test('reject invalid endpoints, off-node actors and arbitrary model movement',async t=>{
  assert.throws(()=>endpoint('http://outside.invalid'));
  assert.equal(endpoint('http://127.0.0.1:5001/v1/'),'http://127.0.0.1:5001/v1/chat/completions');
  const s=newWorld();let value;
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(value)}}]}));
  const run=()=>choose({url:'https://example.invalid',model:'x'},s,s.people.alice,true,false,new AbortController().signal);
  value={action:'walk',x:0,y:0};assert.equal((await run()).action,'wait');
  value={action:'hug',target:'mira'};assert.equal((await run()).action,'wait');
  value={action:'approach',target:'p',x:0,y:0,effect:'tired'};
  const plan=await run();assert.equal(plan.x,undefined);assert.equal(plan.effect,'');
});
test('100 wait turns keep all actors in distinct, walkable tiles with bounded memory',async()=>{
  const s=newWorld();
  for(let i=0;i<100;i++){
    await advance(s,{});
    const cast=local(s);
    assert.equal(new Set(cast.map(a=>a.x+','+a.y)).size,cast.length);
    assert.ok(cast.every(a=>['','open','chair'].includes(tile(s,a.x,a.y).obj)&&a.memory.length<=32));
  }
  assert.ok(s.log.length<=180);
});
import {rooms,roomAt,seats,categories} from '../game/house.js';
import {parseLine,recall,remember} from '../game/roleplay.js';
import {listModels,providers,request} from '../game/providers.js';
import {upgrade} from '../game/saves.js';

test('straight quotes, curly quotes and gestures preserve their order and speaker',async()=>{
  const parts=parseLine('You opened your arms "Come hug me" You smile. “Please?”');
  assert.deepEqual(parts.map(e=>e.kind),['act','say','act','say']);
  const s=newWorld();
  await advance(s,{text:'You opened your arms "Come hug me"',target:'alice'});
  const seen=s.people.alice.memory.filter(e=>e.from==='p');
  assert.deepEqual(seen.map(e=>e.kind),['act','say']);
  assert.equal(distance(s.people.alice,s.people.p),1);
  assert.equal(parseLine('A smile')[0].kind,'act');
});
test('narrated movement and an indirect hair cue both use real paths',async()=>{
  for(const text of ['"Saçında bir şey var"','“There is something in your hair.”']){
    const s=newWorld(),{p,alice}=s.people;
    await advance(s,{text,target:'alice'});
    assert.equal(distance(p,alice),1);
  }
  const s=newWorld('home');
  await advance(s,{text:'I walk to Alice.',target:'alice'});
  assert.equal(distance(s.people.p,s.people.alice),1);
});
test('each named room is accessible, world travel is disabled at home',()=>{
  for(const [room] of rooms){
    const s=newWorld('home'),p=s.people.p;
    assert.equal(travel(s,1),false);
    assert.equal(perform(s,p,{action:'visit',room}),true,room);
    for(let i=0;p.plan&&i<15;i++)perform(s,p,p.plan);
    assert.equal(roomAt(p.x,p.y),room);
    assert.equal(p.plan,null);
  }
  const s=newWorld('home');
  assert.equal(tile(s,31,45).obj,'door');
  assert.equal(tile(s,22,19).obj,'door');
  assert.equal(tile(s,44,23).obj,'door');
  assert.equal(tile(s,32,40).obj,'door');
  assert.equal(tile(s,32,39).obj,'wall');
  assert.equal(tile(newWorld(),32,39).obj,'door');
  assert.ok(Object.keys(categories).length>=7);
});
test('an explicit exit uses the front door, never the nearest interior door',()=>{
  const s=newWorld('home'),p=s.people.p;
  perform(s,p,{action:'exit'});
  for(let i=0;i<20&&p.plan;i++)perform(s,p,p.plan);
  assert.deepEqual([p.x,p.y],[31,46]);
  assert.equal(tile(s,31,45).obj,'open');
});
test('solid furniture and seats cannot be shortcuts',()=>{
  const s=newWorld(),p=s.people.p;
  for(const obj of ['counter','fridge','bath','bed',...seats]){
    paint(s,32,33,obj);
    const path=pathTo(s,p,{x:32,y:32});
    assert.equal(path.length,4,obj);
    assert.ok(!path.some(q=>q.x===32&&q.y===33));
  }
});
test('observed changes are directional, bounded and optional, honoring manual locks',async()=>{
  const s=newWorld(),{alice,p}=s.people;
  const model=async()=>({action:'wait',relationship:{target:'p',delta:{Friendship:250,Trust:-40,Attraction:'10'}}});
  await advance(s,{say:'hello',target:'alice'},model);
  assert.deepEqual(relation(alice,'p').slice(0,4),[25,20,30,0]);
  assert.equal(relation(p,'alice')[0],20);
  alice.locked['bond:p']=true;
  await advance(s,{say:'thanks',target:'alice'},model);
  assert.equal(relation(alice,'p')[1],20);
  perform(s,alice,{action:'hug',target:'p'});
  assert.equal(relation(alice,'p')[0],25);
});
test('saved private facts and notes outlast working history without leaking into another card',async()=>{
  const s=newWorld();s.people.alice.pins='A private bookmark';s.notes='A festival is due.';
  await advance(s,{text:'"The violet key belongs to Tessa."',target:'alice'});
  for(let i=0;i<60;i++){
    record(s,s.people.alice,'Noise '+i,'act');
    remember(s.people.alice,'Small detail '+i,i+1);
  }
  const restored=upgrade(JSON.parse(JSON.stringify(s)));
  const {alice,katie}=restored.people;
  record(restored,alice,'Where did I put the violet key?','say');
  assert.ok(recall(alice).some(e=>e.text.includes('Tessa')));
  const a=perception(restored,alice,false,false);
  assert.equal(a.pinned,'A private bookmark');assert.equal(a.notes,s.notes);
  assert.ok(!JSON.stringify(perception(restored,katie,false,false)).includes('private bookmark'));
});
test('legacy saves retain custom names, edits and relations',()=>{
  const s=newWorld();s.version=1;delete s.world;s.people.p.name='Deniz';paint(s,32,33,'crate');
  delete s.people.alice.facts;delete s.catalog.clothes.briefs;
  const restored=upgrade(s);
  assert.equal(restored.world,'inn');assert.equal(restored.people.p.name,'Deniz');
  assert.equal(tile(restored,32,33).obj,'crate');assert.ok(restored.catalog.clothes.briefs);
  assert.equal(restored.people.alice.relations.katie[1],74);
});
test('provider catalog adapters normalize native and chat formats',async t=>{
  let data;
  t.mock.method(globalThis,'fetch',async()=>Response.json(data));
  for(const [provider,[,url]] of Object.entries(providers)){
    data=provider==='horde'?[{name:'sample'}]:provider==='kobold'?{result:'sample'}:{data:[{id:'sample'},{id:'sample'}]};
    assert.deepEqual(await listModels({provider,url}),['sample']);
  }
});
test('only observed object references are valid AI destinations',async t=>{
  const s=newWorld('home'),a=s.people.alice;
  let ref='999,999';
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify({action:'visit',objectRef:ref})}}]}));
  const run=()=>choose({url:'https://example.invalid'},s,a,false,false,new AbortController().signal);
  assert.equal((await run()).action,'wait');
  turnTo(a,'W');
  ref=perception(s,a,false,false).objects.find(o=>o.kind==='tv').ref;
  const plan=await run();assert.equal(plan.object,'tv');perform(s,a,plan);
  assert.equal(distance(a,plan),1);
});
test('native, text, chat and queued provider response formats',async t=>{
  const text='{"action":"wait"}';
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('/async'))return Response.json({id:'x'});
    if(url.endsWith('/status/x'))return Response.json({done:true,generations:[{text}]});
    if(url.endsWith('/generate'))return Response.json({results:[{text}]});
    return Response.json({choices:[{text,message:{content:text}}]});
  });
  for(const [provider,[,url]] of Object.entries(providers)){
    const answer=await request({provider,url,model:'mock'},'Rules',{},new AbortController().signal);
    assert.equal(answer.action,'wait');
  }
});
import {act,control,removeActor,remaining} from '../game/engine.js';
import {zoneAt,putTag,removeTag,enclosure,zones,invitation} from '../game/rooms.js';
import {chance} from '../game/hearing.js';
import {Timeline} from '../game/history.js';
import {playerOf,key} from '../game/world.js';

test('a bathroom invitation survives separation, saved games and a verbal-only agreement',async()=>{
  let s=newWorld('home');
  Object.assign(s.people.p,{x:45,y:36});
  Object.assign(s.people.alice,{x:45,y:37});
  act(s,{text:'"Hadi mutfağa gidelim"',target:'alice'});
  act(s,{action:'walk',x:42,y:32});
  assert.equal(perceives(s,s.people.alice,s.people.p),false);
  assert.equal(s.turn,1);
  s=upgrade(JSON.parse(JSON.stringify(s)));
  const {alice}=s.people;
  await advance(s,{},async(state,a,asked)=>{
    assert.equal(asked,true);
    assert.equal(a.id,'alice');
    const view=perception(state,a,true,false);
    assert.equal(view.possibleDestination,'Kitchen');
    assert.ok(!view.nearby.some(b=>b.id==='p'));
    assert.ok(view.voices.includes('p'));
    return {action:'wait',say:'Tamam.',target:'p'};
  });
  assert.equal(alice.plan.room,'Kitchen');
  assert.equal(alice.goal,'Go to Kitchen');
  for(let i=0;i<6&&alice.plan;i++)await advance(s);
  const destination=zoneAt(s,alice);
  assert.equal(destination.name,'Kitchen');
  assert.ok(Math.hypot(destination.cx-alice.x,destination.cy-alice.y)<2);
  assert.equal(alice.plan,null);
  assert.equal(alice.memory.filter(e=>e.text==='Tamam.').length,1);
  assert.ok(alice.facts.some(f=>f.text.includes('completed')));
  for(let i=0;i<4;i++)await advance(s);
  assert.equal(alice.plan.room,'Balcony');
});
test('an explicit refusal does not commit a character to a room',async()=>{
  const s=newWorld('home');
  await advance(s,{say:'Let’s go to the kitchen',target:'alice'},async()=>({action:'wait',accept:false,say:'Okay, but later.'}));
  assert.ok(!s.people.alice.plan);
});
test('custom room enclosure follows wall edits and lends its description to dialogue',async()=>{
  const s=newWorld('home');
  for(let x=3;x<=11;x++)for(let y=3;y<=11;y++)
    paint(s,x,y,x===3||x===11||y===3||y===11?'wall':'erase');
  assert.throws(()=>enclosure(s,5,5),/door/);
  paint(s,7,11,'door');paint(s,7,7,'table');
  putTag(s,5,6,'Dinlenme Odası','Reading, cushions and hot cocoa. Minderlerde kitap okuyabiliriz.');
  assert.equal(enclosure(s,5,5).tiles.size,49);
  assert.equal(invitation(s,'Hadi dinlenme odasına gidelim').name,'Dinlenme Odası');
  assert.equal(invitation(s,'Hadi minderlerde uzanalım').name,'Dinlenme Odası');
  assert.equal(invitation(s,'Let’s go get some cocoa').name,'Dinlenme Odası');
  assert.equal(invitation(s,'Do not go to the kitchen'),undefined);
  assert.ok(perception(s,s.people.alice,false,false).roomGuide.some(r=>r.description.includes('cocoa')));
  paint(s,7,11,'open');assert.equal(zoneAt(s,{x:5,y:5}).name,'Dinlenme Odası');
  paint(s,6,11,'erase');assert.equal(zoneAt(s,{x:5,y:5}),undefined);
  paint(s,6,11,'wall');
  Object.assign(s.people.p,{x:7,y:12});Object.assign(s.people.alice,{x:8,y:12});
  paint(s,7,11,'door');
  await advance(s,{target:'alice',say:'Hadi minderlerde oturalım.'});
  assert.equal(zoneAt(s,s.people.alice).name,'Dinlenme Odası');
  assert.equal(distance(s.people.alice,{x:7,y:7}),1);
  putTag(s,6,6,'Retreat','A place to rest.');
  assert.equal(s.tags.length,1);
  removeTag(s,s.tags[0]);assert.equal(zones(s).length,rooms.length);
});
test('speech crosses an open bathroom door, a shut door attenuates it, rolls match memory and log',()=>{
  const s=newWorld('home'),{alice,p}=s.people;
  Object.assign(alice,{x:45,y:37});Object.assign(p,{x:45,y:33});
  assert.equal(chance(s,alice,p),0);
  s.options.hearing='flow';
  const muted=chance(s,alice,p);
  assert.ok(muted>0&&muted<0.4);
  assert.equal(chance(s,p,alice),muted);
  assert.equal(chance(s,alice,{x:4,y:4,node:0}),0);
  assert.equal(chance(s,alice,{x:42,y:37,node:0})>0,true);
  for(const [roll,heard] of [[0,true],[0.999,false]]){
    const text='Roll '+roll;
    const audience=record(s,alice,text,'say','p',()=>roll);
    assert.equal(audience.has('p'),heard);
    assert.equal(s.log.some(e=>e.text===text),heard);
    assert.equal(p.memory.some(e=>e.text===text),heard);
  }
  assert.ok(act(s,{action:'use',x:45,y:34,object:'door',verb:'open'}));
  assert.equal(chance(s,alice,p),1);
  assert.equal(remaining(p),6);
  assert.ok(act(s,{action:'use',x:45,y:34,object:'open',verb:'close'}));
  assert.equal(chance(s,alice,p),muted);
  assert.equal(remaining(p),6);
  s.options.hearing='classic';
  act(s,{say:'Kitchen?',target:'alice'});
  assert.equal(s.pending.alice,undefined);
});
test('Everything transmits speech across regions while visual actions stay local',()=>{
  const s=newWorld(),{p,mira}=s.people;
  s.options.hearing='all';
  record(s,p,'Distant song','say');record(s,p,'Silent gesture','act');
  assert.ok(mira.memory.some(e=>e.text==='Distant song'));
  assert.ok(!mira.memory.some(e=>e.text==='Silent gesture'));
});
test('diagonals cost one, speech and nearby actions are free even at zero AP',async()=>{
  const s=newWorld(),p=playerOf(s);
  act(s,{action:'walk',x:33,y:33});assert.equal(remaining(p),5);
  act(s,{action:'walk',x:33,y:37});assert.equal(remaining(p),1);
  act(s,{text:'"Hello"'});assert.equal(remaining(p),1);
  act(s,{action:'walk',x:32,y:38});assert.equal(remaining(p),0);
  act(s,{action:'use',x:32,y:39,object:'door',verb:'open'});
  assert.equal(tile(s,32,39).obj,'open');
  act(s,{text:'"Still here."'});assert.equal(s.log.at(-1).text,'Still here.');
  assert.equal(s.turn,1);assert.equal(remaining(p),0);
  await advance(s);assert.equal(s.turn,2);assert.equal(remaining(p),6);
});
test('one-tile corridor swaps work in both directions without overlap',()=>{
  const s=newWorld(),{p,alice,katie}=s.people;
  Object.assign(alice,{x:32,y:33});Object.assign(katie,{x:32,y:32});
  for(let y=31;y<=35;y++)for(const x of [31,33])paint(s,x,y,'wall');
  paint(s,32,35,'wall');
  assert.ok(act(s,{action:'walk',x:32,y:31}));
  assert.deepEqual([p.y,alice.y,katie.y],[31,34,33]);
  assert.equal(remaining(p),3);
  assert.ok(perform(s,alice,{action:'walk',x:32,y:33}));
  assert.deepEqual([alice.y,katie.y],[33,34]);
  assert.equal(new Set(local(s).map(a=>key(a.x,a.y))).size,local(s).length);
});
test('control changes preserve AP, allow removing the old protagonist and clean live references',async()=>{
  const s=newWorld('home');
  act(s,{action:'walk',x:23,y:39});
  assert.ok(control(s,'alice'));assert.equal(playerOf(s).id,'alice');
  assert.equal(removeActor(s,'alice'),false);
  assert.ok(control(s,'p'));assert.equal(remaining(playerOf(s)),5);
  assert.ok(control(s,'alice'));act(s,{text:'"My move."'});
  assert.equal(s.log.at(-1).from,'alice');
  s.people.katie.plan={action:'approach',target:'p'};
  assert.ok(removeActor(s,'p'));assert.equal(s.people.katie.plan,null);
  assert.deepEqual(s.order,['alice','katie']);assert.ok(removeActor(s,'katie'));
  await advance(s);assert.equal(playerOf(upgrade(JSON.parse(JSON.stringify(s)))).id,'alice');
});
test('undo and redo restore AP, positions, goals and speech, retries replay only the NPC round',async()=>{
  let s=newWorld('home');
  const h=new Timeline(s);
  act(s,{action:'walk',x:23,y:39});h.save(s,'action');
  const input={say:'Go to the kitchen',target:'alice'};
  act(s,input);h.save(s,'message',input);
  await advance(s);h.save(s,'round');
  const first=JSON.stringify(s.people.alice);
  s.catalog.perks.unique={name:'Unique'};s.options.hearing='all';
  s=h.jump(s,0);
  assert.equal(s.catalog.perks.unique.name,'Unique');assert.equal(s.options.hearing,'all');
  assert.equal(s.people.p.x,22);assert.ok(!s.log.some(e=>e.text===input.say));
  s=h.jump(s,3);assert.equal(JSON.stringify(s.people.alice),first);
  s=h.retry(s);
  assert.equal(remaining(s.people.p),5);assert.equal(s.turn,1);
  assert.equal(s.pending.alice.speech,input.say);
  await advance(s);h.save(s,'retry');assert.equal(s.turn,2);
  assert.equal(h.at,3);assert.equal(s.log.filter(e=>e.text===input.say).length,1);
  assert.equal(s.log.filter(e=>e.text==='I’ll meet you there.').length,1);
  s=h.jump(s,1);paint(s,23,38,'plant');h.save(s,'build');
  assert.equal(h.frames.length,3);assert.ok(!h.canRetry);
});
test('0.2 saves acquire a controlled actor and pending queue without losing old progress',async()=>{
  const s=newWorld('home');
  delete s.tags;delete s.controlled;delete s.pending;delete s.options.hearing;
  const upgraded=upgrade(s);
  assert.equal(upgraded.options.hearing,'classic');
  await advance(upgraded,{say:'Let us go to the kitchen',target:'alice'});
  assert.equal(upgraded.people.alice.plan.room,'Kitchen');
});
import {hearingMap,hearingColor} from '../game/hearing.js';
test('combined hearing map matches the strongest listener and invalidates after a door change',()=>{
  const s=newWorld('home'),{alice,katie}=s.people;
  s.options.hearing='flow';
  Object.assign(alice,{x:45,y:37});
  const before=hearingMap(s,[alice,katie]);
  const i=key(45,33);
  assert.equal(before[i],hearingColor(chance(s,alice,{x:45,y:33,node:0})));
  assert.equal(before[key(katie.x,katie.y)],hearingColor(1));
  assert.equal(before[key(0,0)],hearingColor(0));
  assert.equal(hearingMap(s,[alice,katie]),before);
  paint(s,45,34,'open');
  const after=hearingMap(s,[alice,katie]);
  assert.notEqual(before[i],after[i]);assert.equal(after[i],hearingColor(1));
});
test('mixed commands speak from the correct position before walking away',async()=>{
  const s=newWorld('home'),{p,alice}=s.people;
  Object.assign(alice,{x:45,y:37});Object.assign(p,{x:45,y:36});
  act(s,{text:'"Hadi mutfağa gidelim." I walk to the kitchen.',target:'alice'});
  assert.equal(perceives(s,alice,p),false);
  assert.ok(s.pending.alice.speech.includes('mutfağa'));
  assert.equal(s.turn,1);assert.equal(remaining(p),0);
  await advance(s);assert.equal(alice.plan.room,'Kitchen');
});
test('model interactions require a visible matching object and a current verb',async t=>{
  const s=newWorld('home'),a=s.people.alice;
  Object.assign(a,{x:45,y:35,facing:'N'});
  let verb='close';
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify({action:'use',objectRef:'45,34',verb})}}]}));
  const run=()=>choose({url:'https://example.invalid'},s,a,false,false,new AbortController().signal);
  assert.equal((await run()).action,'wait');verb='open';
  const move=await run();assert.ok(perform(s,a,move));
  assert.equal(tile(s,45,34).obj,'open');assert.equal(remaining(a),6);
  assert.equal((await run()).action,'wait');
});
test('switching control across regions leaves characters at their original positions',async()=>{
  const s=newWorld(),{alice,p}=s.people;
  act(s,{say:'Alice, come here',target:'alice'});
  const paused=structuredClone(alice),start={x:p.x,y:p.y,node:p.node};
  assert.ok(control(s,'mira'));assert.equal(s.node,0);
  await advance(s);assert.deepEqual(alice,paused);assert.ok(s.pending.alice);
  assert.ok(control(s,'p'));assert.equal(s.node,1);
  assert.deepEqual({x:p.x,y:p.y,node:p.node},start);
  await advance(s);assert.equal(distance(p,alice),1);
});
import {activityState,session,endActivity} from '../game/interactions.js';
import {optionsFrom,prepare} from '../game/generation.js';
import {generateDefinition} from '../game/definitions.js';

test('a heard recall changes direction before another step and never completes the old goal',async()=>{
  for(const command of ['Geri gel','Come back here']){
    const s=newWorld('home'),{p,alice}=s.people;
    const original=alice.goal;
    await advance(s,{say:'Banyoya git',target:'alice'});
    assert.equal(alice.plan.room,'Bathroom');
    await advance(s,{say:command},async(_s,a)=>{
      assert.equal(a,alice);
      assert.equal(perception(s,a,true,false).latestInstruction,'recall');
      return {action:'wait',say:'Okay.'};
    });
    assert.equal(alice.task,null);assert.equal(alice.plan,null);
    assert.equal(alice.goal,original);assert.equal(distance(p,alice),1);
    assert.ok(!alice.memory.some(e=>e.text.includes('arrives in Bathroom')));
    assert.ok(!alice.facts.some(e=>e.text.includes('Bathroom — completed')));
  }
});
test('orders can change twice in a turn and a stop has no extra movement',async()=>{
  const s=newWorld('home'),a=s.people.alice;
  act(s,{say:'Go to the bathroom',target:'alice'});
  act(s,{say:'Hadi mutfağa gidelim',target:'alice'});
  await advance(s);assert.equal(a.plan.room,'Kitchen');
  const previous=[a.x,a.y];
  await advance(s,{say:'Stop here',target:'alice'});
  assert.deepEqual([a.x,a.y],previous);assert.ok(!a.plan);assert.ok(!a.task);
});
test('an unheard change does not overwrite a plan, an actor can reconsider without a new order',async()=>{
  const s=newWorld('home'),a=s.people.alice;
  await advance(s,{say:'Banyoya git',target:'alice'});
  Object.assign(s.people.p,{x:45,y:36});
  act(s,{say:'Geri gel',target:'alice'});
  assert.equal(s.pending.alice,undefined);
  await advance(s);assert.equal(a.plan.room,'Bathroom');
  const previous=[a.x,a.y];s.options.budget=2;
  await advance(s,{},async(_,actor)=>actor===a?{action:'cancel'}:{action:'wait'});
  assert.deepEqual([a.x,a.y],previous);assert.ok(!a.plan);assert.ok(!a.task);
});
test('thumb wrestling approaches close range and lasts across reload, control and rounds',async()=>{
  let s=newWorld('home');
  act(s,{text:'Alice ile parmak güreşi yapıyorsun'});
  assert.equal(distance(s.people.p,s.people.alice),1);
  assert.deepEqual(activityState(s,s.people.p),{status:'active',name:'Thumb Wrestling',with:'alice',turns:1});
  assert.equal(perception(s,s.people.alice,true,false).activity.with,'p');
  await advance(s);
  s=upgrade(JSON.parse(JSON.stringify(s)));
  const {alice,p}=s.people;
  for(let i=2;i<=6;i++){
    await advance(s);
    assert.equal(session(s,alice).turns,i);
    assert.equal(distance(alice,p),1);assert.ok(!alice.plan);
  }
  assert.ok(alice.memory.some(e=>e.text.includes('pin the other thumb')));
  assert.ok(control(s,'alice'));assert.equal(activityState(s,alice).with,'p');
  assert.ok(endActivity(s,alice));
  assert.equal(activityState(s,p).status,'ended');assert.equal(activityState(s,p).turns,6);
  assert.ok(!endActivity(s,alice));assert.equal(session(s,p),undefined);
  await advance(s);
  assert.equal(perception(s,p,false,false).activity.status,'ended');
});
test('approaching does not count as playing, blocked contact fails, movement ends contact immediately',async()=>{
  const s=newWorld(),{alice,p}=s.people;
  addEffect(s,p,'leg',1);
  act(s,{text:'I thumb wrestle with Alice.'});
  assert.equal(activityState(s,p).status,'approaching');assert.equal(activityState(s,p).turns,0);
  assert.ok(!session(s,alice));
  await advance(s);act(s,{action:'continue'});
  assert.equal(distance(p,alice),1);assert.equal(activityState(s,p).status,'active');
  act(s,{action:'away',target:'alice'});
  assert.equal(activityState(s,p).status,'ended');
  assert.equal(activityState(s,alice).reason,'moved apart');
  const b=newWorld();Object.assign(b.people.alice,{x:31,y:33});
  for(const [dx,dy] of dirs)paint(b,32+dx,34+dy,'wall');
  act(b,{text:'I thumb wrestle with Alice.'});
  assert.equal(activityState(b,b.people.p).status,'failed');
  assert.ok(!session(b,b.people.alice));
});
test('undo and retry preserve sessions, removal and travel clean them up',async()=>{
  let s=newWorld();
  const h=new Timeline(s);
  act(s,{text:'I thumb wrestle with Alice.'});h.save(s,'message');
  await advance(s);h.save(s,'round');
  s=h.retry(s);await advance(s);h.save(s,'retry');
  assert.equal(session(s,s.people.alice).turns,1);
  assert.ok(removeActor(s,'alice'));h.save(s);
  assert.equal(s.activities.length,0);
  s=h.jump(s,h.at-1);assert.equal(s.activities.length,1);
  travel(s,2);assert.equal(s.activities.length,0);
});
test('a model can name a novel activity, maintain it and end it, with the actual state in its prompt',async t=>{
  const s=newWorld('home'),{alice,p}=s.people;
  let response={action:'interact',target:'p',label:'Ribbon Weaving'};
  let payload;
  t.mock.method(globalThis,'fetch',async(_url,init)=>{
    payload=JSON.parse(JSON.parse(init.body).messages[1].content);
    return Response.json({choices:[{message:{content:JSON.stringify(response)}}]});
  });
  const model=(state,a,asked,check)=>choose({url:'https://example.invalid'},state,a,asked,check,new AbortController().signal);
  await advance(s,{text:'I weave a ribbon with Alice.'},model);
  assert.equal(session(s,p).name,'Ribbon Weaving');assert.equal(distance(p,alice),1);
  response={action:'wait',say:'Over the blue strand.'};await advance(s,{},model);
  assert.equal(payload.activity.turns,2);assert.equal(payload.activity.name,'Ribbon Weaving');
  response={action:'end',say:'That will hold.'};await advance(s,{},model);
  assert.ok(!session(s,p));assert.equal(activityState(s,alice).status,'ended');
  response={action:'interact',target:'mira',label:'Weaving'};
  assert.equal((await model(s,alice,false,false)).action,'wait');
});
test('template editing, sampling, context reduction and exact request inspection',async t=>{
  const s=newWorld('home'),a=s.people.alice;
  act(s,{text:'Alice ile parmak güreşi yapıyorsun'});
  const v=perception(s,a,true,false);
  v.history=Array.from({length:18},(_,i)=>({text:i+' '+('detail '.repeat(80))}));
  const c={provider:'openrouter',model:'mock',key:'secret-value',url:'https://example.invalid',
    generation:optionsFrom({systemPrompt:'Stay in character.',rawPrompt:'World\n{{scene}}\nNow reply.',context:'2300',maxTokens:'320',temperature:'0',top_p:'.8',top_k:'44',seed:'0',rep_pen:1.1,stops:'STOP\nFIN'})};
  const out=prepare(c,'',v,true);
  assert.ok(out.trimmed);assert.ok(out.tokens+out.output<=out.limit);
  assert.equal(v.history.length,18);assert.equal(out.view.history.at(-1).text,v.history.at(-1).text);
  assert.equal(out.body.messages[0].content,'Stay in character.\n\n'+actionRequirement);
  assert.equal(JSON.parse(out.body.messages[1].content.split('\n')[1]).activity.name,'Thumb Wrestling');
  assert.deepEqual(out.body.stop,['STOP','FIN']);assert.equal(out.body.max_tokens,320);
  assert.equal(out.body.repetition_penalty,1.1);assert.equal(out.body.temperature,0);assert.equal(out.body.seed,0);
  assert.ok(!JSON.stringify(out.body).includes(c.key));
  assert.throws(()=>optionsFrom({rawPrompt:'lost the scene'}));
  assert.throws(()=>optionsFrom({temperature:9}));
  assert.throws(()=>prepare({...c,generation:{context:256}},'',v,true),/Context too small/);
  let actual,preview;
  t.mock.method(globalThis,'fetch',async(_url,init)=>{
    actual=JSON.parse(init.body);return Response.json({choices:[{message:{content:'{"action":"wait"}'}}]});
  });
  await choose({...c,inspect:r=>preview=r.body},s,a,true,false,new AbortController().signal);
  assert.deepEqual(actual,preview);
});
test('native and chat adapters receive only supported sampling options',()=>{
  const generation={context:12000,maxTokens:300,top_k:17,min_p:.02,rep_pen:1.25,rep_pen_range:640,typical:.98,frequency_penalty:.2,seed:-1};
  for(const provider of ['kobold','horde','openai','completion']){
    const {body}=prepare({provider,generation},'instruction',{});
    const args=body.params||body;
    assert.ok(!('seed' in args));
    if(provider==='kobold'||provider==='horde'){
      assert.equal(args.max_context_length,12000);assert.equal(args.max_length,300);
      assert.equal(args.rep_pen_range,640);assert.equal(args.rep_pen,1.25);assert.ok(!('frequency_penalty' in args));
    }else{
      assert.equal(args[provider==='openai'?'max_completion_tokens':'max_tokens'],300);assert.equal(args.frequency_penalty,.2);assert.ok(!('typical' in args));
      assert.equal(args.top_k,provider==='openai'?undefined:17);
    }
  }
  const s=newWorld();
  const high=prepare({provider:'openrouter',effort:'high'},'',perception(s,s.people.alice,false,false),true);
  assert.ok(high.tokens+high.output<=high.limit);
});
test('AI catalog proposals validate perk, effect and clothing shapes and never reuse the roleplay template',async t=>{
  const config={url:'https://example.invalid',generation:{systemPrompt:'private persona',rawPrompt:'Private {{scene}}'}};
  let value;
  t.mock.method(globalThis,'fetch',async(_url,init)=>{
    assert.ok(!init.body.includes('private persona'));assert.ok(!init.body.includes('Private'));
    return Response.json({choices:[{message:{content:JSON.stringify(value)}}]});
  });
  const draft=k=>generateDefinition(config,k,'a weather-sensitive character',new AbortController().signal);
  const base={name:'Rain',desc:'Notices rain.',color:'#667788'};
  value={...base,levels:['I','II','III','IV','V'],body:false};assert.deepEqual(await draft('perks'),value);
  value.levels=['I'];await assert.rejects(draft('perks'));
  value={...base,duration:4};assert.deepEqual(await draft('effects'),value);
  value.duration=-1;await assert.rejects(draft('effects'));
  value={...base,slot:'head'};assert.deepEqual(await draft('clothes'),value);
  value.slot='constructor';await assert.rejects(draft('clothes'));
});
import {Archive} from '../game/archive.js';
import {saveAction,namedAction,matchAction} from '../game/actions.js';
import {inReach} from '../game/interactions.js';
class BrowserStore {
  data=new Map();
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]}
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){this.data.set(k,v)}
}
test('legacy saves survive starting a new run, template changes and independent undo histories',()=>{
  const store=new BrowserStore(),archive=new Archive(store);
  const old=newWorld('home');old.turn=33;old.people.alice.goal='Find the missing painting.';
  delete old.catalog.actions;
  const original=JSON.stringify(old);store.setItem('vtavern:willow:1',original);
  assert.equal(archive.list('home')[0].name,'Original save');
  assert.equal(archive.load('home').state.catalog.actions.thumb.duration,'continuous');
  const first=archive.start('home','Spring');
  assert.notEqual(first.slot.id,'home');assert.equal(first.state.turn,1);
  assert.throws(()=>archive.start('home','spring'));
  const h=new Timeline(first.state,store,first.slot.id);
  first.state.turn=7;h.save(first.state,'round');archive.save(first.slot,first.state);
  const design=archive.design('home');
  design.people.p.name='Rowan';paint(design,4,4,'wall');
  archive.saveDesign('home',design);
  const next=archive.start('home','Winter');
  assert.equal(next.state.people.p.name,'Rowan');assert.equal(tile(next.state,4,4).obj,'wall');
  assert.equal(new Timeline(next.state,store,next.slot.id).at,0);
  assert.equal(archive.load(first.slot.id).state.people.p.name,'You');
  assert.equal(new Timeline(archive.load(first.slot.id).state,store,first.slot.id).at,1);
  assert.equal(store.getItem('vtavern:willow:1'),original);
  assert.equal(archive.load('home').state.people.alice.goal,old.people.alice.goal);
  assert.deepEqual(archive.list('home').map(o=>o.turn).sort((a,b)=>a-b),[1,7,33]);
});
test('separate custom worlds can share layouts and story names and have independent openings',()=>{
  const store=new BrowserStore(),archive=new Archive(store);
  const a=archive.create('North','blank','A cold morning.');
  const b=archive.create('South','blank');
  const c=archive.create('Shore','home','The sky is clear.');
  assert.throws(()=>archive.create(' north ','inn'));
  assert.equal(archive.worlds().length,5);
  assert.equal(archive.design(c).log.length,1);
  assert.equal(archive.design(c).people.alice.memory.length,0);
  const design=archive.design(a);paint(design,2,3,'wall');archive.saveDesign(a,design);
  const one=archive.start(a,'A'),two=archive.start(b,'A');
  assert.notEqual(one.slot.id,two.slot.id);
  assert.equal(one.state.log[0].text,'A cold morning.');
  assert.equal(two.state.log.length,0);
  assert.equal(tile(one.state,2,3).obj,'wall');assert.equal(tile(two.state,2,3).obj,'');
  assert.equal(archive.list(a).length,1);
  assert.equal(archive.list('home').length,0);
});
test('one broken slot cannot hide or replace unrelated saves',()=>{
  const store=new BrowserStore(),archive=new Archive(store);
  store.setItem('vtavern:willow:1','broken');
  const run=archive.start('home','After the storm');
  assert.notEqual(run.slot.id,'home');assert.equal(archive.list('home').length,1);
  assert.equal(archive.unreadable.size,1);assert.equal(store.getItem('vtavern:willow:1'),'broken');
});
function meadow(distance){
  const s=newWorld('blank'),p=s.people.p,alice=s.people.alice=newWorld('home').people.alice;
  s.order.push('alice');Object.assign(alice,{x:p.x+distance,y:p.y});
  return {s,p,alice};
}
test('close, medium and far use disjoint inclusive Manhattan bands and respect walls',()=>{
  for(let i=0;i<=11;i++){
    const {s,p,alice}=meadow(i);
    assert.equal(inReach(s,p,alice,'close'),i<=3);
    assert.equal(inReach(s,p,alice,'medium'),i>=4&&i<=6);
    assert.equal(inReach(s,p,alice,'far'),i>=7&&i<=10);
  }
  const {s,p,alice}=meadow(3);
  alice.y++;assert.ok(inReach(s,p,alice,'medium'));
  paint(s,p.x+1,p.y,'wall');assert.equal(inReach(s,p,alice,'medium'),false);
  alice.x=p.x+1;paint(s,p.x,p.y+1,'wall');assert.equal(inReach(s,p,alice,'close'),false);
});
test('instant actions complete once, never create a session and spend no AP within range',async()=>{
  const {s,p,alice}=meadow(3);
  act(s,{text:'Alice ile el sıkış'});
  assert.equal(activityState(s,p).status,'completed');
  assert.equal(activityState(s,alice).name,'Handshake');
  assert.equal(remaining(p),6);assert.ok(!session(s,p));
  await advance(s,{},async()=>({action:'interact',label:'Handshake',target:'p',definition:s.catalog.actions.handshake}));
  assert.equal(s.log.filter(e=>e.text.includes('complete')).length,1);
  assert.equal(s.turn,2);assert.ok(!session(s,alice));
});
test('continuous actions reposition both ways and finish on leaving either edge of a band',()=>{
  for(const [d,after] of [[2,3],[9,7]]){
    const {s,p,alice}=meadow(d);
    const def=s.catalog.actions.toss;
    act(s,{action:'interact',target:'alice',definition:def,label:def.name});
    assert.ok(inReach(s,p,alice,'medium'));assert.ok(remaining(p)<6);
    assert.equal(session(s,p).definition.minDistance,4);assert.equal(session(s,p).definition.maxDistance,6);
    saveAction(s,'toss',{...def,minDistance:7,maxDistance:10});
    assert.equal(session(s,p).definition.minDistance,4);assert.equal(session(s,p).definition.maxDistance,6);
    act(s,{action:'walk',x:alice.x-after,y:alice.y});
    assert.equal(activityState(s,p).status,'ended');
    assert.equal(session(s,alice),undefined);
  }
});
test('a new chess draft stays outside the catalog until edited, saved and reused via a trigger',async()=>{
  const {s,p,alice}=meadow(2);
  act(s,{text:'Alice ile satranç oyna',infer:true});
  assert.equal(s.discoveries,undefined);
  await advance(s,{},async()=>({action:'wait',accept:true,say:'Yes!'}));
  assert.equal(session(s,p).name,'Playing Chess');assert.equal(s.discoveries.length,1);
  const [draft]=s.discoveries;
  assert.ok(!namedAction(s,draft.name));
  endActivity(s,alice);
  saveAction(s,null,{...draft,name:'Blitz',aliases:'satranç, speed chess',minDistance:4,maxDistance:6},draft);
  assert.equal(s.discoveries.length,0);
  assert.equal(matchAction(s,'Alice ile SATRANÇ oyna').name,'Blitz');
  act(s,{text:'Alice ile satranç oyna'});
  assert.equal(session(s,p).name,'Blitz');assert.ok(inReach(s,p,alice,'medium'));
  assert.throws(()=>saveAction(s,null,{...draft,duration:'forever'}));
  assert.throws(()=>saveAction(s,null,{...draft,range:'any'}));
  assert.throws(()=>saveAction(s,null,{...draft,name:'blitz'}));
});
test('model action IDs use catalog rules, reject unknown ids and keep novel actions reviewable',async t=>{
  const {s,alice,p}=meadow(7);
  let response={action:'interact',target:'p',actionId:'wave',label:'Fake',duration:'continuous',range:'medium'};
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(response)}}]}));
  const ask=()=>choose({url:'https://example.invalid'},s,alice,true,false,new AbortController().signal);
  const plan=await ask();assert.equal(plan.label,'Distant Wave');
  assert.equal(plan.definition.minDistance,7);assert.equal(plan.definition.maxDistance,10);assert.equal(plan.definition.duration,'instant');
  perform(s,alice,plan);assert.equal(activityState(s,p).status,'completed');assert.ok(!s.discoveries);
  response.actionId='missing';assert.equal((await ask()).action,'wait');
  delete response.actionId;response.label='Shadow Puppets';response.description='Trade shadow shapes.';
  perform(s,alice,await ask());
  assert.equal(s.discoveries[0].desc,response.description);
  assert.equal(session(s,p).definition.minDistance,4);assert.equal(session(s,p).definition.maxDistance,6);assert.equal(session(s,p).turns,1);
});
test('a route keeps its rules across a catalog edit and reload',()=>{
  const {s,p}=meadow(13);
  const signal=s.catalog.actions.signal;
  act(s,{action:'interact',target:'alice',definition:signal,label:signal.name});
  assert.equal(activityState(s,p).status,'approaching');
  saveAction(s,'signal',{...signal,duration:'continuous',minDistance:0,maxDistance:3});
  const reloaded=upgrade(JSON.parse(JSON.stringify(s)));
  delete reloaded.people.p.spent;
  act(reloaded,{action:'continue'});
  assert.equal(activityState(reloaded,reloaded.people.p).status,'completed');
  assert.ok(inReach(reloaded,reloaded.people.p,reloaded.people.alice,'medium'));
});
test('a matching custom action stays in a small model context with a large catalog',()=>{
  const {s,alice}=meadow(3);
  for(let i=0;i<100;i++){
    saveAction(s,null,{...s.catalog.actions.wave,name:'Custom '+i,aliases:'özel hareket '+i,desc:'scene detail '.repeat(36)});
  }
  act(s,{say:'Alice, özel hareket 99',target:'alice'});
  const scene=perception(s,alice,true,false);
  const reduced=prepare({provider:'openrouter',generation:{systemPrompt:'Respond in JSON.',context:2200,maxTokens:350}},'',scene,true);
  assert.ok(reduced.trimmed);
  assert.equal(reduced.view.actionCatalog[0].name,'Custom 99');
  assert.equal(scene.actionCatalog.length,109);
  assert.ok(reduced.tokens+reduced.output<=reduced.limit);
});
import {modelReply} from '../game/roleplay.js';
import {rules,compactRules,actionRequirement} from '../game/prompt.js';
test('shared catalog travels across new and existing saves without carrying people or timers',()=>{
  const store=new BrowserStore(),archive=new Archive(store);
  const original=archive.start('home','Home again'),guest=archive.start('inn','A quiet drink');
  const s=original.state,registry=archive.shared;
  const prior=store.getItem('vtavern:hearth:1');
  registry.set(s,'perks','handy',{...s.catalog.perks.kind,name:'Handy'},true);
  registry.set(s,'effects','mud',{...s.catalog.effects.wet,name:'Muddy'},true);
  registry.set(s,'actions','knit',{...s.catalog.actions.thumb,name:'Knitting',aliases:'knit with'},true);
  s.people.alice.perks.push({id:'handy',tier:1,mode:'Active'});
  addEffect(s,s.people.alice,'mud',9);
  archive.save(original.slot,s);
  assert.equal(store.getItem('vtavern:hearth:1'),prior);
  const foreign=archive.load(guest.slot.id).state;
  assert.equal(foreign.catalog.perks.handy.global,true);
  assert.equal(foreign.catalog.effects.mud.global,true);
  assert.equal(matchAction(foreign,'I knit with Katie').name,'Knitting');
  assert.ok(!foreign.people.alice.perks.some(p=>p.id==='handy'));
  assert.ok(!foreign.people.alice.effects.some(e=>e.id==='mud'));
  const newId=archive.create('An island','blank');
  assert.ok(archive.design(newId).catalog.actions.knit.global);
  const future=archive.start(newId,'Rain');
  assert.equal(future.state.catalog.effects.mud.name,'Muddy');
  registry.set(foreign,'perks','handy',{...foreign.catalog.perks.handy,desc:'Builds things.'},true);
  assert.equal(archive.load(original.slot.id).state.catalog.perks.handy.desc,'Builds things.');
  registry.set(foreign,'clothes','cap',foreign.catalog.clothes.cap,true);
  assert.ok(archive.design(newId).catalog.clothes.cap.global);
  assert.throws(()=>registry.set(foreign,'actions','new',{name:'knitting'},true));
  assert.equal(archive.load(original.slot.id).state.people.alice.effects.find(e=>e.id==='mud').left,9);
});
test('unsharing restores shadowed locals, keeps assigned copies usable and removes unused imports',()=>{
  const archive=new Archive(new BrowserStore());
  const source=archive.start('home','First'),second=archive.start('inn','Second'),third=archive.start('inn','Third');
  second.state.catalog.perks.kind.desc='A local kindness.';
  archive.save(second.slot,second.state);
  const shared=archive.shared;
  const kind={...source.state.catalog.perks.kind,desc:'A global kindness.'};
  const effect={...source.state.catalog.effects.wet,name:'Grassy'};
  shared.set(source.state,'perks','kind',kind,true);
  shared.set(source.state,'effects','grass',effect,true);
  const imported=archive.load(second.slot.id).state;
  assert.equal(imported.catalog.perks.kind.desc,kind.desc);
  addEffect(imported,imported.people.alice,'grass',8);
  archive.save(second.slot,imported);
  const unused=archive.load(third.slot.id);archive.save(unused.slot,unused.state);
  shared.set(source.state,'perks','kind',kind,false);
  shared.set(source.state,'effects','grass',effect,false);
  assert.equal(source.state.catalog.effects.grass.name,'Grassy');
  const restored=archive.load(second.slot.id).state;
  assert.equal(restored.catalog.perks.kind.desc,'A local kindness.');
  assert.equal(restored.catalog.effects.grass.name,'Grassy');
  assert.ok(!restored.catalog.effects.grass.global);
  assert.equal(restored.people.alice.effects.at(-1).left,8);
  assert.ok(!archive.load(third.slot.id).state.catalog.effects.grass);
  assert.doesNotThrow(()=>perception(restored,restored.people.alice,true,true));
});
test('shared catalog rejects a failed write without changing the active save',()=>{
  const store=new BrowserStore(),archive=new Archive(store),s=newWorld();
  store.setItem=()=>{throw Error('Full')};
  assert.throws(()=>archive.shared.set(s,'actions','new',{...s.catalog.actions.wave,name:'Hello'},true),/Full/);
  assert.ok(!s.catalog.actions.new);
});
test('model sees directional social cues and garment descriptions without covered items or reciprocal knowledge',()=>{
  const {s,p,alice}=meadow(2);
  p.relations.alice=[42,55,78,43,28,12,99];
  alice.relations.p=[93,12,82,25,91,6,80];
  p.gear.coat='jacket';
  s.catalog.clothes.shirt.desc='A hidden blue patch.';
  s.catalog.clothes.briefs.desc='A concealed secret.';
  const v=perception(s,alice,true,false),other=v.nearby[0];
  assert.equal(other.attitude.Trust,12);assert.equal(other.attitude.Friendship,93);
  assert.match(other.disposition,/check claims/);assert.match(other.disposition,/warm/);
  assert.match(other.disposition,/exit/);
  assert.equal(other.clothing.coat.detail,'Waxed canvas.');
  assert.deepEqual(Object.keys(other.clothing).sort(),['belt','coat','feet','legs']);
  assert.equal(v.self.outfit.underwear.detail,'A concealed secret.');
  delete p.gear.coat;
  assert.equal(perception(s,alice,true,false).nearby[0].clothing.body.detail,'A hidden blue patch.');
  s.options.hearing='all';paint(s,p.x+1,p.y,'wall');
  act(s,{say:'Anyone there?',target:'alice'});
  const hidden=perception(s,alice,true,false);
  assert.equal(hidden.nearby.length,0);
  assert.equal(hidden.heard[0].attitude.Fear,91);
  assert.equal(hidden.heard[0].clothing,undefined);assert.equal(hidden.heard[0].x,undefined);
});
test('a full reply preserves gesture and dialogue order, movement and one familiarity increase',async t=>{
  const {s,p,alice}=meadow(4);
  turnTo(p,'E');turnTo(alice,'W');
  const before=relation(p,'alice')[6];
  const speech='I had a plan for this evening, but I could be persuaded to change it. '.repeat(5).trim();
  const reply='She taps the silver chain. “'+speech+'” She turns the pendant over. "What did you have in mind?"';
  let payload;
  t.mock.method(globalThis,'fetch',async(_,init)=>{
    payload=JSON.parse(JSON.parse(init.body).messages[1].content);
    return Response.json({choices:[{message:{content:JSON.stringify({reply,action:'approach',target:'p'})}}]});
  });
  const model=(state,a,asked,check)=>choose({url:'https://example.invalid'},state,a,asked,check,new AbortController().signal);
  await advance(s,{say:'Any plans?',target:'alice'},model);
  assert.match(payload.replyStyle,/Detailed/);
  const log=s.log.filter(e=>e.from==='alice');
  assert.deepEqual(log.map(e=>e.kind),['act','say','act','say','act']);
  assert.equal(log[1].text,speech);assert.equal(log.at(-1).text,'steps closer to you.');
  assert.deepEqual(p.memory.filter(e=>e.from==='alice').map(e=>e.text),log.map(e=>e.text));
  assert.equal(relation(p,'alice')[6],before+1);
  assert.equal(distance(alice,p),1);
  assert.equal(modelReply({act:'Turns.',say:'"Yes."',after:'Waits.'}).parts.length,3);
  assert.equal(modelReply({beat:'Turns.',say:'Yes.',after:'Waits.'}).say,'Yes.');
  assert.equal(modelReply({reply:'She keeps listening.'}).say,'');
  assert.equal(modelReply({reply:'Hello.'}).act,'Hello.');
});
test('only spoken fragments reach people hearing an exchange through a wall',async t=>{
  const {s,p,alice}=meadow(2);
  alice.memory=[];paint(s,p.x+1,p.y,'wall');s.options.hearing='all';
  const value={action:'wait',target:'p',reply:'She lifts a finger. “Give me a minute.” She opens her hand.'};
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(value)}}]}));
  await advance(s,{say:'Alice?',target:'alice'},(state,a,asked,check)=>choose({url:'https://example.invalid'},state,a,asked,check,new AbortController().signal));
  assert.deepEqual(alice.memory.filter(e=>e.from==='alice').map(e=>e.kind),['act','say','act']);
  assert.deepEqual(p.memory.filter(e=>e.from==='alice').map(e=>e.text),['Give me a minute.']);
  const delivered=s.log.filter(e=>e.from==='alice');
  assert.deepEqual(delivered.map(e=>e.kind),['say','act']);
  assert.match(delivered[1].text,/from out of sight/);
  assert.doesNotMatch(delivered[1].text,/finger|hand/);
});
test('both prompts and length presets preserve active conversation context',()=>{
  const {s,alice}=meadow(3);
  for(const system of [rules,compactRules]){
    assert.match(system,/replyStyle/);assert.match(system,/outfit/);
    const data=perception(s,alice,true,false);
    for(const [replyStyle,label] of [['brief','Brief'],['detailed','Detailed'],['immersive','Immersive']]){
      const c={provider:'openrouter',effort:'medium',generation:{systemPrompt:system,replyStyle}};
      const result=prepare(c,'',data,true);
      assert.ok(result.view.replyStyle.startsWith(label));assert.ok(result.view.nearby[0].clothing.body);
      assert.equal(result.view.nearby[0].attitude.Trust,25);
      assert.ok(result.tokens+result.output<=result.limit);
    }
  }
});

test('history cannot restore a dangling effect after another story withdraws it',()=>{
  const store=new BrowserStore(),archive=new Archive(store),a=archive.start('home','A');
  const def={...a.state.catalog.effects.wet,name:'Rain'};
  archive.shared.set(a.state,'effects','rain',def,true);
  const b=archive.start('inn','B'),timeline=new Timeline(b.state,store,b.slot.id);
  addEffect(b.state,b.state.people.alice,'rain',1);timeline.save(b.state);
  b.state.people.alice.effects=[];timeline.save(b.state);
  archive.save(b.slot,b.state);archive.shared.set(a.state,'effects','rain',def,false);
  const loaded=archive.load(b.slot.id).state;
  assert.equal(loaded.catalog.effects.rain,undefined);
  assert.equal(new Timeline(loaded,store,b.slot.id).at,0);
});
import {clock,setTime,turnTo,identity,mainId} from '../game/scene.js';
import {teleport} from '../game/engine.js';
import {changeLine} from '../game/journal.js';
import {outfit} from '../game/appearance.js';
import {errorMessage} from '../game/providers.js';

test('exposed base layers are visible, independently for upper and lower clothing',()=>{
  const {s,p,alice}=meadow(2);
  p.gear={underwear:'briefs',vest:'vest'};
  const visible=()=>perception(s,alice,false,false).nearby[0].clothing;
  assert.equal(visible().underwear.name,'Cotton briefs');
  assert.equal(visible().vest.name,'Camisole');
  p.gear.coat='cloak';p.gear.lining='shorts';
  assert.deepEqual(Object.keys(visible()).sort(),['coat','lining']);
  p.gear.legs='pants';assert.equal(visible().lining,undefined);
  assert.ok(outfit(s,p,true).underwear);
  p.gear={};assert.deepEqual(visible(),{});
});
test('withdrawing shared clothing preserves equipped copies only without moving a global slot',()=>{
  const store=new BrowserStore(),archive=new Archive(store);
  const a=archive.start('inn','First'),b=archive.start('home','Second');
  const hat={name:'Iris bonnet',slot:'head',color:'#007711',desc:'A green ribbon.'};
  archive.shared.set(a.state,'clothes','garden',hat,true);
  const fresh=archive.load(b.slot.id).state;
  assert.ok(fresh.catalog.clothes.garden.global);
  assert.equal(fresh.people.alice.gear.head,undefined);
  fresh.people.alice.gear.head='garden';archive.save(b.slot,fresh);
  assert.throws(()=>archive.shared.set(a.state,'clothes','garden',{...hat,slot:'body'},true));
  archive.shared.set(a.state,'clothes','garden',hat,false);
  const restored=archive.load(b.slot.id).state;
  assert.deepEqual(outfit(restored,restored.people.alice).head,{name:hat.name,detail:hat.desc});
  assert.ok(!restored.catalog.clothes.garden.global);
  assert.ok(!archive.design('home').catalog.clothes.garden);
});
test('turning the face away hides visual expressions even from an addressed listener in Everything',()=>{
  const {s,p,alice}=meadow(1);
  s.options.hearing='all';
  turnTo(p,'W');turnTo(alice,'W');
  act(s,{target:'alice',text:'I flash an evil smile. "Hello!" I lift my hand.'});
  let v=perception(s,alice,true,false);
  assert.equal(v.nearby[0].faceVisible,false);assert.equal(v.nearby[0].sideSeen,'back');
  assert.equal(v.request.speech,'Hello!');assert.match(v.request.actions,/hand/);
  assert.doesNotMatch(JSON.stringify(v),/evil smile/);
  act(s,{target:'alice',text:'Kötücül bir gülümseme.'});
  assert.doesNotMatch(JSON.stringify(perception(s,alice,true,false)),/Kötücül/);
  turnTo(p,'E');act(s,{target:'alice',text:'I wink.'});
  assert.match(s.pending.alice.actions,/wink/);
  s.options.vision='classic';turnTo(alice,'E');act(s,{target:'alice',text:'I jump high. "Listen!"'});
  v=perception(s,alice,true,false);
  assert.equal(v.nearby.length,0);assert.equal(v.heard[0].id,'p');
  assert.doesNotMatch(JSON.stringify(v),/jump high/);
  assert.equal(remaining(p),6);
});
test('an AI may turn toward a voice, then observe a face on the next snapshot',async t=>{
  const {s,p,alice}=meadow(2);turnTo(p,'E');turnTo(alice,'E');
  let reply={action:'face',target:'p'};
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(reply)}}]}));
  const model=(s,a,asked,check)=>choose({url:'https://example.invalid'},s,a,asked,check);
  await advance(s,{say:'Alice?',target:'alice'},model);
  assert.equal(alice.facing,'W');assert.equal(perception(s,alice,false,false).nearby[0].faceVisible,true);
  reply={action:'face',facing:'XX'};assert.equal((await model(s,alice)).action,'wait');
  act(s,{action:'walk',x:31,y:31});assert.equal(p.facing,'NW');assert.equal(remaining(p),5);
});
test('world context, actor card and second person are independent from control',()=>{
  const s=newWorld('home'),{katie,p,alice}=s.people;
  Object.assign(katie,{age:29,height:171,raw:'Makes pottery.',mannerisms:'Taps her cup.',personality:'Patient',example:'A little slower.'});
  s.worldContext='All clocks are ten minutes slow.';s.mainCharacter='katie';
  assert.equal(identity(s,p),'Traveler');
  let v=perception(s,katie,false,false);
  assert.equal(v.self.characterDescription.name,'Katie');
  assert.equal(v.self.characterDescription.heightCm,171);assert.equal(v.self.characterDescription.personality,'Patient');
  assert.equal(v.worldContext,s.worldContext);assert.equal(v.self.worldContext,undefined);
  assert.deepEqual(v.perspective,{mainCharacter:'katie',name:'Katie',pronoun:'you',controlled:'p'});
  control(s,'alice');assert.equal(mainId(s),'katie');turnTo(alice,'W');
  v=perception(s,alice,false,false);assert.equal(v.nearby.find(o=>o.id==='katie').characterDescription.exampleDialogue,katie.example);
  katie.publicCard=false;assert.doesNotMatch(JSON.stringify(perception(s,alice,false,false)),/Makes pottery/);
  katie.include=false;assert.equal(perception(s,katie,false,false).self.characterDescription,undefined);
  removeActor(s,'katie');assert.equal(mainId(s),'alice');
});
test('the story clock survives midnight, pauses and migrates from the old turn counter',async()=>{
  const s=newWorld();setTime(s,8,'23:58',7);
  act(s,{say:'Late night'});assert.equal(clock(s).time,'23:58');
  await advance(s);assert.deepEqual(clock(s),{day:9,time:'00:05',period:'Night',minutesPerTurn:7});
  setTime(s,12,'07:16',0);await advance(s);assert.equal(clock(s).time,'07:16');
  assert.throws(()=>setTime(s,1,'25:00',0));assert.throws(()=>setTime(s,0,'00:00',1));
  delete s.time;delete s.sequence;delete s.people.p.facing;
  for(const line of s.log)delete line.id;
  const old=upgrade(JSON.parse(JSON.stringify(s)));
  assert.equal(clock(old).time,'19:40');assert.ok(old.people.p.facing);
  assert.equal(new Set(old.log.map(e=>e.id)).size,old.log.length);
});
test('editing and removing repeated lines updates delivered turns, pinned facts stay personal',()=>{
  const s=newWorld('home'),a=s.people.alice;
  a.pins='Private pin';
  const line={target:'alice',say:'Go to the kitchen'};
  act(s,line);const first=s.log.at(-1).id;
  act(s,line);const second=s.log.at(-1).id;
  changeLine(s,second,'Stop here');
  assert.equal(s.pending.alice.directive,'cancel');
  assert.equal(a.memory.find(e=>e.id===first).text,line.say);
  assert.equal(a.memory.find(e=>e.id===second).text,'Stop here');
  changeLine(s,second,null);assert.equal(s.pending.alice.room,'Kitchen');
  changeLine(s,first,'I saved a blue seed');
  assert.equal(s.pending.alice.room,undefined);
  assert.ok(a.facts.some(f=>f.text.includes('blue seed')));
  changeLine(s,first,null);assert.equal(s.pending.alice,undefined);
  assert.doesNotMatch(JSON.stringify(perception(s,a,false,false)),/blue seed|Stop here/);
  assert.equal(a.pins,'Private pin');assert.equal(s.turn,1);
});
test('teleport checks walkability, allows a different node and clears obsolete movement at zero AP cost',()=>{
  const s=newWorld(),{p,alice,mira}=s.people;
  p.spent=5;alice.plan={action:'exit'};alice.task={goal:'Go outside',previousGoal:'Make tea'};
  assert.equal(teleport(s,'alice',p.x,p.y),false);
  assert.equal(teleport(s,'alice',22,25),false);assert.equal(teleport(s,'p',-1,4),false);
  assert.ok(teleport(s,'alice',31,34));assert.equal(alice.plan,null);assert.equal(alice.goal,'Make tea');
  assert.ok(teleport(s,'mira',30,34));assert.equal(mira.node,p.node);
  assert.ok(teleport(s,'p',33,34));assert.equal(remaining(p),1);
  assert.equal(s.turn,1);
});
test('bed interaction occupies exactly the bed, clears tired and rejects a second occupant',()=>{
  const {s,p,alice}=meadow(3);
  paint(s,33,32,'bed');addEffect(s,p,'tired',3);
  const sleep={action:'use',x:33,y:32,object:'bed',verb:'rest'};
  assert.ok(act(s,sleep));assert.equal(p.lying,true);assert.equal(tile(s,p.x,p.y).obj,'bed');
  assert.ok(!p.effects.some(e=>e.id==='tired'));
  assert.ok(perception(s,alice,false,false).nearby[0].lying);
  assert.equal(perform(s,alice,sleep),false);
  act(s,{action:'stand'});assert.equal(p.lying,false);
  act(s,{text:'I lie down on the bed.'});assert.equal(p.lying,true);
  act(s,{action:'walk',x:32,y:32});assert.equal(p.lying,false);assert.equal(p.facing,'W');
});
test('hearing controls invalidate cached maps and affect delivery including closed doors',()=>{
  const {s,p,alice}=meadow(2);s.options.hearing='flow';
  for(let y=0;y<64;y++)paint(s,33,y,'wall');
  const pick=()=>hearingMap(s,[alice])[key(p.x,p.y)];
  const old=pick();s.options.wallLoss=48;assert.equal(chance(s,alice,p),0);assert.notEqual(pick(),old);
  s.options.wallLoss=0;assert.equal(chance(s,alice,p),1);
  paint(s,33,32,'door');s.options.wallLoss=48;s.options.doorLoss=48;
  assert.equal(chance(s,alice,p),0);s.options.doorLoss=0;assert.equal(chance(s,alice,p),1);
  s.options.hearingScale=0;assert.equal(chance(s,alice,p),0);
  s.options.hearingScale=2;assert.equal(chance(s,alice,p),1);
  s.options.hearing='classic';s.options.hearingScale=0;assert.equal(chance(s,alice,p),0);
  s.options.hearing='all';assert.equal(chance(s,alice,p),1);
});
test('AI failure is explicit and HTTP errors omit the provider response body',async t=>{
  const s=newWorld(),before=structuredClone(s);
  await assert.rejects(advanceRound(s),/AI connection required/);assert.deepEqual(s,before);
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:'do not show this secret'},{status:401}));
  await assert.rejects(choose({url:'https://example.invalid'},s,s.people.alice,true,false),e=>{
    assert.match(errorMessage(e),/HTTP 401/);assert.doesNotMatch(errorMessage(e),/secret/);return true;
  });
});
test('context pressure protects speaker identity, the clock, canon, the latest line and nearby usable objects',()=>{
  const {s,p,alice}=meadow(2);
  s.worldContext='Nobody can leave until the ferryman returns.';
  s.mainCharacter='p';
  paint(s,33,33,'bed');
  p.raw='The ferry keeper. '+('Known since childhood. '.repeat(300));
  alice.raw='Keeper of the island. '+('A long life story. '.repeat(340));
  act(s,{say:'Where is the ferryman?',target:'alice'});
  const scene=perception(s,alice,true,false);
  const r=prepare({provider:'openrouter',effort:'medium',generation:{context:9600}},'',scene,true);
  assert.ok(r.trimmed);
  assert.equal(r.view.perspective.mainCharacter,'p');
  assert.equal(r.view.worldContext,s.worldContext);assert.deepEqual(r.view.clock,clock(s));
  assert.match(r.view.self.characterDescription.description,/Keeper of the island/);
  assert.equal(r.view.request.speech,'Where is the ferryman?');
  assert.ok(r.view.objects.some(o=>o.kind==='bed'&&o.verbs.includes('rest')));
  assert.ok(r.tokens+r.output<=r.limit);
});
test('editing a witnessed back view into an expression cannot leak it through the pending queue',()=>{
  const {s,p,alice}=meadow(1);turnTo(p,'W');turnTo(alice,'W');
  act(s,{text:'I lift a sleeve.',target:'alice'});
  const id=s.log.at(-1).id;assert.ok(s.pending.alice);
  changeLine(s,id,'I smile quietly.');
  assert.doesNotMatch(JSON.stringify(perception(s,alice,true,false)),/smile quietly/);
  assert.ok(p.memory.some(m=>m.text==='I smile quietly.'));
});
test('pre-update conversations acquire stable IDs and old descriptions stay private until shared',()=>{
  const s=newWorld('home');
  act(s,{target:'alice',say:'Meet in the kitchen'});
  delete s.sequence;delete s.worldContext;delete s.time;
  for(const entry of s.log)delete entry.id;
  for(const actor of Object.values(s.people)){
    delete actor.publicCard;delete actor.facing;
    for(const entry of actor.memory)delete entry.id;
    for(const f of actor.facts)delete f.event;
  }
  delete s.pending.alice.events;
  const old=upgrade(JSON.parse(JSON.stringify(s)));
  assert.equal(old.people.alice.publicCard,false);
  assert.equal(old.log.at(-1).id,old.pending.alice.events.at(-1).id);
  changeLine(old,old.log.at(-1).id,null);assert.equal(old.pending.alice,undefined);
  assert.doesNotMatch(JSON.stringify(old.people.alice),/Meet in the kitchen/);
});

test('custom distances include both edges, exceed ten tiles and still respect obstructions',()=>{
  const {s,p,alice}=meadow(12);
  saveAction(s,'toss',{...s.catalog.actions.toss,minDistance:12,maxDistance:18});
  const def=s.catalog.actions.toss;
  for(const d of [11,12,15,18,19]){
    alice.x=p.x+d;
    assert.equal(inReach(s,p,alice,def),d>=12&&d<=18);
  }
  alice.x=p.x+18;
  paint(s,p.x+13,p.y,'wall');
  assert.equal(inReach(s,p,alice,def),false);
  paint(s,p.x+13,p.y,'erase');
  assert.equal(perform(s,p,{action:'interact',target:'alice',label:def.name,definition:def}),true);
  assert.equal(remaining(p),6);
  assert.equal(session(s,p).definition.maxDistance,18);
  act(s,{action:'walk',x:p.x-1,y:p.y});
  assert.equal(session(s,p),undefined);
});
test('exact distances move toward or away from the partner and reject invalid bounds',()=>{
  for(const initial of [2,8,13]){
    const {s,p,alice}=meadow(initial);
    saveAction(s,'signal',{...s.catalog.actions.signal,minDistance:8,maxDistance:8});
    const def=s.catalog.actions.signal;
    assert.ok(perform(s,p,{action:'interact',target:'alice',label:def.name,definition:def}));
    assert.equal(distance(p,alice),8);
    assert.equal(activityState(s,p).status,'completed');
    if(initial===8)assert.equal(remaining(p),6);
    for(const [minDistance,maxDistance] of [[-1,2],[5,4],[1,1.5],[1,null],[0,0],[NaN,2]]){
      assert.throws(()=>saveAction(s,'signal',{...def,minDistance,maxDistance}));
    }
    assert.equal(s.catalog.actions.signal,def);
  }
});
test('legacy saves, pending routes, active pairs, drafts and global actions keep their old limits',()=>{
  const {s,p}=meadow(5);
  const old={name:'Throw',duration:'continuous',desc:'Throw a ball.',range:'medium'};
  s.catalog.actions.toss={...old};
  p.plan={action:'interact',target:'alice',label:old.name,definition:{...old}};
  s.activities=[{ids:['p','alice'],definition:{...old}}];s.discoveries=[{...old}];
  upgrade(s);
  const store=new BrowserStore(),archive=new Archive(store);
  store.setItem('vtavern:global:1',JSON.stringify({actions:{foreign:{...old,name:'Global throw'}}}));
  archive.shared.apply(s);
  for(const def of [s.catalog.actions.toss,p.plan.definition,s.activities[0].definition,s.discoveries[0],s.catalog.actions.foreign]){
    assert.deepEqual([def.minDistance,def.maxDistance],[4,6]);assert.ok(!('range' in def));
  }
});
test('both scene formats and new AI actions use numerical bounds',async t=>{
  const {settings}=await import('../game/director.js');
  const {s,alice}=meadow(3);
  s.options.vision='all';
  saveAction(s,'wave',{...s.catalog.actions.wave,minDistance:2,maxDistance:15});
  for(const c of [undefined,settings({version:2})]){
    const scene=perception(s,alice,true,false,c);
    const entry=scene.actionCatalog.find(o=>o.id==='wave');
    assert.deepEqual([entry.minDistance,entry.maxDistance],[2,15]);
    const request=prepare({provider:'openrouter',director:c},'',scene,true);
    assert.match(request.body.messages[0].content,/minDistance/);assert.match(request.body.messages[0].content,/maxDistance/);
  }
  const answer={action:'interact',target:'p',name:'Ball pass',label:'Ball pass',desc:'Pass the ball.',duration:'continuous',minDistance:3,maxDistance:14};
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(answer)}}]}));
  const config={url:'https://example.invalid'};
  const plan=await choose(config,s,alice,true,false,new AbortController().signal);
  assert.equal(plan.definition.maxDistance,14);
  const draft=await generateDefinition(config,'actions','pass a ball');
  assert.deepEqual([draft.minDistance,draft.maxDistance],[3,14]);
});

test('infinite effects freeze their timers across turns, AI views, refresh and reload, then can expire',async()=>{
  const {settings}=await import('../game/director.js');
  const {s,p,alice}=meadow(2);
  s.catalog.effects.drunk.infinite=true;
  addEffect(s,p,'drunk',2);
  addEffect(s,alice,'drunk',2,false);
  addEffect(s,p,'happy',2);
  for(let i=0;i<4;i++)await advance(s);
  assert.deepEqual(p.effects,[{id:'drunk',left:2,infinite:true}]);
  assert.deepEqual(alice.effects,[]);
  assert.equal(range(p,s),5);
  addEffect(s,p,'drunk',99,false);
  assert.equal(p.effects[0].left,2);
  for(const c of [undefined,settings({version:2})]){
    const view=perception(s,p,false,true,c);
    assert.equal(view.self.conditions[0].remaining,'infinite');
    assert.match(view.allowedEffects.find(([id])=>id==='drunk')[1],/Infinite/);
  }
  const restored=upgrade(JSON.parse(JSON.stringify(s))),a=restored.people.p;
  restored.catalog.effects.drunk.infinite=false;
  await advance(restored);assert.equal(a.effects[0].left,2);
  a.effects[0].infinite=false;
  await advance(restored);assert.equal(a.effects[0].left,1);
  await advance(restored);assert.equal(a.effects.length,0);assert.equal(range(a,restored),6);
});
test('resting and washing still clear ordinary effects and preserve manually pinned ones',()=>{
  for(const infinite of [true,false]){
    const s=newWorld('blank'),a=s.people.p;
    paint(s,33,32,'bed');paint(s,34,32,'sink');
    addEffect(s,a,'tired',2,infinite);addEffect(s,a,'wet',2,infinite);
    assert.ok(perform(s,a,{action:'use',object:'bed',verb:'rest',x:33,y:32}));
    assert.ok(perform(s,a,{action:'use',object:'sink',verb:'wash',x:34,y:32}));
    assert.equal(a.effects.length,infinite?2:0);
  }
});
test('infinite AI status drafts have a valid fallback duration and auto-fill honors the catalog switch',async t=>{
  const {s,alice}=meadow(2),config={url:'https://example.invalid'};
  let response={name:'Blessed',desc:'Has a lasting blessing.',infinite:true};
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(response)}}]}));
  const def=await generateDefinition(config,'effects','a blessing without a timer');
  assert.equal(def.infinite,true);assert.equal(def.duration,4);
  s.catalog.effects.blessed=def;response={ids:['blessed']};
  assert.equal(await fill(config,s,alice,'effects'),1);
  assert.deepEqual(alice.effects,[{id:'blessed',left:4,infinite:true}]);
});
