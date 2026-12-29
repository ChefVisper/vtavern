import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld} from '../game/world.js';
import {act,control,remaining,advance} from '../game/engine.js';
import {continueText} from '../game/writing.js';
import {request} from '../game/providers.js';

const config={provider:'gemini',url:'https://test.invalid',model:'models/gemini-4'};
const response=content=>Response.json({choices:[{message:{content}}]});
test('Continue accepts prose, quoted speech, fenced answers and legacy JSON without changing strict requests',async t=>{
  const s=newWorld(),prefix='She suddenly...';
  const answers=[
    ['takes a breath. "Wait."','takes a breath. "Wait."'],
    ['"Wait."','"Wait."'],
    ['<think>omit</think>She suddenly... turns.','turns.'],
    ['\x60\x60\x60text\nstops.\n\x60\x60\x60','stops.'],
    ['\x60\x60\x60json\n{"suffix":"nods."}\n\x60\x60\x60','nods.'],
    ['{"suffix":"says "Wait."\nThen turns."}','says "Wait."\nThen turns.'],
    [[{type:'text',text:'takes '},{type:'text',text:'a breath.'}],'takes a breath.']
  ];
  let answer,calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return response(answer)});
  for(const [raw,expected] of answers){
    answer=raw;
    assert.equal(await continueText(config,s,'alice',prefix),prefix+' '+expected);
  }
  assert.equal(calls,answers.length);
  answer='{"suffix":"unfinished';
  await assert.rejects(continueText(config,s,'alice',prefix),/unchanged/);
  answer='not JSON';
  await assert.rejects(request(config,'Draft a definition',{}),SyntaxError);
});
test('incidental gestures, dialogue, negation and reported commands never pathfind or swallow a line',()=>{
  for(const text of ['I shake my head at the mention of the kitchen.','I tilt my head toward Alice.',
    'I watch Alice sit down.','She told Alice not to go to the bathroom.','I move my hand toward Alice.',
    'I think about a hug.','I do not walk to Alice.', 'She suddenly... walks into the kitchen.', 'Alice mutfağa yürüdü.']){
    const s=newWorld('home'),p=s.people.p;
    Object.assign(p,{x:45,y:36});
    assert.ok(act(s,{text,target:'alice',infer:true}));
    assert.deepEqual([p.x,p.y,remaining(p),p.plan],[45,36,6,null],text);
    assert.equal(s.log.at(-1).text,text);
  }
});
test('an explicit long route retains the typed intent, and Play chat inference can be disabled',()=>{
  for(const enabled of [true,false]){
    const s=newWorld('home'),p=s.people.p,text='I walk to the kitchen.';
    s.options.rp='omniscient';s.options.chatActions=enabled;
    Object.assign(p,{x:45,y:36});
    act(s,{text,infer:true});
    const line=s.log.find(e=>e.text===text);
    assert.ok(line);
    if(enabled){
      assert.equal(p.plan.room,'Kitchen');assert.equal(remaining(p),0);
      assert.deepEqual(line.audience,['p']);
    }else{
      assert.equal(p.plan,null);assert.equal(remaining(p),6);
    }
  }
});

import {maxAP,range,addEffect} from '../game/engine.js';
import {perception} from '../game/ai.js';
import {upgrade} from '../game/saves.js';
test('Max AP follows each save, spent points, switches, physical conditions, AI and turn resets',async()=>{
  const s=newWorld(),{p,alice}=s.people;
  assert.equal(maxAP(s),6);
  for(const invalid of [null,0,-1,2.3,NaN,'200']){s.options.maxAP=invalid;assert.equal(maxAP(s),6)}
  s.options.maxAP=12;
  act(s,{action:'walk',x:33,y:33});
  assert.equal(remaining(p,s),11);
  assert.ok(control(s,'alice'));assert.equal(remaining(alice,s),12);
  assert.equal(perception(s,p,false,false).movement,11);
  assert.ok(control(s,'p'));assert.equal(remaining(p,s),11);
  s.options.maxAP=1;
  assert.equal(remaining(p,s),0);
  act(s,{text:'"Still awake."'});assert.equal(s.log.at(-1).text,'Still awake.');
  s.options.maxAP=12;assert.equal(remaining(p,s),11);
  const stored=upgrade(JSON.parse(JSON.stringify(s)));
  assert.equal(remaining(stored.people.p,stored),11);
  await advance(s,{},async()=>({action:'wait'}));assert.equal(remaining(p,s),12);
  addEffect(s,alice,'tired',2);assert.equal(range(alice,s),10);
  addEffect(s,alice,'leg',2);assert.equal(range(alice,s),1);
  addEffect(s,alice,'sleep',2);assert.equal(range(alice,s),0);
});
test('low AP stops routes on budget and continued routes spend only the next turn allowance',async()=>{
  const s=newWorld('blank'),p=s.people.p;s.options.maxAP=2;
  act(s,{action:'walk',x:42,y:32});
  assert.equal(p.x,34);assert.equal(remaining(p,s),0);
  act(s,{action:'continue'});assert.equal(p.x,34);
  await advance(s,{},async()=>({action:'wait'}));act(s,{action:'continue'});
  assert.equal(p.x,36);assert.equal(remaining(p,s),0);
});

