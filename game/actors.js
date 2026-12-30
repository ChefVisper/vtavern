import {ink,cream,gold,surface,tint} from './pixels.js';
import {visibleSlot} from './appearance.js';
import {cutOf,dyeOf} from './styles.js';

export const colors=['#eac37d','#f29873','#c6a4f1','#e2b477','#89b7dd','#87c6a1'];
// Hair shadow, midtone and glint, then light and shadow for the face.
const palettes=[
  ['#5c2d2c','#ae5d31','#ffb956','#ffcf97','#dc8558'],
  ['#722039','#c53a32','#ff8642','#ffdaab','#ec885c'],
  ['#3f2358','#76418f','#c275bc','#ffd9ad','#de805e'],
  ['#672f2a','#ab5831','#ea924c','#ffc98d','#cc744e'],
  ['#181f36','#344360','#6886a0','#db9568','#a55d48'],
  ['#4d2530','#814332','#d67642','#edb682','#bf6951']
];
function face(p,index){
  const {r,line,oval}=p,[dark,hair,shine,skin,cheek]=palettes[index];
  const long=index===1||index===2||index===5;
  if(long){
    for(const x of [4,21]){
      r(x,10,7,15,ink);r(x+1,12,5,12,dark);r(x+2,16,3,5,hair);
      if(index===2){r(x+1,19,4,8,ink);r(x+2,19,2,7,hair)}
    }
  }
  oval(4,3,24,19,ink);oval(5,4,22,17,dark);oval(6,4,20,13,hair);
  for(const x of [5,23]){oval(x,14,4,6,ink);r(x+1,15,2,3,cheek);r(x+1,15,1,1,skin)}
  r(8,11,16,10,ink);r(10,20,12,3,ink);r(12,22,8,2,ink);
  r(9,11,14,9,cheek);r(10,12,12,9,skin);r(11,20,10,2,skin);r(13,22,6,1,cheek);
  for(const x of [11,19]){
    r(x-1,13,4,1,dark);r(x,15,2,4,ink);r(x,15,1,1,'#fff4c9');
    r(x,18,2,1,index===2?'#7c518d':'#654039');
    r(x-1,19,3,1,cheek);
  }
  r(15,20,2,1,'#b45e52');
  if(index===3||index===4){
    r(9,18,2,3,dark);r(21,18,2,3,dark);r(10,20,12,2,dark);r(12,22,8,2,dark);
    r(12,19,8,2,hair);r(15,20,3,1,cheek);r(11,12,3,1,dark);r(18,12,3,1,dark);
  }
  if(index===3){
    oval(8,4,16,9,cheek);oval(9,4,14,9,skin);r(12,5,6,1,'#ffeaaf');
    r(8,12,2,4,hair);r(22,12,2,4,hair);r(13,22,5,1,hair);return;
  }
  for(const [x,y,w,h] of [[6,9,5,5],[10,9,4,3],[14,9,4,4],[18,8,5,3],[22,9,4,6]]){
    r(x,y,w,h,dark);r(x,y-1,w,h-1,hair);r(x,y-1,w-1,1,shine);
  }
  r(10,5,8,1,shine);r(8,6,5,1,shine);r(21,6,2,1,shine);
  if(index===0||index===4){
    for(const [x,y] of [[6,4],[10,2],[16,1],[21,3]]){
      line(x,y,x+4,y+5,ink,3);line(x+1,y+1,x+3,y+6,hair,2);r(x+2,y+2,2,1,shine);
    }
    r(12,7,5,3,hair);r(12,9,3,2,dark);
  }else if(index===1){
    oval(2,4,9,11,ink);oval(3,5,7,9,hair);r(4,6,4,2,shine);
    r(22,9,5,2,cream);r(23,8,2,4,gold);r(24,9,1,1,'#fff6cc');
    for(const x of [6,24])r(x,18,1,2,gold);
  }else if(index===2){
    r(7,10,2,8,hair);r(22,11,2,6,hair);r(19,6,7,2,'#e7b1de');r(22,4,2,6,gold);r(22,6,2,2,cream);
  }else{
    r(6,7,20,3,'#195041');r(8,7,16,1,'#70c48a');
    line(23,7,27,1,'#245346',3);line(24,7,28,2,'#91bf64');r(22,8,3,2,gold);
  }
}

