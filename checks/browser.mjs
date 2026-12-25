// Run against a clean temporary server on loopback. All model responses are intercepted.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
process.env.PORT ||= '5174';
await import('../server.mjs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 for(const [width,height] of [[393,820],[1366,768],[360,720],[844,390]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:true});
 p.setDefaultTimeout(5500);
 let errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e)});
 p.on('console',m=>{if(m.type()==='error') console.error(m.text())});
 const click=async act=>p.click('[data-do="'+act+'"]'),load=()=>p.evaluate(()=>JSON.parse(localStorage['vtavern:hearth:1']));
 const fill=async(k,v)=>p.fill('[name='+k+']',v),submit=()=>p.click('#panel button[type=submit]');
 const base='http://127.0.0.1:'+process.env.PORT;
 assert.equal((await p.request.get(base+'/game/../server.mjs')).status(),404);
 assert.match(await (await p.request.get(base+'/classic')).text(),/id="root"/);
 await p.goto(base+'/');await p.waitForTimeout(250);
 assert(await p.evaluate(()=>['body','#strip','#turnbar'].every(sel=>{const el=document.querySelector(sel);return el.clientWidth>=el.scrollWidth})));

 await click('person:alice');
 await click('entry:alice:perks:jealous');await p.selectOption('[name=tier]','4');await submit();
 assert.equal((await load()).people.alice.perks[1].tier,4);
 await click('person:alice:1');await p.selectOption('[name=other]','katie');await click('person:alice:2');
 await click('entry:alice:clothes:head');await submit();assert.equal((await load()).people.alice.gear.head,'cap');
 await click('person:alice:3');await click('person:alice:4');
 await fill('raw','Kıskanç, nazik ve yorgun. 172 cm.');await submit();await click('fill:alice:profile');assert.equal((await load()).people.alice.height,172);
 await click('entry:alice:effects:add');await fill('left','2');await submit();await click('talk:alice');
 await p.fill('#message','Gel de sana sarılayım');await p.click('#chat button');await click('end');
 let s=await load();
 assert.equal(s.turn,3);assert.equal(s.people.alice.effects.length,0);assert(s.log.some(e=>e.text.includes('kucak')));
 await p.reload();await p.waitForSelector('#turn strong');assert.equal((await load()).turn,3);
 await click("order");await click('down:alice');assert.equal((await load()).order[1],'katie');
 let start=await p.locator('[data-actor=alice]').boundingBox(),stop=await p.locator('[data-actor=katie]').boundingBox();
 await p.mouse.move(start.x+12,start.y+20);await p.mouse.down();await p.mouse.move(stop.x+12,stop.y+20,{steps:6});await p.mouse.up();
 assert.equal((await load()).order[1],'alice');await click('close');
 await click('travel');await click('go:2');await click('end');assert.equal((await load()).node,2);
 await click('travel');await click('go:1');await click('book');await click('editdef:perks');
 await fill('name','Test');await fill('desc','Açıklama');await submit();await p.fill('#search','Test');assert.equal(await p.locator('#results button').count(),1);await click('close');
 await click('build');await click('brush:wall');let canvas=await p.locator('#board').boundingBox();
 await p.touchscreen.tap(canvas.x+canvas.width/2,canvas.y+canvas.height/2);assert(Object.keys((await load()).edits[1]).length>0);
 await click('undo');await click('done');
 await click('cast');await click('newperson');await fill('name','Merve');await submit();await click('close');
 assert.equal((await load()).order.length,9);
 await click('settings');await p.check('input[name=enabled]');await fill('model','dummy');await fill('key','test-only');await submit();
 let calls=0;await p.route('https://openrouter.ai/**',r=>{calls++;return r.fulfill({json:{choices:[{message:{content:JSON.stringify({action:'wait',say:'Deneme yanıtı',target:'p'})}}]}})});
 await p.fill('#message','Nasılsın?');await p.click('#chat button');await p.waitForSelector('text=Deneme yanıtı');assert.equal(calls,1);
 assert.equal(JSON.stringify(await load()).includes('test-only'),false);
 await p.unroute('https://openrouter.ai/**');await p.route('https://openrouter.ai/**',r=>r.fulfill({json:{}}));
 await click('end');await p.waitForSelector('#toast');assert.equal((await load()).turn,6);
 assert.equal(errors.length,0);console.log('PASS',width);await p.close();
 }
 await b.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
