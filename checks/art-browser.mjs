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
    ['open','door','window','lamp'].forEach((kind,i)=>paint(s,6+dirs[i][0],6+dirs[i][1],kind));
    verify(neighbors(s,6,6,0,'wall')===15,'door and lamp joints');
    return Object.keys(objects).length;
  });
  console.log(count,'tile sprites and 160 joint configurations passed');
  assert.deepEqual(errors,[]);
  await browser.close();process.exit(0);
}catch(e){console.error(e);await browser.close();process.exit(1)}
