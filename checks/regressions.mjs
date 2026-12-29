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
