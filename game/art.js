import {sightField} from './vision.js';
import {visibleToUser,live} from './perspective.js';
import {furniture} from './furniture.js';
import {playerOf,noise,tile,local,SIZE} from './world.js';

import {boundary} from './rooms.js';
import {architecture,neighbors} from './tiles.js';
import {surface} from './pixels.js';
const ink='#211c25';
const canvas=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
export const colors=['#eac37d','#f29873','#c6a4f1','#e2b477','#89b7dd','#87c6a1'];
// Tunic, trim, darkest hair, mid, light, skin, cheek
const palettes=[
  ['#385e89','#79b6d5','#6a3721','#ae612d','#efac4d','#ffcf95','#cf7958'],
  ['#9e3940','#ff9a56','#672531','#b83d27','#ef6b35','#ffcea1','#ef8667'],
  ['#593a8e','#bf94da','#361f49','#6b4185','#ac70b9','#ffcd9d','#de8160'],
  ['#864631','#dda651','#673120','#a55d32','#de9544','#ffcb93','#d2724e'],
  ['#385575','#75a6bc','#1b1d2e','#344056','#617189','#d9996b','#ae5c46'],
  ['#286049','#78b768','#503027','#875032','#bb8049','#efb181','#d27657']
];
const chars=[];
export function character(index){
  if(chars[index])return chars[index];
  const c=canvas(24,30),ctx=c.getContext('2d');
  const r=(x,y,w,h,v)=>{ctx.fillStyle=v;ctx.fillRect(x,y,w,h)};
  const [coat,trim,dark,hair,hi,skin,cheek]=palettes[index];
  const long=[1,2,5].includes(index);
  // Boots, cape and sleeves
  r(5,19,14,10,ink);r(6,22,5,6,'#56332a');r(13,22,5,6,'#56332a');
  r(7,26,3,1,'#a26d4f');r(14,26,3,1,'#a26d4f');r(10,26,4,4,ink);
  r(4,16,16,10,ink);r(3,18,18,6,ink);r(5,18,14,6,coat);
  r(4,19,2,3,trim);r(18,19,2,3,trim);r(4,22,2,2,skin);r(18,22,2,2,skin);
  r(7,20,10,5,coat); r(8,18,8,4,'#e3cdb3');r(10,18,4,2,cheek);
  r(7,22,10,2,'#523431');r(11,22,2,2,'#e9af51');
  r(7,18,2,4,trim);r(15,18,2,4,trim);
  // Head with a one-pixel outline and side locks
  r(5,3,14,15,ink);r(3,5,18,10,ink);r(7,2,10,3,ink);
  if(long){r(3,9,5,11,ink);r(16,9,5,11,ink);r(4,10,3,9,hair);r(17,10,3,9,hair)}
  r(4,6,16,8,dark);r(5,4,14,6,hair);r(7,3,10,3,hair);
  r(6,8,12,8,cheek);r(7,9,10,8,skin);r(8,16,8,2,ink);r(9,16,6,1,skin);
  r(5,11,2,3,skin);r(17,11,2,3,skin);r(7,14,2,1,cheek);r(15,14,2,1,cheek);
  for(const x of [8,14]){r(x,11,2,3,ink);r(x,11,1,1,'#fff9d9')}
  if(index===3||index===4){
    r(6,14,2,2,dark);r(16,14,2,2,dark);r(8,15,8,3,dark);
    r(10,14,4,2,hair);r(11,15,2,1,skin);r(8,10,2,1,dark);r(14,10,2,1,dark);
    if(index===3){r(8,5,8,4,skin);r(9,4,6,1,cheek);r(10,6,3,1,'#fce0ae');r(9,19,6,3,'#e8d7b9')}
  }
  if(index!==3){
    r(5,6,14,3,hair);r(5,8,3,3,dark);r(16,8,3,3,dark);
    r(6,7,3,3,hair);r(13,7,3,3,hair);r(9,8,2,2,hair);
    r(6,5,4,1,hi);r(8,4,5,1,hi);r(14,5,3,1,hi);r(6,6,2,1,hi);
    if(index===0||index===4){r(4,3,4,3,ink);r(6,4,4,3,hair);r(12,1,4,3,ink);r(12,2,2,4,hair);r(8,3,2,3,hi);r(10,6,2,3,hi)}
    if(index===1){r(2,4,5,6,ink);r(3,4,3,5,hair);r(3,5,2,2,hi);r(16,7,3,2,'#f1be51')}
    if(index===2){r(4,6,2,12,dark);r(17,7,2,9,hair);r(16,5,3,2,'#dac8ee');r(17,4,1,4,'#ffda74')}
    if(index===5){r(5,6,14,2,coat);r(7,6,9,1,trim);r(17,3,3,5,coat);r(18,2,2,4,trim)}
  }
  r(9,18,6,1,trim);
  chars[index]=c;return c;
}
const portraits=[];
export function portrait(i){
  if(!portraits[i]){
    const c=canvas(22),ctx=c.getContext('2d');
    ctx.drawImage(character(i),-1,0);portraits[i]=c.toDataURL();
  }
  return portraits[i];
}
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
