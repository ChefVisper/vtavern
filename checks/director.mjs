import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settings,preset,personality} from '../game/director.js';
import {perception,choose} from '../game/ai.js';
import {newWorld,paint,local,record} from '../game/world.js';
import {act,advance,perform} from '../game/engine.js';
import {changeLine} from '../game/journal.js';
import {prepare} from '../game/generation.js';
import {allocation} from '../game/schedule.js';
import {routine,updateNeeds,transfer,progressJob,localAction} from '../game/life.js';
import {upgrade} from '../game/saves.js';
import {Timeline} from '../game/history.js';

const options=opts=>settings({version:2,...opts});
const off=(...ids)=>options({blocks:ids.map(id=>({id,on:false}))});
const scene=(s,c,a=s.people.alice)=>perception(s,a,!!s.pending[a.id],true,c);
const payload=(s,c,a)=>prepare({provider:'openrouter',director:c},'',scene(s,c,a),true);
const wait=()=>({action:'wait'});
function setup(){
  const s=newWorld('home'),{p,alice,katie}=s.people;
  Object.assign(p,{x:23,y:40,facing:'E'});Object.assign(alice,{x:24,y:40,facing:'W'});
  s.options.hearing='all';s.options.vision='all';
  return {s,p,alice,katie};
}
function mock(t,value){
  const calls=[];
  t.mock.method(globalThis,'fetch',async(_,init)=>{
    calls.push(JSON.parse(init.body));
    return Response.json({usage:{prompt_tokens:200,completion_tokens:20},choices:[{message:{content:JSON.stringify(value),reasoning:'hidden reasoning'}}]});
  });
  return calls;
}
const model=(director,more={})=>(s,a,asked,check)=>choose({provider:'openrouter',url:'https://example.invalid',director,...more},s,a,asked,check);
test('V1 is the default and ignores private V2 data and V2 preferences',async()=>{
  const {s,alice}=setup(),c=settings();
  const before=payload(s,null);
  alice.life={intent:{private:'secret123'},needs:{thirst:90},thoughts:[{text:'private'}]};
  assert.equal(c.version,1);
  assert.deepEqual(payload(s,c),before);
  const saved=structuredClone(alice.life);
  await advance(s,{},wait,c);
  assert.deepEqual(alice.life,saved);
  assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))).people.alice.life,saved);
});
test('budgeted templates use filtered values only, once, and only in scene data',()=>{
  const {s,alice}=setup();
  alice.life={memories:[{kind:'secret',text:'Foxglove',turn:1}],intent:{private:'Do not tell'}};
  const c=options({blocks:[{id:'custom1',text:'{{char}} {{memories}} {{intentions}}'},{id:'intentions',on:false}],flags:{secret:false},input:3500});
  const out=payload(s,c);
  assert.ok(out.tokens<=3500);assert.doesNotMatch(JSON.stringify(out.body),/Foxglove|Do not tell/);
  assert.deepEqual(JSON.parse(out.body.messages[1].content).guidance,['Alice [] ']);
  assert.match(out.body.messages[0].content,/Return only one English/);
  assert.equal((out.body.messages[0].content.match(/Return only one English/g)||[]).length,1);
  assert.match(JSON.stringify(payload(s,options()).body),/Foxglove/);
  assert.doesNotMatch(JSON.stringify(payload(s,options(),s.people.katie).body),/Foxglove/);
});
test('switches remove both incoming evidence and proposed changes',async t=>{
  const {s,alice}=setup();
  act(s,{say:'unheard-token',target:'alice'});
  const c=off('vision','hearing','thoughts','intentions','memory','relations','history','inventory','weather','dna','needs');
  mock(t,{action:'give',thought:'secret',memory:{kind:'secret',text:'unknown'},goal:'blocked',relationship:{target:'p',delta:{Trust:4}}});
  const v=scene(s,c);
  assert.deepEqual(v.nearby,[]);assert.deepEqual(v.history,[]);assert.equal(v.weather,undefined);
  assert.doesNotMatch(JSON.stringify(payload(s,c).body),/unheard-token/);
  const d=await model(c)(s,alice,true,false);
  assert.equal(d.action,'wait');assert.equal(d.goal,'');assert.ok(!d.memory&&!d.relationship&&!d.thought);
});
test('private thought and secret persist only on actor, rumor goes to actual listeners and retracts on edit',async t=>{
  const {s,p,alice,katie}=setup(),c=options();
  const history=new Timeline(s);
  mock(t,{action:'wait',beat:'She leans over.',say:'A visitor is coming.',shareRumor:true,thought:'Quiet now.',memory:{kind:'secret',text:'My diary'}});
  let received;
  await advance(s,{say:'Alice?',target:'alice'},model(c,{received:r=>received=r}),c);
  history.save(s,'round');
  assert.equal(received.inputTokens,200);assert.doesNotMatch(JSON.stringify(received),/hidden reasoning/);
  assert.equal(alice.life.thoughts[0].text,'Quiet now.');
  assert.doesNotMatch(JSON.stringify([p,katie,s.log]),/Quiet now|My diary/);
  assert.equal(katie.life.memories[0].kind,'rumor');
  assert.equal(katie.life.memories[0].source,'Alice');
  changeLine(s,s.log.find(e=>e.text==='A visitor is coming.').id,null);
  assert.equal(katie.life.memories.length,0);assert.equal(alice.life.thoughts.length,0);
  assert.equal(history.jump(s,0).people.alice.life,undefined);
});
test('sound-only private claim never propagates through a silent wall',async t=>{
  const {s,p,alice,katie}=setup();
  s.options.hearing='classic';s.options.hearingScale=0;
  mock(t,{action:'wait',say:'Hidden words',shareRumor:true});
  const c=options({mode:'full'});
  await advance(s,{},model(c),c);
  assert.ok(!p.life.memories&&!katie.life.memories);
});
test('economy waits locally, hybrid rotates, full honors response and parallel caps',async()=>{
  const s=newWorld(),actors=local(s).slice(1),seen=[];
  let live=0,peak=0;
  const run=async(s,a)=>{
    seen.push(a.id);peak=Math.max(peak,++live);
    await new Promise(r=>setTimeout(r,5));live--;return wait();
  };
  const localWait=preset('fast');localWait.flags.aiOnWait=false;
  await advance(s,{},run,localWait);assert.equal(seen.length,0);
  const full=options({mode:'full',parallel:2,calls:4,background:3});
  await advance(s,{},run,full);assert.equal(peak,2);assert.equal(seen.length,3);
  const hybrid=options({interval:5});
  for(let i=0;i<5;i++)await advance(s,{},run,hybrid);
  assert.equal(new Set(seen).size,actors.length);
});
test('direct request takes priority, deferred conversations stay pending without provider calls',async t=>{
  const {s}=setup(),calls=mock(t,wait());
  const c=options({mode:'full',calls:2,background:0,round:1});
  await advance(s,{target:'katie',say:'Katie, come back.'},model(c,{reserve:allocation(c)}),c);
  assert.equal(calls.length,0);assert.ok(s.pending.katie);
  c.round=10000;
  await advance(s,{},model(c,{reserve:allocation(c)}),c);
  assert.equal(calls.length,1);assert.equal(JSON.parse(calls[0].messages[1].content).self.id,'katie');
  assert.ok(!s.pending.katie);
});
test('scheduled travel and needs run locally and respect time, disabled needs and per-hour rates',()=>{
  const {s,alice}=setup(),c=preset('simulation');
  s.time={minutes:23*60,step:60};
  alice.life={schedule:[{start:22,end:6,room:'Kitchen',task:'Dishes'}],needs:{hunger:42,thirst:50}};
  c.flags.thirst=false;c.rates.hunger=12;
  assert.equal(routine(s,alice,c).task,'Dishes');assert.equal(localAction(s,alice,c).room,'Kitchen');
  updateNeeds(s,[alice],c);
  assert.equal(alice.life.needs.thirst,50);assert.equal(alice.life.needs.hunger,54);
  s.time.step=0;updateNeeds(s,[alice],c);assert.equal(alice.life.needs.hunger,54);
  s.time={minutes:7*60,step:30};assert.equal(routine(s,alice,c),undefined);
  updateNeeds(s,[alice],off('needs'));assert.equal(alice.life.needs.hunger,54);
});
test('inventory transfers once, respects distance and consumes only owned food',()=>{
  const {s,p,alice}=setup(),c=options();
  alice.life={items:[{id:'1',name:'Apple',type:'food'}]};
  const give={action:'give',item:'1',target:'p'};
  assert.equal(transfer(s,alice,give,off('inventory')),false);
  p.x-=1;assert.equal(transfer(s,alice,give,c),false);p.x+=1;
  assert.equal(transfer(s,alice,give,c),true);assert.equal(transfer(s,alice,give,c),false);
  p.life.needs={hunger:90};
  assert.equal(transfer(s,p,{action:'consume',item:'1'},c),true);
  assert.equal(p.life.needs.hunger,25);assert.equal(p.life.items.length,0);
});
test('cooking cannot finish after moving away or when the feature is off',()=>{
  const s=newWorld('blank'),p=s.people.p,c=preset('simulation');
  const stove={x:p.x+1,y:p.y,action:'use',object:'oven',verb:'cook'};
  paint(s,stove.x,stove.y,'oven');
  assert.ok(perform(s,p,stove,6,c));assert.equal(p.life.job.left,2);
  p.x--;progressJob(s,p,c);p.x++;progressJob(s,p,options());assert.equal(p.life.job.left,2);
  progressJob(s,p,c);progressJob(s,p,c);assert.equal(p.life.items.length,1);assert.ok(!p.life.job);
});
test('DNA and modifiers, history and memory are individually adjustable',()=>{
  const {s,alice}=setup(),c=options({historySize:0,recall:0});
  alice.life={dna:{confidence:50,curiosity:100}};alice.effects.push({id:'drunk',left:3});
  assert.ok(personality(alice,c).includes('Act decisively'));
  c.flags.modifiers=false;assert.ok(!personality(alice,c).includes('Act decisively'));
  record(s,alice,'Little secret','say');
  assert.deepEqual(scene(s,c).history,[]);assert.deepEqual(scene(s,c).recall,[]);
});
test('each starter scene has a smaller V2 input estimate with no mutation',()=>{
  for(const name of ['home','inn']){
    const s=newWorld(name),before=structuredClone(s);
    const a=payload(s,null),b=payload(s,options());
    assert.ok(b.tokens<a.tokens);assert.deepEqual(s,before);
  }
});
test('disabled hearing suppresses speech scheduling and cannot trigger a route',async()=>{
  const {s,alice}=setup(),c=off('hearing');
  c.mode='economy';let calls=0;
  await advance(s,{say:'Alice, go to Kitchen.',target:'alice'},()=>{calls++;return wait()},c);
  assert.equal(calls,0);assert.equal(alice.plan,null);assert.equal(s.pending.alice,undefined);
});
test('a paused route can resume without leaking a private motive or replaying dialogue',async()=>{
  const {s,alice}=setup(),c=options({mode:'full',calls:2,background:2});
  alice.plan={action:'visit',room:'Kitchen'};
  await advance(s,{},()=>({action:'wait',intention:{decision:'pause',private:'hidden intention'}}),c);
  assert.equal(alice.plan,null);assert.equal(alice.life.paused.plan.room,'Kitchen');
  assert.doesNotMatch(JSON.stringify(s.log),/hidden intention/);
  await advance(s,{},()=>({action:'wait',intention:{decision:'resume'}}),c);
  assert.ok(!alice.life.paused);assert.equal(alice.life.intent.paused,false);
});

