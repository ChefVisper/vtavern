import {chromium} from 'playwright';
import assert from 'node:assert/strict';
process.env.PORT||='5184';
await import('../server.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  for(const width of [360,1280]){
    const page=await browser.newPage({viewport:{width,height:740}});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e);console.error(e)});
    const click=key=>page.locator('[data-do="'+key+'"]').first().click();
    const submit=()=>page.click('#panel button[type=submit]');
    const close=async()=>{await submit();await page.waitForSelector('#panel',{state:'hidden'})};
    const open=title=>page.locator('summary').filter({hasText:title}).first().click();
    const fit=()=>page.evaluate(()=>['body','.writer','.content'].every(sel=>{
      const el=document.querySelector(sel);return !el||el.clientWidth>=el.scrollWidth;
    }));
    await page.route('https://openrouter.ai/**',route=>{
      const data=JSON.parse(route.request().postDataJSON().messages[1].content);
      const draft=data.kind==='needs'?{name:'Sunlight',low:'Stay home',high:'Go out',desc:'Seek the sun',initial:45,value:75,rate:4}:
        data.kind==='thought'?{thought:'private draft'}:data.kind==='intentions'?{long:'Keep promises'}:{suffix:'holds out a flower.'};
      return route.fulfill({json:{choices:[{message:{content:JSON.stringify(draft)}}]}});
    });
    await page.goto('http://127.0.0.1:'+process.env.PORT);
    await click('startGame');await close();
    await click('settings');await page.fill('[name=model]','test');await page.fill('[name=key]','fake');
    assert.equal(await page.inputValue('[name=maxAP]'),'6');
    await page.fill('[name=maxAP]','14');
    await page.selectOption('[name=engineVersion]','2');await close();
    assert.match(await page.innerText('#place'),/14 AP/);
    await page.reload();await page.click('.continueGame');await page.waitForSelector('#turn strong');
    assert.match(await page.innerText('#place'),/14 AP/);
    await page.fill('#message','I tilt my head toward Alice.');await page.click('#chat .compose button');
    assert.match(await page.innerText('#place'),/14 AP/);
    assert.match(await page.innerText('#log'),/tilt my head toward Alice/);
    await click('person:alice');await click('person:alice:1');await click('trait:alice:needs');
    await page.click('[data-draft=needs]');await page.waitForFunction(()=>document.querySelector('[data-key=name]').value==='Sunlight');
    assert.ok(await fit());await page.check('[data-key=global]');await submit();
    await click('life:alice');await open('Needs ·');assert.match(await page.innerText('#life'),/Sunlight/);
    await open('Personal intentions');await page.click('[data-draft=intentions]');
    await page.waitForFunction(()=>document.querySelector('[data-key=long]').value==='Keep promises');
    await open('Private thoughts');await page.click('[data-draft=thought]');
    await page.waitForFunction(()=>document.querySelector('[data-key=thought]').value==='private draft');
    assert.ok(await fit());await submit();await click('close');
    await page.waitForSelector('#log .privateLine');
    await page.selectOption('#writer','alice');await page.fill('#message','She suddenly...');
    await click('continueText');await page.waitForFunction(()=>document.querySelector('#message').value.endsWith('flower.'));
    await page.click('#chat .compose button');
    const row=page.locator('#log .line').filter({hasText:'User · Alice'});
    assert.match(await row.innerText(),/She suddenly... holds out a flower/);
    await row.locator('.editLog').click();await page.click('[data-do^="extendLog:"]');
    await page.waitForFunction(()=>document.querySelector('[name=messageText]').value.split('flower').length===3);
    await close();await click('changes');assert.match(await page.innerText('#panel'),/Sunlight/);await click('close');
    await click('settings');assert.equal(await page.isChecked('[name=allowControl]'),false);
    await page.selectOption('[name=rp]','live');await close();
    assert.doesNotMatch(await page.innerText('#log'),/private draft/);
    await click('changes');assert.doesNotMatch(await page.innerText('#panel'),/Sunlight/);await click('close');
    await click('settings');await page.selectOption('[name=rp]','omniscient');await close();
    await click('person:alice');await click('person:alice:1');await click('life:alice');await open('Private thoughts');
    await page.uncheck('[data-key=show0]');await submit();await click('close');
    assert.doesNotMatch(await page.innerText('#log'),/private draft/);
    for(const id of ['brushTeeth','dance']){
      await click('person:p');await click('personActions:p');await click('useAction:'+id+':p');
      assert.equal(await page.inputValue('[name=partner]'),'self');await close();
    }
    await click('ongoing');await click('stopOne:0');await click('close');
    assert.match(await page.innerText('#activity'),/Dancing/);
    const calls=[];
    await page.route('https://generativelanguage.googleapis.com/**',r=>{
      const body=r.request().postDataJSON(),data=JSON.parse(body.messages[1].content);
      if(!data.self)return r.fulfill({json:{choices:[{message:{content:'nods. "Wait."'}}]}});
      calls.push(body);
      if(calls.length===1)return r.fulfill({status:400,json:{error:{status:'INVALID_ARGUMENT',message:'Unsupported thinkingConfig.thinkingLevel'}}});
      return r.fulfill({json:{choices:[{message:{content:JSON.stringify({action:'wait',beat:'You wave.',say:'Here I am.'})}}]}});
    });
    await click('settings');await page.selectOption('[name=provider]','gemini');
    await page.fill('[name=model]','gemini-4');await page.fill('[name=key]','fake');
    await page.selectOption('[name=effort]','high');await page.uncheck('[name=chatActions]');
    await click('settingsTab:hearing');await page.selectOption('[name=hearing]','all');await close();
    for(const id of ['alice','p']){
      await click('person:'+id);await click('main:'+id);await click('control:'+id);
    }
    assert.equal(await page.inputValue('#writer'),'');
    await page.fill('#message','I walk to Alice.');await page.click('#chat .compose button');
    assert.match(await page.innerText('#place'),/14 AP/);
    await page.selectOption('#target','alice');await page.fill('#message','"Alice?"');
    await page.click('#chat .compose button');await click('end');
    await page.waitForSelector('#log :text("Here I am.")');
    assert.equal(calls.length,2);assert.equal(calls[0].reasoning_effort,'high');assert.equal(calls[1].reasoning_effort,undefined);
    const scene=JSON.parse(calls[1].messages[1].content);
    assert.equal(scene.self.id,'alice');assert.equal(scene.narration.person,3);assert.equal(scene.perspective.mainCharacter,'p');
    assert.match(await page.innerText('#log'),/Alice waves/);
    assert.equal(await page.innerText('#turn strong'),'Turn 2');
    await page.fill('#message','She suddenly...');await click('continueText');
    await page.waitForFunction(()=>document.querySelector('#message').value==='She suddenly... nods. "Wait."');
    assert.ok(await fit());assert.deepEqual(errors,[]);await page.close();
    console.log('Writing and V2 editors passed at',width);
  }
  await browser.close();process.exit(0);
}catch(e){console.error(e);await browser.close();process.exit(1)}
