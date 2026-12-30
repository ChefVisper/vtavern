import {sightField} from './vision.js';
import {visibleToUser,live} from './perspective.js';
import {furniture} from './furniture.js';
import {playerOf,noise,tile,local,SIZE} from './world.js';

import {boundary} from './rooms.js';
import {architecture,neighbors} from './tiles.js';
import {surface} from './pixels.js';
export {character,portrait,colors} from './actors.js';
const cache=new Map();
const seeded=new Set(['floor','grass','parquet','stone','wall','window','lamp','shelf','counter','table','bar']);
export function texture(name,seed=0,join=0,off=false){
  seed=seeded.has(name)?seed%6:0;
  const tag=name+':'+seed+':'+join+':'+Number(off);
  if(cache.has(tag))return cache.get(tag);
  const p=surface();
  if(!architecture(p,name,seed,join,off))furniture(p,name,seed,join,off);
  cache.set(tag,p.c);return p.c;
}
export function drawTerrain(ctx,s,x,y,n,left,top,size,lights,lookup=tile){
  const t=lookup(s,x,y,n);
  if(!t)return;
  const seed=Math.floor(noise(x,y)*6);
  const ground=neighbors(s,x,y,n,t.terrain,true,lookup);
  ctx.drawImage(texture(t.terrain,seed,ground),left,top,size,size);
  const obj=t.obj;
  // Contact shadows are clipped to this tile, independent of draw order.
  if(size>=12&&!boundary(obj)){
    const north=lookup(s,x,y-1,n)?.obj,west=lookup(s,x-1,y,n)?.obj;
    if(north&&north!=='open'){
      ctx.fillStyle=boundary(north)?'#28182d38':'#28182d1b';ctx.fillRect(left,top,size,Math.ceil(size*.14));
      ctx.fillStyle='#25122a14';ctx.fillRect(left,top,size,Math.ceil(size*.24));
    }
    if(boundary(west)&&west!=='open'){ctx.fillStyle='#2214272e';ctx.fillRect(left,top,Math.ceil(size*.13),size)}
  }
  if(!obj)return;
  const join=neighbors(s,x,y,n,obj,false,lookup);
  ctx.drawImage(texture(obj,seed,join,!!t.off),left,top,size,size);
  if(lights&&!t.off&&(['hearth','lamp','light','fire'].includes(obj)||obj==='table'&&!(join&9)))
    lights.push([left+size*.5,top+size*.45,obj==='hearth'||obj==='fire'?3.3:2.3]);
}
export function mini(ctx,s){
  const z=ctx.canvas.width/SIZE,sight=live(s)?sightField(s,playerOf(s)):null;
  if(sight){ctx.fillStyle='#141519';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)}
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    if(sight&&!sight[y*SIZE+x])continue;
    const t=tile(s,x,y);
    ctx.fillStyle=({wall:'#82808a',door:'#f4c793',tree:'#1f302e',window:'#8ea7b9',shelf:'#86726b',lamp:'#f7bb65'})[t.obj]||
      ({grass:'#37423f',floor:'#9c7251',stone:'#797573',rug:'#ab4c40',runner:'#4e8994',parquet:'#ad7f56',ceramic:'#afa295'})[t.terrain];
    ctx.fillRect(x*z,y*z,z,z);
  }
  for(const a of local(s).filter(a=>visibleToUser(s,a))){
    ctx.fillStyle='#f0e8cf';ctx.fillRect(a.x*z,a.y*z,z*1.5,z*1.5);
  }
  const p=playerOf(s);
  if(p.node!==s.node)return;
  for(const [radius,col] of [[3,'#2c1919'],[2.3,'#ffce71'],[1,'#fff8d9']]){
    ctx.fillStyle=col;ctx.beginPath();ctx.arc((p.x+.5)*z,(p.y+.5)*z,radius*z,0,Math.PI*2);ctx.fill();
  }
}
