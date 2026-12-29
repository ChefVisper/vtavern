import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,paint,tile,doorSides,locationName,key,SIZE} from '../game/world.js';
import {zones,zoneAt,enclosure,putTag,boundary} from '../game/rooms.js';
import {sees} from '../game/vision.js';
import {perform} from '../game/engine.js';
import {perception} from '../game/ai.js';
import {settings} from '../game/director.js';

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
