import {chromium} from 'playwright';
import assert from 'node:assert/strict';
process.env.PORT||='5187';
await import('../server.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  const page=await browser.newPage({viewport:{width:1000,height:760}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+process.env.PORT);
  const count=await page.evaluate(async()=>{
    const {newWorld,objects,paint,dirs}=await import('/game/world.js');
    const {texture}=await import('/game/art.js');
    const {neighbors}=await import('/game/tiles.js');
    const verify=(ok,msg)=>{if(!ok)throw Error(msg)};
    for(const name in objects){
      const c=texture(name),pixels=c.getContext('2d').getImageData(0,0,32,32).data;
      verify(c.width===32&&c.height===32&&pixels.some(v=>v>0),name);
      verify(texture(name)===c,'uncached '+name);
    }
    const s=newWorld('blank');
    for(const type of ['wall','sofa','bench','bar','table','bed','counter','bath','hedge','rail']){
      paint(s,6,6,type);
      for(let mask=0;mask<16;mask++){
        dirs.forEach(([dx,dy],i)=>paint(s,6+dx,6+dy,mask&1<<i?type:'erase'));
        verify(neighbors(s,6,6,0,type)===mask,type+' mask '+mask);
        const ctx=texture(type,0,mask).getContext('2d');
        for(const [i,[x,y]] of [[16,0],[31,16],[16,31],[0,16]].entries()){
          const pixel=ctx.getImageData(x,y,1,1).data;
          verify((pixel[3]===255)===!!(mask&1<<i),type+' seam '+mask+' edge '+i);
        }
      }
    }
    // A junction must retain exactly the same masonry in the center.
    for(let seed=0;seed<6;seed++){
      const core=m=>texture('wall',seed,m).getContext('2d').getImageData(5,6,22,16).data;
      const plain=core(0);
      for(let m=1;m<16;m++)verify(core(m).every((v,i)=>v===plain[i]),'wall cap '+m);
    }
    ['open','door','window','lamp'].forEach((kind,i)=>paint(s,6+dirs[i][0],6+dirs[i][1],kind));
    verify(neighbors(s,6,6,0,'wall')===15,'door and lamp joints');
    return Object.keys(objects).length;
  });
  console.log(count,'tile sprites and 160 joint configurations passed');
  await page.evaluate(async()=>{
    const {character,paperDoll,itemSprite}=await import('/game/actors.js');
    const {newWorld,slots}=await import('/game/world.js');
    const s=newWorld(),a=s.people.alice,defs=s.catalog.clothes;
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const sprite=()=>character(a.look,a,defs);
    a.gear={};
    const plain=sprite().getContext('2d');
    const pixel=(x,y)=>plain.getImageData(x,y,1,1).data.join();
    for(const y of [26,31,33,35])check(pixel(14,y)===pixel(16,16),'base skin '+y);
    for(const slot in slots){
      const images=new Set(),icons=new Set();
      for(const [id,def] of Object.entries(defs)){
        if(def.slot!==slot)continue;
        // Equal dye ensures cuts differ in shape or detail.
        def.color='#5989ca';a.gear={[slot]:id};
        const img=sprite(),uri=img.toDataURL();
        check(img.width===32&&img.height===46&&paperDoll(a,defs)===uri,id);
        const icon=new Image();
        icon.src=itemSprite(slot,id,def);await icon.decode();
        check(icon.width===32&&icon.height===32,'icon '+id);
        images.add(uri);icons.add(icon.src);
      }
      check(images.size===4&&icons.size===4,'distinct cuts '+slot);
    }
    a.gear={body:'shirt',coat:'jacket'};
    const covered=sprite();
    a.gear.body='tunic';check(covered===sprite(),'covered clothes leaked');
    a.exposed={body:'tunic'};check(covered!==sprite(),'missing exposed detail');
  });
  console.log('48 distinct outfits and icons, preview parity and covered layers passed');
  page.setDefaultTimeout(5000);
  const choose=key=>page.click('[data-do="'+key+'"]');
  const save=()=>page.click('#panel button[type=submit]');
  const map=()=>page.locator('#board').evaluate(c=>c.toDataURL());
  await choose('startGame');await save();await page.waitForSelector('#turn strong');
  await choose('person:alice');await choose('person:alice:2');
  const before=await map();
  await choose('entry:alice:clothes:head');await page.selectOption('[name=item]','woolCap');
  const preview=await page.getAttribute('.tryOn>img','src');
  await save();
  assert.equal(await page.getAttribute('.plinth img','src'),preview);
  const equipped=await map();assert.notEqual(equipped,before);
  await choose('book:clothes');await choose('editdef:clothes:woolCap');
  const icon=await page.getAttribute('.cutPreview img','src');
  await page.selectOption('[name=cut]','3');
  assert.notEqual(await page.getAttribute('.cutPreview img','src'),icon);
  await save();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['vtavern:hearth:1']).catalog.clothes.woolCap.cut),3);
  assert.notEqual(await map(),equipped);
  console.log('Equipping a hat and editing its cut repaint the active world');
  await page.evaluate(async()=>{
    const {viewport}=await import('/game/view.js');
    const {newWorld,paint}=await import('/game/world.js');
    const s=newWorld('blank'),a=s.people.p;
    Object.assign(s.options,{rp:'live',vision:'advanced',visionRadius:2,visionRange:5});
    a.facing='S';
    const c=document.createElement('canvas');
    c.style.cssText='position:fixed;left:-800px;width:600px;height:500px';
    document.body.append(c);
    const view=viewport(c,()=>s,()=>{});
    const draw=()=>{view.reset();return c.toDataURL()};
    paint(s,a.x+1,a.y-2,'wall');
    const live=draw();
    s.options.rp='omniscient';
    const omniscient=draw();
    paint(s,a.x+1,a.y-3,'wall');paint(s,a.x-1,a.y-3,'dresser');
    if(omniscient===draw())throw Error('Visible edits did not repaint');
    s.options.rp='live';
    if(live!==draw())throw Error('Hidden wall or object visible from its joins or shadow');
    c.remove();
  });
  console.log('Out-of-sight edits leave the Live map unchanged');
  for(const [width,height] of [[360,720],[844,390],[1240,780]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true});
    p.setDefaultTimeout(4800);
    p.on('pageerror',e=>errors.push(e.message));
    const click=key=>p.click('[data-do="'+key+'"]');
    await p.goto('http://127.0.0.1:'+process.env.PORT);
    await click('newWorld');await p.fill('[name=title]','Building test');
    await p.click('#panel button[type=submit]');await click('design:build');
    await p.selectOption('[name=category]','Furniture');await click('brush:sofa');
    await p.selectOption('[name=footprint]','corner');
    const board=await p.locator('#board').boundingBox();
    const tap=(dx,dy)=>p.touchscreen.tap(board.x+board.width/2+dx,board.y+board.height/2+dy);
    const data=()=>p.evaluate(()=>JSON.parse(localStorage['vtavern:design:'+localStorage['vtavern:world']]).edits[0]);
    await tap(0,0);
    assert.match(await p.textContent('#buildStatus'),/Character/);
    assert.ok(await p.isDisabled('[data-do=applyBuild]'));
    await tap(-60,-22);
    assert.equal(Object.keys(await data()).length,0);
    await click('rotateBuild');await click('applyBuild');
    const parts=Object.keys(await data()).map(Number);
    assert.equal(parts.length,4);assert.equal(Math.max(...parts)-Math.min(...parts),129);
    await click('undo');assert.equal(Object.keys(await data()).length,0);
    await p.click('#designDock [data-do=forward]');await click('brush:erase');
    await tap(-60,-22);assert.match(await p.textContent('#buildStatus'),/4 tiles/);
    await tap(-60,-22);assert.ok(Object.values(await data()).every(t=>!t.obj&&!t.parts));
    await click('undo');assert.equal(Object.values(await data()).filter(t=>t.obj==='sofa').length,4);
    assert.ok(await p.evaluate(()=>['.build-head','#brushOptions','#buildbar'].every(sel=>{
      const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1;
    })));
    console.log('Placement and undo passed at',width);
    if(width===1240){
      await click('brush:sofa');
      await p.selectOption('[name=footprint]','row');
      const x=board.x+board.width/2+225,y=board.y+board.height/2-46;
      await p.mouse.move(x,y);
      await p.waitForFunction(()=>/3 tiles/.test(document.querySelector('#buildStatus').textContent));
      const previous=await p.textContent('#buildStatus');
      await p.mouse.wheel(0,-110);
      await p.waitForFunction(t=>document.querySelector('#buildStatus').textContent!==t,previous);
      await p.keyboard.press('r');
      const [u,v]=(await p.textContent('#buildStatus')).split(' · ')[0].split(', ').map(Number);
      await p.mouse.click(x,y);
      const edits=await data();
      assert.deepEqual(edits[v*64+u].parts,[v*64+u,(v-1)*64+u,(v-2)*64+u]);
      await click('undo');assert.ok(!(await data())[v*64+u]);
      console.log('Zoom, rotation, mouse preview and placed coordinates agree');
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
  await browser.close();process.exit(0);
}catch(e){console.error(e);await browser.close();process.exit(1)}