test('empty End Turn schedules one response every turn across cooldown gaps and Economy',async()=>{
  for(const name of ['balanced','casual','fast','simulation','novel']){
    const s=newWorld('home'),c=preset(name),calls=[];
    for(let i=1;i<=8;i++){
      await advance(s,{},(s,a)=>{calls.push(a.id);return wait()},c);
      assert.equal(calls.length,i,name+' turn '+i);
    }
  }
});
test('selected participant gets a continuation without fabricated speech or extra requests',async t=>{
  const {s,alice,katie}=setup(),c=options({interval:30});
  const calls=mock(t,{action:'wait',beat:'She rolls up her sleeves.'});
  const run=model(c);
  await advance(s,{say:'Katie, ready?',target:katie.id},run,c);
  assert.equal(JSON.parse(calls[0].messages[1].content).self.id,katie.id);
  for(let i=1;i<=4;i++){
    await advance(s,{target:alice.id},run,c);
    const v=JSON.parse(calls[i].messages[1].content);
    assert.equal(v.self.id,alice.id);assert.ok(!v.request&&!v.directlyAddressed);
    assert.match(v.turnFocus,/Continue the scene/);
    assert.match(calls[i].messages[0].content,/even when choosing wait/);
    assert.doesNotMatch(calls[i].messages[0].content,/A silent turn may return/);
  }
  act(s,{say:'Katie, come here.',target:katie.id});
  await advance(s,{target:alice.id},run,c);
  assert.equal(calls.length,6);
  assert.equal(JSON.parse(calls.at(-1).messages[1].content).self.id,katie.id);
});
test('local-only waits, sleep, disabled initiative and budget limits remain enforceable',async()=>{
  const {s,alice,katie}=setup(),c=options();
  let count=0;
  const run=()=>{count++;return wait()};
  alice.memory=[];katie.memory=[];
  c.background=0;
  assert.match(await advance(s,{},run,c),/Background/);
  c.background=1;c.flags.initiative=false;
  assert.match(await advance(s,{},run,c),/initiative/);
  c.flags.initiative=true;
  for(const a of [alice,katie])a.effects.push({id:'sleep',left:3});
  assert.match(await advance(s,{target:alice.id},run,c),/awake/);
  assert.equal(count,0);
});
test('disabling the wait override restores the previous idle schedule',async()=>{
  const s=newWorld('home'),c=options({flags:{aiOnWait:false}}),turns=[];
  for(let i=1;i<=8;i++)await advance(s,{},()=>{turns.push(i);return wait()},c);
  assert.deepEqual(turns,[1,2,5,6]);
});