import {choose} from '../game/ai.js';
import {record} from '../game/world.js';
import {writingContext} from '../game/writing.js';
import {settings} from '../game/director.js';
import {prepare} from '../game/generation.js';
function switchScene(){
  const s=newWorld('home');
  Object.assign(s.options,{vision:'all',hearing:'all',rp:'omniscient',clothing:'light'});
  const {p,katie,alice}=s.people;
  record(s,p,'You open the door.','act');
  record(s,p,'Are you sure?','say','katie');
  control(s,'alice');s.mainCharacter='alice';
  act(s,{target:'katie',text:'You wave. "You can stay."'});
  control(s,'p');s.mainCharacter='katie';
  return {s,p,alice,katie};
}
test('switching main and control rebases old actions, pending cues, fact speakers and clothing without rewriting speech or the save',()=>{
  const {s,alice,katie}=switchScene(),before=structuredClone(s);
  for(const c of [undefined,settings({version:2})]){
    const v=perception(s,katie,true,false,c);
    assert.equal(v.self.name,'Katie');assert.equal(v.narration.person,2);
    assert.equal(v.narration.actor,katie.id);assert.equal(v.narration.main,katie.id);
    assert.equal(v.request.from,'alice');assert.equal(v.request.actions,'Alice waves.');
    assert.equal(v.request.speech,'You can stay.');
    assert.ok(v.history.some(e=>e.from==='p'&&e.text==='Traveler opens the door.'));
    assert.match(v.nearby.find(b=>b.id==='p').clothing,/^# Traveler Clothing/);
    assert.ok(v.recall.some(e=>e.text==='Traveler said “Are you sure?”'));
    assert.equal(v.nearby.find(b=>b.id==='alice').characterDescription.exampleDialogue,undefined);
    assert.equal(v.self.characterDescription.exampleDialogue,katie.example);
    const {body}=prepare({...config,director:c},'',v,true);
    assert.match(body.messages[0].content,/Self is main/);
  }
  const data=writingContext(s,alice.id,'');
  assert.equal(data.narration.person,3);assert.equal(data.narration.actor,'alice');
  assert.ok(data.recent.some(e=>e.from==='alice'&&e.text==='Alice waves.'));
  assert.ok(data.recent.some(e=>e.from==='p'&&e.speaker==='Traveler'));
  assert.equal(data.voice.example,alice.example);
  assert.deepEqual(s,before);
});
test('switched NPC speaks only as self and narrator uses the pinned POV in both AI modes',async t=>{
  const {s,alice,katie}=switchScene();
  let reply={action:'wait',beat:'You wave.',say:'Alice: Are you sure?'};
  t.mock.method(globalThis,'fetch',async()=>response(JSON.stringify(reply)));
  for(const director of [undefined,settings({version:2})]){
    const call=a=>choose({...config,director},s,a,false,false);
    reply={action:'wait',beat:'You wave.',say:'Alice: Are you sure?'};
    const d=await call(alice);
    assert.equal(d.act,'Alice waves.');assert.equal(d.say,'Are you sure?');
    reply={action:'wait',beat:'I step back.'};
    assert.equal((await call(alice)).act,'Alice steps back.');
    reply={action:'wait',beat:'She steps back.'};
    assert.equal((await call(katie)).act,'You step back.');
    reply={action:'wait',say:'Katie: My turn.'};
    await assert.rejects(call(alice),/another character/);
  }
});
