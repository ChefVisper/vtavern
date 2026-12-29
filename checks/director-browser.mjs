import {chromium} from 'playwright';
import assert from 'node:assert/strict';
process.env.PORT||='5181';
await import('../server.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  for(const width of [360,1280]){
    const page=await browser.newPage({viewport:{width,height:780}});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e);console.error(e)});
    const click=key=>page.locator('[data-do="'+key+'"]').first().click();
    const open=title=>page.locator('summary').filter({hasText:title}).first().click();
    const submit=async()=>{await page.click('#panel button[type=submit]');await page.waitForSelector('#panel',{state:'hidden'})};
    const noOverflow=async()=>assert(await page.evaluate(()=>document.querySelector('.content').scrollWidth<=document.querySelector('.content').clientWidth));
    let calls=0;const speakers=[];
    await page.route('https://openrouter.ai/**',route=>{
      calls++;
      const data=JSON.parse(route.request().postDataJSON().messages[1].content);
      speakers.push(data.self.id);
      assert.ok(!data.weather);assert.ok(data.guidance[0].includes(data.self.name));
      assert.ok(data.guidance[0].includes(data.place));
      assert.equal(data.blocks,undefined);
      return route.fulfill({json:{usage:{prompt_tokens:123,completion_tokens:55},choices:[{message:{reasoning:'ignore me',content:JSON.stringify({
        action:'wait',beat:'She waves.',say:'Good morning.',thought:'private test',memory:{kind:'promise',text:'New promise'}
      })}}]}});
    });
    await page.goto('http://127.0.0.1:'+process.env.PORT);
    await click('startGame');await submit();
    await click('settings');
    assert.equal(await page.inputValue('[name=engineVersion]'),'1');
    await page.fill('[name=model]','test');await page.fill('[name=key]','fake-secret');
    await page.selectOption('[name=engineVersion]','2');await click('settingsTab:director');
    await noOverflow();
    await open('Prompt manager');
    for(const id of ['location','items','blocks','structures'])
      assert.ok(await page.isChecked('[data-block='+id+'] [type=checkbox]'));
    await page.uncheck('[data-block=blocks] [type=checkbox]');
    await page.uncheck('[data-block=weather] [type=checkbox]');
    await page.click('[data-tool=add]');
    await page.fill('[data-block^=custom] textarea','Keep {{char}} grounded in {{region}} / {{zone}}');
    await page.click('[data-block^=custom] [data-tool=up]');
    await noOverflow();
    await page.fill('[data-key=name]','Quiet days');await page.click('[data-tool=copy]');
    await click('settingsTab:prompts');await click('previewPrompt');
    const preview=await page.inputValue('#payload');
    assert.match(preview,/grounded/);assert.doesNotMatch(preview,/fake-secret/);
    const view=JSON.parse(JSON.parse(preview).messages[1].content);
    assert.equal(view.blocks,undefined);
    assert.equal(view.guidance[0],'Keep '+view.self.name+' grounded in '+view.region+' / '+view.place);
    await click('settingsTab:vision');
    assert.ok(await page.isChecked('[name=visionPartitions]'));
    await page.uncheck('[name=visionPartitions]');
    await submit();
    await click('person:alice');await click('person:alice:1');await click('life:alice');await noOverflow();
    await open('Memories ·');await page.fill('[data-key=note]','Missing diary');await page.selectOption('[data-key=kind]','secret');
    await page.click('#panel button[type=submit]');await page.waitForSelector('[data-do="life:alice"]');await click('close');
    await page.selectOption('#target','alice');await page.fill('#message','"Alice?"');await page.click('#chat .compose button');
    await click('end');await page.waitForSelector('#log :text("Good morning.")');
    assert.equal(calls,1);assert.match(await page.innerText('#log .privateLine'),/private test/);
    for(let i=0;i<5;i++){
      await click('end');
      await page.waitForFunction(n=>document.querySelector('#turn strong').textContent==='Turn '+n,i+3);
      assert.equal(calls,i+2);
    }
    assert.deepEqual(speakers,Array(6).fill('alice'));
    await click('settings');assert.equal(await page.isChecked('[name=visionPartitions]'),false);
    await click('settingsTab:director');await open('AI Inspector');
    await page.waitForSelector('#vTrace > p');
    const inspector=await page.textContent('#vTrace');
    assert.match(inspector,/123 in/);assert.match(inspector,/private test/);assert.doesNotMatch(inspector,/ignore me|fake-secret/);await noOverflow();
    await open('Performance & token budgets');
    assert.equal(await page.isChecked('[data-key=aiOnWait]'),true);
    await page.uncheck('[data-key=aiOnWait]');await submit();
    await click('settings');await click('settingsTab:director');
    assert.equal(await page.isChecked('[data-key=aiOnWait]'),false);
    await click('settingsTab:general');await page.selectOption('[name=engineVersion]','1');await submit();
    await page.reload();await click('menuSettings');
    assert.equal(await page.inputValue('[name=engineVersion]'),'1');
    await page.selectOption('[name=engineVersion]','2');await click('settingsTab:director');
    assert.equal(await page.isChecked('[data-block=weather] [type=checkbox]'),false);
    assert.equal(await page.isChecked('[data-block=blocks] [type=checkbox]'),false);
    assert.match(await page.textContent('[data-key=profile]'),/Quiet days/);
    assert.deepEqual(errors,[]);console.log('Director UI passed at',width);await page.close();
  }
  await browser.close();process.exit(0);
}catch(e){console.error(e);await browser.close();process.exit(1)}
