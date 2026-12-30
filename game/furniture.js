import {ink,gold,cream,shade,panel} from './pixels.js';

const white='#f5ebd6',porcelain='#dae4d9',slate='#46506a',brass='#b67642',water='#54adc0';
export function furniture(p,n,seed,m,off){
  const {r,box,line,oval,wood}=p;
  const dot=(x,y,c)=>r(x,y,1,1,c);
  const shadow=()=>oval(1,22,30,9,shade);
  function pillow(x,y,c){
    box(x,y,11,10,c,'#472942');r(x+5,y+3,1,4,cream);r(x+4,y+4,3,2,cream);
  }
  function bottle(x,y,c){
    r(x+1,y-7,3,3,ink);box(x,y-5,5,7,c);r(x+1,y-7,3,1,gold);r(x+1,y-3,1,3,white);
  }
  function bush(x,y,w,h){
    oval(x,y,w,h,'#18383d');oval(x+1,y+1,w-2,h-4,'#26624f');oval(x+2,y+1,w-5,Math.ceil(h*.48),'#529059');
    r(x+3,y+2,3,2,'#97ba5b');r(x+w-5,y+4,2,2,'#74a653');
  }
  function basin(x,y,w,h){
    box(x,y,w,h,porcelain);box(x+3,y+3,w-6,h-7,'#75999c','#61616a');
    r(x+5,y+6,w-10,h-11,water);r(x+6,y+6,4,1,'#aeede6');
  }
  function tap(x,y){
    r(x-3,y,7,3,slate);r(x-1,y-2,3,9,slate);r(x,y-1,1,6,white);
    dot(x-3,y,'#f08053');dot(x+3,y,'#91daff');
  }
  function flames(){
    for(let i=0;i<5;i++){
      const x=6+i*4,y=[16,13,7,14,12][i];
      line(x+1,y,x,23,'#dc4422',4);r(x,Math.min(y+5,21),4,26-Math.min(y+5,21),'#ff9533');
      r(x+1,Math.min(y+9,23),2,25-Math.min(y+9,23),'#fff486');dot(x+3,y-3,gold);
    }
  }
  if(['sofa','bench'].includes(n)){
    const soft=n==='sofa';
    const a=soft?'#217276':'#96522f',b=soft?'#69c7ad':'#f5ad5f',d=soft?'#15404e':'#533138';
    panel(p,m,1,2,a,b,d);
    const l=m&8?0:4,w=(m&2?32:28)-l;
    if(!(m&1)){
      r(l,7,w,3,d);r(l,6,w,1,b);
      if(soft)for(const x of [8,16,24]){r(x,5,2,2,d);dot(x,7,b)}
    }
    const t=m&1?0:10,h=(m&4?32:23)-t;
    r(l,t,w,h,soft?'#40978b':'#c57a43');
    if(!(m&1))r(l,t,w,1,b);
    if(!(m&4))r(l,t+h-1,w,1,d);
    if(!soft)for(let y=t+3;y<t+h;y+=4)r(l,y,w,1,d);
    for(const [bit,x] of [[8,1],[2,26]])if(!(m&bit)){
      const y=m&1?0:9,h=(m&4?32:26)-y;
      r(x,y,5,h,ink);r(x+1,y,3,h,a);r(x+1,y,1,h,b);
      if(!(m&1)){r(x,y,5,1,ink);r(x+1,y+1,3,1,b)}
      if(!(m&4))r(x,y+h-2,5,2,ink);
    }
    if(!(m&1)&&!(m&4)){
      for(const x of [l,l+w-1])r(x,11,1,11,'#1c344549');
      r(l+2,12,w-4,1,'#fff7b92b');
    }
    if(soft&&!(m&1)&&(!(m&8)||!(m&2)))pillow(m&8?15:6,7,m&8?'#edaa58':'#db6554');
    if(!(m&4))for(const x of [4,24])r(x,29,4,2,ink);
  }else if(n==='bed'){
    panel(p,m,1,1,'#864033','#df9751','#55313b',3);
    const l=m&8?0:4,t=m&1?0:5,w=(m&2?32:28)-l,h=(m&4?32:26)-t;
    r(l,t,w,h,'#406492');
    if(!(m&1)){r(l,5,w,10,'#e6b88b');box(6,4,20,9,white,'#8c675c');r(l,13,w,2,'#8dc6cc')}
    if(!(m&8))r(l,t+10,2,h-10,'#709dbb');
    if(!(m&2))r(l+w-3,t+10,3,h-10,'#2e466d');
    if(!(m&4)){r(l,23,w,2,'#79b4cb');for(let i=6;i<28;i+=5)r(i,22,2,2,cream)}
    if(m&1){line(11,10,16,5,'#82aabb');line(16,5,21,10,'#82aabb');line(11,10,16,15,'#82aabb');line(16,15,21,10,'#82aabb');r(15,9,3,3,gold)}
  }else if(n==='table'||n==='bar'||n==='counter'){
    const stone=n==='counter';
    panel(p,m,1,2,stone?'#cec7a9':'#bf7644',stone?'#fff3cd':'#f2af65','#5c3436',5);
    const l=m&8?0:3,w=(m&2?32:29)-l;
    for(let y=6;y<=(m&4?31:21);y+=5){
      r(l,y,w,1,stone?'#ad9d88':'#8f4e34');r(l,y+1,w,1,stone?'#d9cfb9':'#df9855');
      r(6+(y+seed)%10,y-2,5,1,stone?'#c1ad99':'#a86038');
    }
    if(!(m&4)){r(l,26,w,1,'#985335');for(const x of [5,24])r(x,25,3,5,ink)}
    if(stone){box(6,9,19,11,'#b87642');r(16,14,10,2,slate);r(11,13,10,2,white);r(10,10,3,2,'#63ab60')}
    else if(n==='bar'){bottle(9,14,'#428575');bottle(16,16,'#9f4042');oval(20,15,7,4,'#ead4a2')}
    else if(!(m&1)&&!(m&8)){
      oval(5,15,14,5,'#704038');r(11,8,3,10,'#e89c52');r(11,8,2,8,white);
      oval(11,4,3,5,'#ffaf28');r(12,6,1,2,'#fffee2');bottle(19,16,'#3a8772');
    }else if(!(m&4)){
      oval(6,10,16,10,ink);oval(7,10,14,8,white);oval(9,11,10,6,'#d18643');r(12,12,3,2,'#fff6bc');r(22,8,2,10,white);
    }
  }else if(n==='chair'||n==='stool'){
    shadow();for(const x of [6,22])box(x,12,4,17,brass);
    if(n==='chair'){wood(5,3,22,14);box(8,5,16,9,'#a44245')}
    wood(4,13,24,12);box(6,13,20,9,n==='chair'?'#d65f4c':'#d5824d');r(9,15,13,1,'#f99e62');
  }else if(n==='shelf'||n==='dresser'||n==='cupboard'){
    panel(p,m,1,1,'#874534','#e99751','#452634',3);
    if(n==='shelf'){
      for(const y of [4,16]){
        r(3,y,26,10,'#472839');
        for(let x=4;x<27;x+=4){
          const j=(x/4+y+seed)%6,top=y+j%3;
          r(x,top,3,10-j%3,['#dc7254','#789f96','#9c5473','#dab164','#637a91','#7b994a'][j]);
          r(x,top+2,3,1,cream);r(x,y+9,3,1,'#40213388');
        }
        r(2,y+10,28,1,'#f5b465');
      }
    }else if(n==='dresser'){
      for(const y of [5,12,19]){box(3,y,26,7,'#bd6942');for(const x of [9,21])r(x,y+2,2,2,gold)}
    }else for(const x of [3,16]){
      box(x,4,13,22,'#a25a39');box(x+2,6,9,11,'#599498');r(x+4,8,2,5,'#91cfbd');r(x+5,19,3,2,gold);
    }
  }else if(n==='desk'){
    shadow();wood(3,8,26,20);wood(1,4,30,16);
    box(5,7,14,10,cream,'#723e38');for(const i of [9,11,13])r(7,i,8,1,'#b5906a');
    box(20,11,6,6,slate);line(22,12,28,3,white,2);line(23,8,24,5,white);
  }else if(n==='mirror'||n==='picture'||n==='tv'){
    shadow();
    if(n==='tv'){r(14,15,4,11,ink);box(7,25,18,4,slate)}
    box(1,3,30,20,n==='tv'?slate:brass);r(4,5,24,15,ink);r(5,6,22,13,n==='tv'?'#30334e':'#75bcc8');
    if(n==='picture'){
      oval(18,7,6,6,cream);r(5,14,22,5,'#589765');
      for(const [x,y] of [[8,10],[12,8],[22,12]])for(let i=0;i<5;i++)r(x-Math.floor(i/2),y+i,1+2*Math.floor(i/2),1,'#254d50');
    }else{
      for(const x of [7,13])line(x,16,x+9,7,n==='tv'?'#41435f':'#baf1e0',2);
      if(n==='tv'&&!off)r(23,20,2,1,'#93ffbe');
    }
  }else if(n==='fridge'||n==='washer'||n==='oven'){
    shadow();box(3,1,26,29,n==='oven'?'#646477':porcelain);
    if(n==='washer'){
      oval(7,9,18,18,slate);oval(9,11,14,14,ink);oval(10,12,12,11,'#5185a6');oval(11,18,10,4,'#89c6cb');line(11,16,14,13,white);
      box(6,4,9,4,slate);r(21,5,4,2,'#48a38f');
    }else if(n==='fridge'){
      r(4,11,24,2,slate);r(6,4,2,5,slate);r(6,15,2,9,slate);r(18,5,6,5,cream);r(20,4,2,2,'#bc4646');r(14,17,3,3,'#328988');
    }else{
      for(const x of [6,17]){oval(x,3,9,6,ink);oval(x+2,4,5,3,'#b35041')}
      for(let x=7;x<26;x+=5)r(x,10,3,2,cream);
      box(5,13,22,14,ink);r(7,15,18,2,porcelain);r(9,20,14,3,'#ad5137');r(11,21,9,1,'#ffb341');
    }
  }else if(n==='bath'){
    panel(p,m,2,1,porcelain,white,'#738493',3);
    const l=m&8?0:5,t=m&1?0:5,w=(m&2?32:27)-l,h=(m&4?32:25)-t;
    r(l,t,w,h,water);r(10,14,8,1,'#a4e7dc');oval(18,18,5,3,white);
    if(!(m&1)&&!(m&8))tap(10,5);
    if(!(m&4))r(l,24,w,2,'#95d7d1');
  }else if(n==='sink'||n==='toilet'||n==='shower'){
    shadow();
    if(n==='toilet'){
      box(6,2,20,12,porcelain);r(19,5,4,2,'#7895a5');oval(6,10,20,20,ink);oval(7,10,18,18,white);
      oval(10,13,12,11,'#668692');oval(11,15,10,8,'#8acfd4');
    }else{
      basin(2,n==='sink'?6:2,28,n==='sink'?20:28);tap(16,5);
      if(n==='shower'){oval(11,8,10,4,slate);for(let i=0;i<5;i++)line(12+i*2,12,9+i*3,18+i%2*3,white)}
    }
  }else if(n==='plant'||n==='tree'||n==='flowers'){
    shadow();
    if(n==='tree'){
      wood(12,17,8,14);
      for(let j=0;j<3;j++){
        const y=12-j*5,w=15-j*3;
        for(let i=0;i<w;i++){
          const a=16-i,b=2*i+1;
          r(a,y+i,b,3,'#18323a');r(a+1,y+i,b-2,2,['#225749','#2d7052','#4d915b'][j]);
          if(i%3===1){
            r(a+1,y+i,Math.min(i+2,5),1,'#93b75a');r(16+i-4,y+i,3,1,'#518f52');
            for(let k=a+3;k<16+i;k+=5)r(k,y+i+1,2,1,'#19373a60');
          }
        }
      }
    }else{
      box(8,17,17,13,'#b6563a');box(6,15,21,6,'#dc7447');
      for(const [x,y] of [[5,7],[14,6],[9,3],[10,9]])bush(x,y,12,10);
      if(n==='flowers')for(const [x,y] of [[7,10],[11,6],[16,9],[20,5],[23,12]]){
        const color=x%2?'#ff9a6f':'#e75a70';r(x-1,y-2,3,5,color);r(x-2,y-1,5,3,color);r(x,y,2,2,cream);
      }
    }
  }else if(n==='hedge'){
    panel(p,m,2,3,'#347454','#639651','#204439',5);
    for(const [x,y] of [[3,7],[16,5],[8,12],[17,14]])bush(x,y,12,11);
  }else if(n==='well'){
    shadow();oval(1,9,30,20,ink);oval(2,9,28,18,'#92818a');oval(5,10,22,13,ink);oval(7,13,18,9,'#366786');
    for(const x of [3,25])wood(x,4,4,15);
    wood(2,4,28,5);r(16,6,1,13,gold);box(14,16,7,5,brass);
  }else if(n==='barrel'){
    shadow();box(4,4,24,25,'#ae5f3b');
    for(let x=7;x<26;x+=5)r(x,8,1,18,'#653736');
    for(const y of [12,22]){r(4,y,24,4,ink);r(4,y+1,24,2,'#79818a');r(8,y+1,6,1,white)}
    oval(4,2,24,10,ink);oval(5,3,22,8,'#efaa5b');oval(7,4,18,6,'#925035');r(9,6,14,1,'#633136');
  }else if(n==='crate'){
    shadow();wood(2,3,28,26);box(5,7,22,19,'#86442f');
    for(const x of [6,23]){line(x,8,30-x,22,ink,3);line(x,8,30-x,22,'#dc8f4a',2)}
    for(const x of [4,26])for(const y of [5,25])dot(x,y,gold);
  }else if(n==='stall'){
    panel(p,m,0,1,'#852f3f','#ffb05b','#4e2736',5);
    for(let x=0;x<32;x+=8){
      const c=x%16?'#f6cf97':'#ce4953';
      r(x,3,8,16,c);r(x,3,1,16,'#ffffff45');oval(x,15,8,9,ink);oval(x,14,8,8,c);
    }
  }else if(n==='hearth'||n==='fire'){
    shadow();
    if(n==='hearth'){box(0,2,32,29,'#88666a');box(4,6,24,22,ink);wood(0,1,32,6)}
    else{oval(1,17,30,14,ink);oval(3,18,26,11,'#77565b');oval(6,18,20,10,'#412938')}
    for(const x of [7,21])line(x,22,29-x,25,'#af5736',3);
    if(!off)flames();
  }else if(n==='clock'){
    wood(6,1,20,30);box(10,14,12,14,ink);r(15,16,2,8,gold);oval(13,21,6,5,gold);
    oval(7,2,18,17,ink);oval(8,3,16,15,white);r(15,5,1,6,ink);line(15,10,20,12,ink);r(15,10,2,2,brass);
  }else if(n==='light'){
    shadow();oval(8,23,16,6,ink);oval(9,23,14,4,brass);r(14,9,4,17,ink);r(15,10,2,15,gold);
    for(let i=0;i<12;i++){
      const a=10-Math.floor(i/2);r(a,i+3,32-a*2,2,ink);r(a+1,i+3,30-a*2,1,off?'#947776':i%5?'#ffc967':'#ffe8a6');
    }
    r(6,13,20,2,brass);
  }
}
