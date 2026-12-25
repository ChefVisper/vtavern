import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld, tile, dirs, distance, paint, local, perceives, record, relation} from '../game/world.js';
import {advance, addEffect, cycle, range, pathTo, travel, perform} from '../game/engine.js';
import {choose, endpoint, fill, perception} from '../game/ai.js';

test('only orthogonal steps, around a wall, with no overlap',()=>{
  const s=newWorld(),p=s.people.p;
  paint(s,32,33,'wall');
  const path=pathTo(s,p,{x:32,y:32});
  assert.equal(path.length,4);
  let prev=p;
  for(const q of path){assert.equal(distance(q,prev),1);assert.notEqual(tile(s,q.x,q.y).obj,'wall');prev=q}
  assert.equal(pathTo(s,p,s.people.alice),null);
  assert.equal(paint(s,p.x,p.y,'barrel'),false);
});
test('remote hug moves first and changes both directed bonds exactly once',async()=>{
  const s=newWorld(),{p,alice}=s.people;
  addEffect(s,alice,'leg',2);
  await advance(s,{say:'Alice, gel de sana sarılayım'});
  assert.equal(distance(p,alice),6);assert.equal(alice.plan.action,'hug');
  assert.equal(relation(p,alice.id)[0],20);
  await advance(s,{});await advance(s,{});
  assert.equal(distance(p,alice),1);assert.equal(relation(p,alice.id)[0],23);
  assert.equal(relation(alice,p.id)[0],23);
  assert.equal(s.log.filter(e=>e.from==='alice'&&e.text==='Gel bakalım.').length,1);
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
  assert.equal(a.memory.filter(e=>e.text==='Kapıya doğru gidiyorum.').length,1);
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
test('offline auto-fill never overwrites authored values, disabled data or locks',async()=>{
  const s=newWorld(),a=s.people.alice;
  a.raw='28 yaşında, 170 cm, 62 kg ve yorgun.';
  await fill({},s,a,'profile');assert.equal(a.age,26);assert.equal(a.height,170);
  a.include=false;assert.equal(await fill({},s,a,'effects'),0);
  a.include=true;a.locked.effects=true;assert.equal(await fill({},s,a,'effects'),0);
  a.locked.effects=false;assert.equal(await fill({},s,a,'effects'),1);
});
test('reject invalid endpoints, off-node actors and arbitrary model movement',async t=>{
  assert.throws(()=>endpoint('http://outside.invalid'));
  assert.equal(endpoint('http://127.0.0.1:5001/v1/'),'http://127.0.0.1:5001/v1/chat/completions');
  const s=newWorld();let value;
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(value)}}]}));
  const run=()=>choose({url:'https://example.invalid',model:'x'},s,s.people.alice,true,false,new AbortController().signal);
  value={action:'walk',x:0,y:0};await assert.rejects(run());
  value={action:'hug',target:'mira'};await assert.rejects(run());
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