import {readerLog,fixNarration,visibleToUser} from '../game/perspective.js';
test('reader knowledge never becomes NPC knowledge and Live uses actual delivery',()=>{
  const {s,alice,p,katie}=setup();
  s.options.rp='omniscient';s.options.vision='classic';s.options.hearing='classic';s.options.hearingScale=0;
  alice.x=2;alice.y=2;
  record(s,alice,'Hidden remark','say');
  alice.life={thoughts:[{turn:s.turn,text:'Hidden thought'}]};
  assert.ok(readerLog(s).some(e=>e.text==='Hidden remark'));
  assert.ok(readerLog(s).some(e=>e.text==='Hidden thought'));
  assert.doesNotMatch(JSON.stringify(scene(s,options(),p)),/Hidden/);
  s.options.rp='live';
  assert.equal(visibleToUser(s,alice),false);
  assert.doesNotMatch(JSON.stringify(readerLog(s)),/Hidden/);
  s.options.rp='god';
  assert.match(JSON.stringify(scene(s,options(),p)),/Hidden thought/);
  assert.doesNotMatch(JSON.stringify(scene(s,options(),katie)),/Hidden thought/);
  s.options.rp='live';
  assert.doesNotMatch(JSON.stringify(p.memory),/Hidden/);
});
test('main perspective survives control changes and leaves quoted speech intact',async t=>{
  const {s,alice,katie}=setup();s.options.rp='omniscient';
  s.mainCharacter=alice.id;s.controlled=katie.id;
  assert.equal(fixNarration(s,alice,'She smiles. Alice sits down.'),'You smile. You sit down.');
  assert.equal(fixNarration(s,katie,"Katie takes Alice’s hand."),"Katie takes your hand.");
  mock(t,{action:'wait',beat:'Alice waves.',say:'Alice speaking.'});
  const plan=await model(options())(s,alice,false,false);
  assert.equal(plan.parts[0].text,'You wave.');assert.equal(plan.say,'Alice speaking.');
});
import {sessions,endActivity,progress} from '../game/interactions.js';
import {clothingLore} from '../game/appearance.js';
test('simultaneous self and shared activities end independently and survive save',()=>{
  const {s,p,alice}=setup();
  for(let i=0;i<15;i++)assert.ok(act(s,{action:'self',definition:{...s.catalog.actions.brushTeeth,name:'Task '+i}}));
  for(const key of ['thumb','arms']){
    const definition=s.catalog.actions[key];
    assert.ok(act(s,{action:'interact',definition,label:definition.name,target:alice.id}));
  }
  assert.equal(sessions(s,p).length,17);
  s.turn++;progress(s);assert.equal(sessions(s,p)[5].turns,2);
  endActivity(s,p,undefined,sessions(s,p)[5]);assert.equal(sessions(s,p).length,16);
  alice.x+=8;progress(s);
  assert.equal(sessions(s,p).length,14);
  assert.equal(sessions(upgrade(structuredClone(s)),p).length,14);
});
test('solo model commands and clothing lore respect IDs and covered slots',async t=>{
  const {s,p,alice}=setup();s.options.clothing='light';s.options.rp='omniscient';
  p.gear.coat='cloak';const top=s.catalog.clothes[p.gear.body].name;
  assert.ok(!clothingLore(s,p).includes(top));assert.ok(clothingLore(s,p,true).includes(top));
  p.exposed={body:p.gear.body};assert.ok(clothingLore(s,p).includes(top+'*'));
  s.options.clothing='full';assert.match(clothingLore(s,p),/body · .*visible/);
  mock(t,{action:'self',actionId:'brushTeeth'});
  const plan=await model(options())(s,alice,false,false);
  assert.equal(plan.action,'self');assert.ok(perform(s,alice,plan));
  assert.equal(sessions(s,alice)[0].ids.length,1);
});

