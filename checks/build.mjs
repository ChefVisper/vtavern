import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,tile,paint,objects,key} from '../game/world.js';
import {blueprint,construct,layout,footprints} from '../game/build.js';
import {neighbors} from '../game/tiles.js';
import {perform,walkable} from '../game/engine.js';
import {Timeline} from '../game/history.js';
import {upgrade} from '../game/saves.js';
import {zones} from '../game/rooms.js';

test('every brush and rotation has a unique valid footprint and the preview matches the commit',()=>{
  const s=newWorld('blank');
  for(const brush in objects)for(const [shape] of footprints(brush))for(let angle=0;angle<4;angle++){
    s.edits=[{}];
    const p=blueprint(s,10,10,brush,shape,angle);
    assert.equal(p.error,'');assert.equal(p.changes.size,p.cells.length);assert.deepEqual(s.edits,[{}]);
    assert.ok(p.changes.has(key(10,10)));
    construct(s,10,10,brush,shape,angle);
    for(const {x,y} of p.cells)assert.deepEqual(tile(s,x,y),p.lookup(s,x,y,0));
  }
  assert.equal(new Set([0,1,2,3].map(i=>JSON.stringify(layout('corner',i)))).size,4);
});
test('blocked footprints leave no partial edits, including edges, furniture and other actors',()=>{
  const s=newWorld('blank');paint(s,3,4,'tree');
  const before=structuredClone(s);
  for(const [x,y] of [[1,4],[63,3],[32,32],[30,32],[-1,2]]){
    assert.ok(construct(s,x,y,'sofa','row').error);
    assert.deepEqual(s,before);
  }
  assert.throws(()=>construct(s,5,8,'door','row'));
});
test('grouped seats survive flooring, reload, atomic erase, undo and redo',()=>{
  let s=newWorld('blank');construct(s,9,8,'sofa','corner');
  construct(s,9,8,'floor','large');
  s=upgrade(JSON.parse(JSON.stringify(s)));const h=new Timeline(s);
  assert.equal(neighbors(s,9,8,0,'sofa'),6);
  const a=s.people.p;Object.assign(a,{x:10,y:8,seated:true});
  assert.ok(construct(s,9,9,'erase').error);
  assert.equal(tile(s,11,8).obj,'sofa');Object.assign(a,{x:32,y:32,seated:false});
  assert.equal(construct(s,11,8,'erase').cells.length,4);
  h.save(s,'build');assert.deepEqual(tile(s,9,8),{obj:'',terrain:'floor'});
  s=h.jump(s,0);assert.equal(tile(s,9,9).parts.length,4);
  s=h.jump(s,1);assert.equal(tile(s,9,9).obj,'');
});
test('long walls accept doors, room caches invalidate and multi-tile objects use normal collision and interaction',()=>{
  const s=newWorld('home'),a=s.people.p;
  assert.ok(zones(s).some(z=>z.name==='Bathroom'));
  construct(s,44,33,'wall','row');
  assert.ok(!walkable(s,45,33));assert.equal(neighbors(s,45,33,0,'wall'),14);
  assert.equal(construct(s,45,33,'door').error,'');assert.ok(walkable(s,45,33));
  assert.equal(construct(s,44,33,'erase').cells.length,1);
  assert.equal(tile(s,46,33).obj,'wall');
  assert.equal(construct(s,23,38,'table','square').error,'');assert.ok(!walkable(s,24,39));
  assert.equal(construct(s,21,37,'bed','pair').error,'');
  assert.ok(perform(s,a,{action:'use',object:'bed',x:22,y:37,verb:'rest'},6));
  assert.equal(a.lying,true);
});

test('legacy outfits keep equipment, custom dyes and user definitions when new cuts arrive',async()=>{
  const {collection,cutOf,dyeOf}=await import('../game/styles.js');
  const s=newWorld(),a=s.people.alice,defs=s.catalog.clothes;
  for(const id in collection())delete defs[id];
  defs.blouse.color='#abc123';
  defs.handmade={name:'Star circlet',desc:'Custom hat',slot:'head',color:'#85a513',cut:1};
  a.gear={head:'handmade',body:'blouse',feet:'boots'};a.exposed={body:'blouse'};
  const next=upgrade(JSON.parse(JSON.stringify(s))),after=next.catalog.clothes;
  assert.deepEqual(next.people.alice.gear,a.gear);
  assert.deepEqual(next.people.alice.exposed,a.exposed);
  assert.deepEqual(after.handmade,defs.handmade);
  assert.equal(after.circlet,undefined);
  assert.equal(dyeOf('blouse',after.blouse),'#abc123');
  assert.equal(cutOf('blouse',after.blouse),1);
  assert.equal(after.woolCap.cut,2);
  assert.deepEqual(upgrade(structuredClone(next)).catalog.clothes,after);
});
