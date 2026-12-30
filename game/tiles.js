import {ink,cream,gold,panel} from './pixels.js';
import {tile,noise} from './world.js';
import {boundary} from './rooms.js';
const sides=[[0,-1],[1,0],[0,1],[-1,0]];
const linked=new Set(['table','sofa','bench','bed','counter','bar','bath','hedge','rail','shelf','stall','cupboard','dresser']);
const masonry=o=>boundary(o)&&o!=='rail';
export function neighbors(s,x,y,node,kind,ground=false,lookup=tile){
  if(ground?!['rug','runner'].includes(kind):!linked.has(kind)&&!masonry(kind))return 0;
  let mask=0;
  for(let i=0;i<4;i++){
    const [u,v]=sides[i],t=lookup(s,x+u,y+v,node);
    if(ground?t?.terrain===kind:masonry(kind)?masonry(t?.obj):t?.obj===kind)mask|=1<<i;
  }
  return mask;
}
function flooring(p,n,seed,m){
  const {r,ctx,line}=p;
  const rand=(i,max)=>Math.floor(noise(i,seed,9)*max);
  if(n==='floor'||n==='parquet'){
    const colors=n==='floor'?['#ae7050','#b77752','#b3724b','#b57450','#ad6b4a']:['#bf8156','#b87950','#bd7d51','#c18354','#b47652'];
    const len=n==='floor'?32:16;
    for(let x=0;x<32;x+=len)for(let y=0;y<32;y+=len){
      ctx.save();ctx.translate(x,y);
      if(n==='parquet'&&x!==y){ctx.translate(len,0);ctx.rotate(Math.PI/2)}
      for(let k=0;k<len;k+=8){
        const i=k+x+y+seed*3;
        r(0,k,len,8,colors[i%5]);r(0,k,len,1,'#86523e');r(0,k+1,len,1,'#ffcea43e');
        for(let j=0;j<6;j++)r(rand(i+j,len-5),k+2+rand(i+j+6,6),2+rand(i+j+11,4),1,j%2?'#ffcd8b30':'#622e3726');
        if(n==='parquet'||(k/8+seed)%3===0){
          const a=n==='parquet'?0:3+rand(i,25);
          r(a,k,1,8,'#81503d');r(a+1,k+1,1,7,'#ffcea434');r(a+2,k+3,1,1,'#804335');
        }
      }
      ctx.restore();
    }
  }else if(n==='grass'){
    r(0,0,32,32,'#46765a');
    for(let i=0;i<34;i++){
      const x=rand(i,31),y=rand(49+i,31);
      r(x,y,2+rand(i,4),1,i%3?'#3f6e54':'#57865c');
      if(i%6===0){r(x,y-2,1,2,'#75a462');r(x+2,y-1,1,2,'#91b760');r(x-1,y+1,4,1,'#355846')}
    }
    if(seed===2)for(const [x,y] of [[9,17],[15,15],[12,20]]){r(x,y,2,2,'#f8d98c');r(x,y+2,1,2,'#87ab56')}
  }else if(n==='ceramic'){
    for(let x=0;x<32;x+=16)for(let y=0;y<32;y+=16){
      r(x,y,16,16,'#809599');r(x+1,y+1,15,15,'#c4cec1');r(x+1,y+1,15,1,'#f6edd7');r(x+1,y+1,1,15,'#dbe5ce');
      line(x+3,y+6,x+6,y+3,'#e8e6d6');r(x+14,y+14,2,2,'#879e9b');
    }
  }else if(n==='stone'){
    r(0,0,32,32,'#514958');
    for(let i=0;i<4;i++)for(let j=-1;j<2;j++){
      const x=j*16+i%2*8,y=i*8;
      r(x+1,y+1,15,7,['#797283','#77717d','#827986','#8a7f82'][(seed+i+j+1)%4]);r(x+2,y+1,13,1,'#a49796');
      r(x+rand(i+7,8)+2,y+4,4,1,'#665f7059');
    }
  }else{
    const rug=n==='rug';
    r(0,0,32,32,rug?'#963f4d':'#28566a');
    for(let i=0;i<4;i++){
      if(!(m&(1<<i))){
        r(0,0,32,6,rug?'#652d43':'#203550');r(0,1,32,1,'#eba460');r(0,5,32,1,'#e59a5b');
        for(let x=1;x<32;x+=4)r(x,3,2,1,'#ffcf79');
      }
      for(let k=0;k<9;k++)r(15+k,6+k,2,1,rug?'#c16655':'#387780');
      r(15,10,2,4,'#ecab5f');r(13,12,6,2,'#dc9459');r(7,7,2,2,'#dfa65e');
      ctx.translate(32,0);ctx.rotate(Math.PI/2);
    }
    r(14,14,4,4,cream);
  }
}
function stonework(p,m,seed){
  const {r}=p;
  panel(p,m,2,2,'#9a7360','#f6c887','#5b3840',6);
  const l=m&8?0:5,t=m&1?0:6,w=(m&2?32:27)-l,h=(m&4?32:22)-t;
  r(l,t,w,h,'#765352');
  for(let y=t;y<t+h;y++){
    const k=(y+2)%8,row=Math.floor((y+2)/8);
    for(let x=l;x<l+w;x++){
      const a=(x+8*(row%2))%16;
      if(a&&k)r(x,y,1,1,k===1?'#f0ce9c':k===7?'#9f7465':['#d2a57d','#c69a77','#d1a17e'][(row+Math.floor((x+8*(row%2))/16)+seed)%3]);
    }
  }
  // Dark walnut beams run right up to each connected edge.
  if(!(m&1)){r(l,4,w,2,'#6d3837');r(l,5,w,1,'#432939')}
  if(!(m&4)){r(l,22,w,2,'#53303a');r(l,24,w,1,'#c77a48');r(l,26,w,1,'#955337')}
  if(!(m&8)){r(3,t,2,h,'#824436');r(4,t,1,h,'#573242')}
  if(!(m&2)){r(27,t,2,h,'#65363c');r(27,t,1,h,'#ebaa63')}
}
export function architecture(p,n,seed,m,off){
  const {r,box,ctx,line}=p;
  if(['floor','parquet','ceramic','stone','grass','rug','runner'].includes(n)){flooring(p,n,seed,m);return true}
  if(!masonry(n)&&n!=='rail')return false;
  const vertical=!!(m&5)&&!(m&10);
  if(n==='rail'){
    panel(p,m,10,10,'#956041','#edb466','#52353c',3);
    box(10,9,12,14,'#93573c');box(11,9,10,8,'#d59253');return true;
  }
  if(n==='door'||n==='open'){
    if(vertical){ctx.translate(32,0);ctx.rotate(Math.PI/2)}
    for(const x of [0,27]){
      r(x,2,5,28,ink);r(x+1,3,3,25,'#ac5c3a');r(x+1,3,3,3,'#eeaa5c');r(x+1,24,3,3,'#6e3b36');
    }
    if(n==='open'){
      r(5,23,22,2,'#713a33');r(5,25,22,1,'#e7b675');
      box(4,3,5,23,'#90422e');r(7,15,3,2,gold);
    }else{
      box(4,2,24,28,'#803d2b');
      for(const x of [6,13,20]){box(x,5,6,20,'#bc683c','#542b2e');r(x+2,9,1,10,'#d5814b')}
      for(const y of [7,21]){r(4,y,11,3,ink);r(5,y,8,1,'#726172');r(12,y+1,1,1,gold)}
      box(20,12,6,7,'#6a3742');r(21,13,3,3,gold);r(21,13,2,1,cream);
    }
    return true;
  }
  stonework(p,m,seed);
  if(n==='wall'&&(m&5)&&(m&10)){
    box(8,7,16,18,'#925238');box(9,6,14,14,'#b37747');
    r(11,9,10,8,'#764035');r(12,9,7,1,'#e89e50');r(14,11,4,4,gold);r(14,11,2,2,cream);
  }
  if(n==='window'){
    if(vertical){ctx.translate(32,0);ctx.rotate(Math.PI/2)}
    box(3,3,26,23,'#935033');r(5,5,22,18,ink);
    for(const x of [6,17])for(const y of [6,15]){
      r(x,y,9,7,'#4888a3');r(x,y+4,9,3,'#73b5bf');
      line(x+1,y+4,x+5,y,'#b9e3da',2);r(x+6,y+4,2,1,'#daffd9');
    }
    box(2,23,28,5,'#c28151');
  }else if(n==='lamp'){
    box(11,5,10,20,'#744336');box(8,9,16,14,off?'#615463':'#f69c3e');
    r(10,7,12,3,ink);r(13,5,6,2,gold);r(11,22,10,2,ink);
    if(!off){r(11,11,10,9,'#ffdd63');r(14,10,4,10,'#ffffc2')}
    r(15,10,1,12,'#895130');r(9,17,14,1,'#995131');
  }
  return true;
}