import {learn} from '../game/life.js';
test('long principles survive plan changes, recall weights confidence, private switches remove prompt evidence',()=>{
  const {s,alice}=setup(),c=options();
  const mem=(text,importance,confidence,enabled=true)=>({text,importance,confidence,enabled,kind:'belief',turn:s.turn});
  alice.life={intent:{long:'Keep promises'},memories:[mem('Amber',40,20),mem('Blue',40,90),mem('Green',100,0),mem('Red',100,100,false)],
    thoughts:[{text:'Visible to self'},{enabled:false,text:'Hidden from self'}]};
  for(const decision of ['change','abandon']){
    learn(s,alice,c,{intention:{decision,goal:'Find it'}},[]);
    const v=scene(s,c);
    assert.equal(v.intention.long,'Keep promises');
    assert.deepEqual(v.recall.map(m=>m.text),['Green','Blue','Amber']);
    assert.equal(v.previousThought,'Visible to self');
  }
});

import {SharedCatalog} from '../game/shared.js';
import {traitRows,setTrait} from '../game/traits.js';
import {shiftBond} from '../game/roleplay.js';
test('global definitions share meaning without copying personal scores, V2 sends exact pressures below threshold',()=>{
  const {s,alice,p}=setup(),c=options({threshold:80});
  let data;
  const shared=new SharedCatalog({getItem:()=>data,setItem:(_,d)=>data=d});
  const definition={name:'Sunlight',desc:'Look for windows',initial:10,low:'Stay inside',high:'Seek sunshine',rate:4};
  shared.set(s,'needs','sun',definition,true);
  setTrait(alice,'needs','sun',31);
  alice.life.needs.hunger=64;
  assert.equal(scene(s,c).needs.hunger,64);
  alice.life.needs.hunger=65;
  assert.equal(scene(s,c).needs.hunger,65);
  s.time.step=60;updateNeeds(s,[alice],c);
  assert.equal(scene(s,c).needs.Sunlight,35);
  assert.equal(scene(s,c,p).needs.Sunlight,10);
  const another=shared.apply(newWorld('home'));
  assert.equal(traitRows(another,another.people.alice,'needs')[0].value,10);
  setTrait(alice,'needs','sun',35,undefined,false);
  assert.ok(!scene(s,c).needGuide);
  assert.equal(scene(s,off('needs')).needs,undefined);
});
test('custom DNA, directed feelings and pressure changes reach the model and obey bounds, locks and modules',async t=>{
  const {s,alice,p}=setup(),c=options();
  for(const [kind,name] of Object.entries({dna:'Bravery',feelings:'Admiration',needs:'Sunlight'}))
    s.catalog[kind][kind]={name,desc:'Influence '+name,low:'low',high:'high',initial:51};
  mock(t,{action:'wait',needChanges:{Sunlight:60,hunger:50},relationship:{target:'p',delta:{Admiration:15,Trust:1},reason:'A flower'}});
  const d=await model(c)(s,alice,true,true);
  assert.equal(scene(s,c).dna.Bravery,51);
  assert.equal(d.relationship.reason,'A flower');
  shiftBond(s,alice,d.relationship);learn(s,alice,c,d,[]);
  assert.equal(scene(s,c).nearby.find(b=>b.id==='p').attitude.Admiration,56);
  assert.equal(scene(s,c,p).nearby.find(b=>b.id==='alice').attitude.Admiration,51);
  assert.equal(scene(s,c).needs.Sunlight,56);
  assert.equal(scene(s,c).needs.hunger,20);
  alice.locked['bond:p']=true;
  assert.equal(shiftBond(s,alice,d.relationship),false);
  assert.doesNotMatch(JSON.stringify(scene(s,off('dna','needs','relations'))),/Bravery|Admiration|Sunlight/);
});