// Each garment is drawn in the same coordinate space as the map actor.
// Catalog icons crop these layers, keeping every cut and dye in sync.
function garment(p,slot,[style,base]){
  const {r,box,oval,line}=p,d=tint(base,.64),hi=tint(base,1.3);
  switch(slot){
    case 'head':
      if(style===3){
        line(5,7,15,11,d,2);line(16,11,25,7,d,2);
        for(let x=6;x<=24;x+=3)r(x,7+Math.floor((10-Math.abs(x-15))/3),2,2,hi);
        box(13,7,6,6,base);r(15,8,2,3,'#7cf8f0');
      }else{
        oval(5,1,22,13,ink);oval(6,2,20,11,base);r(9,3,9,1,hi);
        if(style===2){
          for(let x=10;x<=22;x+=4)r(x,4,1,4,d);
          box(4,7,24,5,hi);oval(13,0,6,5,cream);
        }else{
          r(6,7,20,3,style===1?'#3c7859':d);
          if(style===1){oval(0,8,32,6,ink);oval(1,8,30,5,base);r(4,10,23,1,hi);r(23,7,5,3,'#ed8044')}
          else{box(3,9,26,4,base);line(21,8,25,2,'#f4ca6c',2);r(24,3,3,2,cream)}
        }
      }break;
    case 'neck':
      if(!style){
        line(10,23,15,28,hi);line(21,23,16,28,hi);
        box(13,26,6,6,gold);r(15,27,2,3,base);r(15,27,1,1,cream);
      }else if(style===1){
        box(18,24,5,11,base);r(19,30,3,2,hi);box(7,22,18,5,base);r(10,24,8,1,hi);
      }else if(style===2){
        for(const x of [9,17]){box(x,22,6,6,base);line(x+3,26,x+2,29,d,2)}
        r(14,23,4,3,hi);r(15,24,2,2,gold);
      }else{box(9,22,14,4,base);r(14,24,4,2,gold);r(15,26,2,2,hi)}
      break;
    case 'body':case 'vest':case 'coat':{
      const inner=slot==='vest',coat=slot==='coat';
      if(!inner)for(const x of [5,21]){
        box(x,23,6,coat?10:style===1?7:9,base);
        if(style===1&&!coat){r(x,26,6,2,hi);r(x+1,29,4,2,d)}
        if(style===2)r(x+1,27,4,2,cream);
      }
      if(coat&&(style===0||style===3)){
        for(let y=24;y<=37;y++){
          const x=style===0?7-Math.floor((y-24)/4):7;
          r(x,y,32-2*x,1,ink);r(x+1,y,30-2*x,1,y===37?ink:y===36?hi:d);
        }
      }
      box(8,22,16,coat?13:12,base);
      r(10,24,2,8,hi);r(21,24,2,8,d);
      if(coat){
        if(style===0){
          for(let y=0;y<9;y++){r(6+y,23+y,20-y*2,1,base);r(6+y,24+y,1,1,hi);r(25-y,24+y,1,1,hi)}
          box(14,24,5,5,'#c0e0df');
        }else{
          r(15,23,2,style===3?15:10,d);
          for(const y of [26,30])r(16,y,2,2,gold);
          if(style===1)for(const x of [10,19])box(x,27,4,4,base);
          if(style===2){line(10,23,15,29,cream);line(21,23,16,29,cream)}
          if(style===3)r(8,34,16,2,base);
        }
      }else if(inner){
        if(!style){r(12,22,8,4,d);r(11,25,10,1,hi)}
        if(style===1){r(11,24,10,2,d);r(12,24,8,1,hi)}
        if(style===2)for(let x=11;x<=21;x+=3)r(x,24,1,8,d);
        if(style===3){line(10,23,21,31,d,2);line(10,23,21,31,hi)}
      }else{
        if(style===0){r(15,24,2,8,d);for(const y of [26,29])r(15,y,1,1,cream)}
        if(style===1){box(10,22,12,5,cream);r(14,24,4,2,base);r(15,27,2,4,hi)}
        if(style===2)for(const y of [25,29])r(9,y,14,2,cream);
        if(style===3)for(const y of [24,27]){line(13,y,18,y+3,cream);line(18,y,13,y+3,cream)}
      }
      break;
    }
    case 'hands':
      for(const x of [4,22]){
        if(style<2){box(x,30,6,7,base);r(x+1,31,4,1,hi);if(!style)r(x+3,34,1,2,d);else r(x===4?9:21,32,2,3,base)}
        if(style===2){box(x,29,6,5,base);r(x+2,31,2,1,gold)}
        if(style===3)for(let y=30;y<=34;y+=2)line(x+1,y,x+4,y-1,base,2);
      }break;
    case 'belt':
      box(7,31,18,4,base);
      if(!style){r(13,31,6,4,gold);r(14,32,4,2,d);r(16,32,3,1,cream)}
      if(style===1){line(19,32,23,38,d,2);r(18,32,2,7,base);r(18,33,3,2,hi)}
      if(style===2){box(8,31,7,7,base);r(9,33,5,1,d);r(11,33,2,2,gold)}
      if(style===3){for(let x=8;x<=22;x+=3)r(x,32,2,2,hi);r(20,34,1,4,base);r(19,37,3,2,hi)}
      break;
    case 'legs':case 'lining':case 'underwear':{
      if(slot==='underwear'){
        box(9,32,14,style===1?7:5,base);
        if(style===1)r(15,36,2,3,d);
        if(style===2)r(10,34,12,1,cream);
        if(style===3)for(let x=10;x<23;x+=3)r(x,36,2,2,hi);
      }else if(slot==='legs'&&style===1){
        for(let j=0;j<8;j++){
          const x=9-Math.floor(j/2);r(x,32+j,32-x*2,1,ink);r(x+1,32+j,30-x*2,1,j===7?ink:j===6?hi:base);
        }
        for(let x=10;x<=22;x+=4)r(x,34,1,4,d);
      }else{
        const outer=slot==='legs',short=outer?style===3:style===1;
        for(const x of [9,16]){
          const top=!outer&&style===2?36:32;
          box(x-(outer&&short?1:0),top,outer&&short?9:7,(short?39:43)-top,base);
          if(style===2&&outer)box(x===9?7:20,35,5,5,base);
          if(style===2&&!outer)r(x+1,38,5,1,cream);
          if(style===3&&!outer)r(x+2,33,1,8,hi);
        }
        if(outer||style!==2)r(11,32,10,4,base);
      }break;
    }
    case 'feet':
      for(const x of [8,16]){
        const y=[38,41,40,42][style];
        box(x,y,8,46-y,base);r(x+1,43,5,1,hi);r(x,45,8,1,ink);
        if(!style){r(x,39,8,2,d);r(x+2,39,2,1,gold)}
        if(style===2){r(x+2,41,4,1,cream);r(x+3,42,2,1,cream)}
        if(style===3)line(x+1,42,x+5,39,base,2);
      }break;
    case 'ring':
      if(style===0){r(23,34,5,2,base);r(24,33,2,2,hi)}
      if(style===1){r(22,31,6,3,base);r(24,31,2,2,hi)}
      if(style===2){r(22,31,6,1,base);r(22,33,6,1,hi)}
      if(style===3){box(22,30,6,6,gold);r(23,31,4,3,base);r(24,31,1,2,hi)}
      break;
  }
}

