import {sightField} from './vision.js';
import {visibleToUser,live} from './perspective.js';
import {furniture} from './furniture.js';
import {playerOf,noise,tile,local,SIZE,regions} from './world.js';

const N=24,ink='#211c25', shadow='#170f1985';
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
export function texture(name,seed=0,join=0){
  const tag=name+':'+seed+':'+join;
  if(cache.has(tag))return cache.get(tag);
  const c=canvas(N),ctx=c.getContext('2d');
  const r=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
  const dot=(x,y,col)=>r(x,y,1,1,col);
  const rand=i=>noise(i,seed,3);
  function wood(x,y,w,h){
    r(x,y,w,h,'#301f22');r(x+1,y+1,w-2,h-3,'#804328');r(x+1,y+1,w-2,1,'#d29151');
    r(x+2,y+3,w-4,h-6,'#a45d34');r(x+2,y+h-3,w-4,1,'#5c3228');
    for(let i=0;i<7;i++)r(x+2+Math.floor(rand(i)*(w-7)),y+2+Math.floor(rand(i+6)*(h-6)),3,1,i%2?'#6e39278a':'#eea36365');
  }
  function brick(){
    r(0,0,24,24,'#29232a');
    for(let i=0;i<3;i++)for(let j=-1;j<3;j++){
      const x=j*12+i%2*6,y=i*8;
      r(x,y,11,7,['#544952','#62565b','#493f48','#5b5056'][(i*7+j+5+seed)%4]);
      r(x,y,11,1,'#85716b');r(x,y+6,11,1,'#392f36');r(x+1,y+1,1,2,'#77665e');
    }
  }
  function candle(x,y){
    r(x-2,y,6,2,'#482626');r(x-1,y-4,3,5,'#cea158');r(x-1,y-4,2,4,'#ffe1a3');
    r(x-1,y-7,3,3,'#ff9836');r(x,y-8,1,4,'#fffbaf');
  }
  function bottle(x,y,col){
    r(x+1,y-6,2,3,col);r(x,y-4,4,5,col);r(x+1,y-3,1,3,'#ffebc474');r(x+1,y-7,2,1,'#dfab65');
  }
  if(name==='floor'){
    const palette=['#79523e','#704938','#78503c','#714b39','#815741','#6f4839'];
    r(0,0,24,24,'#452e2a');
    for(let i=0;i<3;i++){
      const y=8*i;
      r(0,y,24,7,palette[(seed+i*2)%6]);r(0,y,24,1,'#efb47432');r(0,y+6,24,1,'#5133297d');
      for(let j=1;j<=8;j++)r(Math.floor(rand(j+10*i)*21),y+1+Math.floor(rand(22+j)*5),Math.ceil(rand(j+7)*8),1,j%2?'#30161c22':'#deb78a19');
      if((seed+i)%3===0){const x=Math.floor(rand(i+3)*20)+2;r(x,y,1,7,'#462d28');dot(x-2,y+3,'#462a27');dot(x+2,y+3,'#462a27')}
    }
  } else if(name==='rug'){
    r(0,0,24,24,'#813837');
    for(let x=0;x<24;x+=3)for(let y=0;y<24;y+=3)dot(x,y,'#b869444a');
    for(let i=0;i<4;i++){
      if(join&(1<<i)){
        r(0,0,24,5,'#51262c');r(0,1,24,1,'#d39450');r(0,4,24,1,'#ba7443');
        for(let x=1;x<24;x+=4)r(x,2,2,1,'#e3b464');
      }
      for(let j=0;j<6;j++){dot(12+j,6+j,'#aa5840');dot(11+j,6+j,'#aa5840')}
      r(11,10,2,2,'#bb6343');ctx.translate(24,0);ctx.rotate(Math.PI/2);
    }
  } else if(name==='grass'){
    r(0,0,24,24,['#303e36','#324039','#344139','#2d3934'][seed%4]);
    for(let j=0;j<21;j++)r(Math.floor(rand(j)*24),Math.floor(rand(j+20)*24),2,1,j%3?'#283531':'#495542');
    if(seed===2){r(7,13,1,4,'#62754c');r(5,14,1,2,'#566443');r(8,15,2,1,'#819155');dot(7,12,'#c9ab68')}
  } else if(name==='stone'){brick();r(0,0,24,24,'#15172147')}
  else if(['wall','window','lamp'].includes(name)){
    brick();r(0,0,24,4,'#39272a');r(0,1,24,1,'#916143');r(0,21,24,3,'#291e24');r(0,21,24,1,'#976347');
    if(name==='window'){
      r(3,3,18,17,ink);r(5,4,14,14,'#355572');r(5,12,14,6,'#5684a2');
      for(let i=0;i<5;i++)r(6+i*3,4,1,14,'#b0dce34d');
      r(11,4,2,15,'#362633');r(5,10,14,2,'#362633');r(3,18,18,2,'#ab7547');
    }
    if(name==='lamp'){
      r(7,4,10,16,ink);r(5,6,14,2,'#765237');r(8,9,8,8,'#ec912e');r(10,9,4,8,'#ffe986');
      r(11,10,2,6,'#fffbd2');r(6,17,12,2,'#a26737');r(11,2,2,4,'#aa7040');
    }
  } else if(name==='tree'||name==='plant'){
    r(6,20,14,4,shadow);wood(7,14,11,10);
    for(let j=0;j<4;j++){
      const y=14-4*j,x=(name==='tree'?0:2)+j*2;
      r(x,y+1,24-x*2,5,'#192826');r(x+2,y,20-2*x,4,'#2c513c');r(x+4,y-2,16-2*x,4,'#3e744c');
      r(x+3,y,3,2,'#6a9455');r(14,y+1,3,2,'#52834e');
    }
    if(name==='plant'){r(4,15,16,3,'#cf7443');r(6,18,12,5,'#914233');r(7,18,2,4,'#b85e38');r(6,11,2,2,'#ec9f6b')}
  } else if(name==='door'||name==='open'){
    r(0,0,3,24,'#3b2120');r(21,0,3,24,'#3b2120');
    if(name==='door'){wood(2,0,20,24);for(let j=6;j<20;j+=4)r(j,3,1,17,'#663623');
      for(const y of [4,17]){r(2,y,8,2,'#3b3232');dot(7,y,'#978370')}
      r(15,11,4,4,ink);r(15,11,3,3,'#e7b054')
    }else{r(0,0,6,24,'#754029');r(7,22,13,2,'#ba875a')}
  } else if(name==='barrel'){
    r(4,4,16,19,ink);r(2,7,20,13,ink);r(3,6,18,13,'#81462a');r(5,3,14,19,'#9f5c30');
    for(let i=6;i<=19;i+=4){r(i,7,1,15,'#59311f');r(i+1,8,1,13,'#c08145')}
    for(const y of [9,17]){r(3,y,18,3,'#382d2c');r(4,y,16,2,'#7e7970');r(6,y,5,1,'#aca693')}
    r(4,2,16,6,'#c38b4f');r(6,3,12,4,'#794125');r(6,5,12,1,'#552a1d');
  } else if(name==='shelf'){
    r(0,0,24,24,'#422429');r(0,0,24,2,'#8f502c');r(0,0,2,24,'#754430');
    for(let y of [10,21]){
      for(let i=0;i<4;i++)bottle(3+i*5,y-1,['#507653','#9a4b38','#b57e3a','#617983'][(i+seed+y)%4]);
      r(0,y,24,3,'#643622');r(0,y,24,1,'#ca8448');
    }
  } else if(name==='chair'){
    r(5,11,14,11,ink);wood(4,7,16,13);r(7,9,10,6,'#71352d');r(7,9,10,1,'#c17645');wood(4,3,16,7);
    r(7,20,10,2,shadow);
  } else if(name==='bar'||name==='table'||name==='crate'){
    const bar=name==='bar',crate=name==='crate';
    const x=join&1?0:1,w=24-x-(join&2?0:1);
    r(x+1,5,w-2,18,ink);r(x+2,6,w-4,16,'#583021');
    wood(x-(join&1?1:0),2,w+Number(!!(join&1))+Number(!!(join&2)),bar?15:19);
    if(bar){r(0,16,24,6,'#6a3525');r(0,17,24,1,'#a4582c');r(3,18,2,4,'#4d291c')}
    if(crate){for(let i=4;i<18;i++){r(i,i,3,2,'#d49350');r(i,20-i,3,2,'#bc7c40')}}
    else if(!(join&1)||bar&&seed%3===1){candle(9,11);bottle(15,13,'#4d6134')}
    else if(!bar||seed%2){r(5,8,10,6,'#dbb684');r(6,9,8,4,'#99613d');r(8,10,4,2,'#f6b54f');r(17,6,4,5,'#ded2ae');r(17,6,4,2,'#704427')}
  } else if(name==='hearth'||name==='fire'||name==='well'){
    if(name!=='fire'){brick();r(2,5,20,17,'#27191d');r(0,2,24,3,'#8f6960');r(2,4,20,1,'#c29574')}
    if(name==='well'){r(4,10,16,10,'#417d90');r(5,12,7,1,'#98c4d2')}
    else{
      r(4,19,16,4,'#542727');r(6,21,12,1,'#e26627');
      for(let i=0;i<5;i++){
        const h=[6,10,14,8,11][i];r(5+3*i,20-h,3,h,'#e14317');r(5+3*i,23-h,3,h-3,'#ff9824');r(5+3*i,25-h,2,h-5,'#fff49c');
      }
    }
  } else if(name==='stall'){for(let x=0;x<24;x+=6){r(x,0,6,22,x%12?'#b3403c':'#e5c68e');r(x,17,6,4,'#48142655')}}
  else furniture(name,r,wood,seed);
  cache.set(tag,c);return c;
}
export function drawTerrain(ctx,s,x,y,n,left,top,size,lights){
  const t=tile(s,x,y,n),seed=Math.floor(noise(x,y)*12);
  if(!t)return;
  const match=(dx,dy)=>tile(s,x+dx,y+dy,n);
  let join=0;
  if(t.terrain==='rug')[[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy],i)=>{
    if(match(dx,dy)?.terrain!=='rug')join|=1<<i;
  });
  ctx.drawImage(texture(t.terrain,seed,join),left,top,size,size);
  const obj=t.obj;
  if(!obj)return;
  join=['bar','table'].includes(obj)?Number(match(-1,0)?.obj===obj)+2*Number(match(1,0)?.obj===obj):0;
  ctx.fillStyle='#120e193e';ctx.fillRect(left+1,top+size*.3,size,size*.79);
  ctx.drawImage(texture(obj,seed,join),left,top,size,size);
  if(t.off){ctx.fillStyle='#13151fcc';ctx.fillRect(left,top,size,size)}
  if(!t.off&&['hearth','lamp','light','fire'].includes(obj)||obj==='table'&&!(join&1)||obj==='bar'&&seed%3===1)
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