import {visibleChanges} from '../game/changes.js';
test('change panel only records applied deltas, explains them and hides NPC scores in Live',async()=>{
  const {s,alice}=setup(),c=options();
  alice.relations.p=[98,25,30,0,0,2,15];
  act(s,{text:'You offer a flower.',target:'alice'},c);
  await advance(s,{},()=>({action:'wait',relationship:{target:'p',delta:{Friendship:8,Resentment:-3},reason:'A flower'}}),c);
  const row=visibleChanges(s).find(r=>r.section==='Feelings'&&r.id==='alice');
  assert.deepEqual(row.values,[['Friendship',98,100],['Resentment',2,0]]);
  assert.equal(row.reason,'A flower');
  s.options.rp='live';assert.ok(visibleChanges(s).every(r=>r.id==='p'));
});

import {writeScene,continueText,writingContext} from '../game/writing.js';
test('User can author an event as another actor without moving them or granting hidden evidence',()=>{
  const {s,alice,p,katie}=setup();
  s.options.rp='omniscient';s.options.vision='advanced';s.options.hearing='classic';
  Object.assign(katie,{x:2,y:2});
  assert.ok(writeScene(s,'alice','She nods. “Good morning.”'));
  assert.equal(s.controlled,p.id);assert.equal(alice.x,24);
  assert.equal(s.log.at(-1).author,true);assert.equal(s.log.at(-1).from,'alice');
  assert.equal(p.memory.at(-1).text,'Good morning.');
  assert.ok(!katie.memory.some(e=>e.text==='Good morning.'));
  s.options.rp='live';assert.equal(writeScene(s,'katie','Invisible cue'),false);
});
test('Continue appends to the exact draft and grants no ongoing permission or hidden Live knowledge',async t=>{
  const {s,alice,p}=setup();
  s.options.rp='live';alice.life={thoughts:[{text:'do not disclose'}]};
  const calls=mock(t,{suffix:'She suddenly... reaches for the key.'});
  assert.equal(await continueText({provider:'openrouter',url:'https://example.invalid'},s,'alice','She suddenly...'),'She suddenly... reaches for the key.');
  assert.doesNotMatch(JSON.stringify(calls),/do not disclose/);
  assert.ok(!s.options.allowControl);
  s.options.rp='god';assert.match(JSON.stringify(writingContext(s,p.id,'')),/do not disclose/);
  s.options.rp='omniscient';assert.doesNotMatch(JSON.stringify(writingContext(s,p.id,'')),/do not disclose/);
});
test('NPC choices for player are filtered by default, optional responses use the player channel',async t=>{
  const {s,alice}=setup(),c=options();s.options.rp='omniscient';
  mock(t,{action:'wait',beat:'She holds out a cup. You decide to take it.',playerResponse:'You take the cup.'});
  const reply=await model(c)(s,alice,true,true);
  assert.equal(reply.act,'She holds out a cup.');assert.equal(reply.playerResponse,undefined);
  s.options.allowControl=true;
  const richer=await model(c)(s,alice,true,true);
  assert.equal(richer.playerResponse,'You take the cup.');
  act(s,{text:'"Hello"',target:'alice'},c);
  await advance(s,{},()=>richer,c);
  assert.ok(s.log.some(e=>e.from==='p'&&e.text==='You take the cup.'));
});