const layers=['underwear','lining','legs','feet','vest','body','coat','belt','hands','neck','ring','head'];
const sprites=new Map(),icons=new Map(),portraits=new WeakMap(),previews=new WeakMap();
function keep(cache,id,value){
  if(cache.size>=160)cache.delete(cache.keys().next().value);
  cache.set(id,value);return value;
}
export function character(index,a,defs){
  if(!palettes[index])index=0;
  const gear=a?.gear||{},kit={};
  for(const slot of layers){
    const id=gear[slot],item=defs?.[id];
    if(item&&visibleSlot(a,slot))kit[slot]=[cutOf(id,item),dyeOf(id,item)];
  }
  const tag=index+JSON.stringify(kit);
  if(sprites.has(tag))return sprites.get(tag);
  const p=surface(32,46),{r,box}=p,[,,,skin,cheek]=palettes[index];
  // Uncovered areas use a single flat skin tone. Garments add their own edges.
  for(const x of [9,16]){box(x,33,7,12,skin);r(x,43,7,2,cheek)}
  r(8,22,16,12,ink);r(9,23,14,14,skin);r(9,34,1,3,ink);r(22,34,1,3,ink);
  for(const x of [4,22]){box(x,24,6,12,skin);r(x+1,33,4,2,cheek)}
  for(const slot of layers){
    if(slot==='head')face(p,index);
    if(kit[slot])garment(p,slot,kit[slot]);
  }
  // A deliberately exposed inner layer remains visible as collar or hem.
  if(kit.coat&&kit.body){r(12,24,8,5,kit.body[1]);r(15,25,2,4,tint(kit.body[1],.7))}
  if(kit.vest&&(kit.body||kit.coat))r(13,23,6,2,kit.vest[1]);
  if(kit.lining&&kit.legs)for(const x of [10,17])r(x,37,5,2,kit.lining[1]);
  if(kit.underwear&&(kit.lining||kit.legs))r(10,34,12,1,kit.underwear[1]);
  return keep(sprites,tag,p.c);
}
export function portrait(index,a,defs){
  const img=character(index,a,defs);
  if(!portraits.has(img)){
    const p=surface();p.ctx.drawImage(img,0,1);
    portraits.set(img,p.c.toDataURL());
  }
  return portraits.get(img);
}
export function paperDoll(a,defs){
  const img=character(a.look,a,defs);
  if(!previews.has(img))previews.set(img,img.toDataURL());
  return previews.get(img);
}
export function itemSprite(slot,id,item){
  const style=cutOf(id,item),base=dyeOf(id,item),key=slot+':'+style+base;
  if(icons.has(key))return icons.get(key);
  const layer=surface(32,46),out=surface();
  garment(layer,slot,[style,base]);
  const data=layer.ctx.getImageData(0,0,32,46).data;
  let l=32,t=46,r=0,b=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]){
    const x=i/4%32,y=Math.floor(i/128);
    l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
  }
  const w=r-l+1,h=b-t+1,scale=28/Math.max(w,h),dw=Math.round(w*scale),dh=Math.round(h*scale);
  if(w>0&&h>0)out.ctx.drawImage(layer.c,l,t,w,h,Math.floor((32-dw)/2),Math.floor((32-dh)/2),dw,dh);
  return keep(icons,key,out.c.toDataURL());
}
