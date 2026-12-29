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
    let calls=0;
    await page.route('https://openrouter.ai/**',route=>{
      calls++;
      const data=JSON.parse(route.request().postDataJSON().messages[1].content);
      assert.ok(!data.weather);assert.ok(data.guidance[0].includes(data.self.name));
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
    await page.uncheck('[data-block=weather] [type=checkbox]');
    await page.click('[data-tool=add]');
    await page.fill('[data-block^=custom] textarea','Keep {{char}} grounded');
    await page.click('[data-block^=custom] [data-tool=up]');
    await noOverflow();
    await page.fill('[data-key=name]','Quiet days');await page.click('[data-tool=copy]');
    await click('settingsTab:prompts');await click('previewPrompt');
    const preview=await page.inputValue('#payload');
    assert.match(preview,/grounded/);assert.doesNotMatch(preview,/fake-secret/);
    await submit();
    await click('person:alice');await click('person:alice:1');await click('life:alice');await noOverflow();
    await open('Memories ·');await page.fill('[data-key=note]','Missing diary');await page.selectOption('[data-key=kind]','secret');
    await page.click('#panel button[type=submit]');await page.waitForSelector('[data-do="life:alice"]');await click('close');
    await page.selectOption('#target','alice');await page.fill('#message','"Alice?"');await page.click('#chat .compose button');
    await click('end');await page.waitForSelector('#log :text("Good morning.")');
    assert.equal(calls,1);assert.doesNotMatch(await page.innerText('#log'),/private test/);
    await click('settings');await click('settingsTab:director');await open('AI Inspector');
    const inspector=await page.textContent('#vTrace');
    assert.match(inspector,/123 in/);assert.match(inspector,/private test/);assert.doesNotMatch(inspector,/ignore me|fake-secret/);await noOverflow();
    await click('settingsTab:general');await page.selectOption('[name=engineVersion]','1');await submit();
    await page.reload();await click('menuSettings');
    assert.equal(await page.inputValue('[name=engineVersion]'),'1');
    await page.selectOption('[name=engineVersion]','2');await click('settingsTab:director');
    assert.equal(await page.isChecked('[data-block=weather] [type=checkbox]'),false);
    assert.match(await page.textContent('[data-key=profile]'),/Quiet days/);
    assert.deepEqual(errors,[]);console.log('Director UI passed at',width);await page.close();
  }
  await browser.close();process.exit(0);
}catch(e){console.error(e);await browser.close();process.exit(1)}