test('an ongoing solo action does not skip AI for an empty End Turn',async()=>{
  const {s,p}=setup(),c=options({mode:'economy'});let calls=0;
  act(s,{action:'self',definition:s.catalog.actions.brushTeeth},c);
  await advance(s,{},wait,c);
  await advance(s,{target:'alice'},()=>{calls++;return wait()},c);
  assert.equal(calls,1);assert.equal(sessions(s,p).length,1);
});

test('disabled DNA axes and feelings remove both exact values and derived behavioral cues',async t=>{
  const {s,alice}=setup(),c=options();
  alice.relations.p=[90,90,60,0,0,0,50];
  alice.life={dna:{curiosity:100},disabled:{curiosity:true,'Trust:p':true}};
  const v=scene(s,c),other=v.nearby.find(o=>o.id==='p');
  assert.ok(!Object.hasOwn(v.dna,'curiosity')&&!Object.hasOwn(other.attitude,'Trust'));
  assert.doesNotMatch(JSON.stringify(v.personality),/Investigate mysteries/);
  assert.doesNotMatch(other.disposition,/confide/);
  mock(t,{action:'wait',relationship:{target:'p',delta:{Trust:5,Respect:1}}});
  const plan=await model(c)(s,alice,true,true);
  assert.deepEqual(plan.relationship.delta,{Respect:1});
});
