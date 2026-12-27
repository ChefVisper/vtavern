import {character} from './art.js';
import {visibleSlot} from './appearance.js';
import {slots} from './world.js';
import {icon} from './icons.js';

// Small, reusable pixel sprites. A custom catalog entry inherits its slot's
// shape and uses the color picked in the catalog. No external art requests.
const dyes={
  head:'#628c71',neck:'#d9b46f',coat:'#5f8293',body:'#e8dccc',vest:'#b2aaa5',
  hands:'#a97553',belt:'#986b4c',legs:'#68728b',lining:'#9d87a2',
  underwear:'#c0b8a4',feet:'#89513a',ring:'#e4bd70'
};
const ink='#211b25',gold='#edb54e';
function tint(hex,k){
  const rgb=hex.slice(1).match(/../g).map(v=>Math.min(255,Math.round(parseInt(v,16)*k)));
  return 'rgb('+rgb.join(',')+')';
}
function dye(slot,id,item){
  if(item?.color&&item.color!=='#d9bd94'&&/^#[a-f0-9]{6}$/i.test(item.color))return item.color;
  return {jacket:'#bb8050',skirt:'#5a8973',shorts:'#b5af93'}[id]||dyes[slot];
}
function surface(w,h){
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h});
  const ctx=c.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const r=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
  return {c,ctx,r};
}
const cache=new Map();
export function itemSprite(slot,id,item){
  const base=dye(slot,id,item),key=slot+base+(id==='skirt'?'skirt':'');
  if(cache.has(key))return cache.get(key);
  const {c,r}=surface(20,20),shadow=tint(base,.65),light=tint(base,1.32);
  function box(x,y,w,h,col=base){
    r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,col);r(x+1,y+1,w-3,1,light);
    r(x+w-2,y+2,1,h-3,shadow);
  }
  switch(slot){
    case 'head':
      box(5,3,10,10);box(3,6,14,8);r(5,6,9,4,base);r(6,5,3,1,light);
      r(4,10,12,2,shadow);box(1,12,18,4);r(12,10,3,2,gold);break;
    case 'neck':
      for(let i=0;i<6;i++)for(const x of [3+i,16-i]){
        r(x-1,i+3,3,3,ink);r(x,i+3,1,2,light);
      }
      box(7,9,6,8);r(9,11,3,4,'#5aa9a0');r(9,11,1,2,'#c8fff0');break;
    case 'hands':
      for(const [x,y] of [[10,3],[3,6]]){
        box(x,y,7,10);box(x-2,y+4,5,5);r(x+1,y+3,4,5,base);
        r(x+2,y+1,1,4,shadow);r(x+4,y+1,1,4,shadow);box(x,y+8,7,4);
      }break;
    case 'ring':
      box(4,6,12,11);r(6,8,8,7,ink);r(7,9,6,5,'#272630');
      box(6,3,8,7);r(8,4,4,5,'#5d8ec9');r(8,4,2,2,'#c4ecff');break;
    case 'belt':
      box(1,6,18,8);box(7,5,7,10,gold);r(9,7,3,6,shadow);
      r(11,9,4,2,'#ffda80');r(4,9,1,2,ink);break;
    case 'feet':
      for(const [x,y] of [[11,2],[4,6]]){
        box(x,y,7,11);box(x-3,y+7,10,5);r(x+1,y+5,4,5,base);
        r(x+1,y+4,5,1,shadow);r(x+1,y+4,2,2,gold);
      }break;
    case 'legs':case 'lining':{
      const h=slot==='legs'?17:14;
      if(id==='skirt'){
        for(let x=0;x<4;x++)box(6-x,4+x*3,8+2*x,5);
        r(6,6,8,9,base);r(8,8,1,8,shadow);r(11,8,1,8,shadow);
      }else{
        box(4,2,6,h);box(10,2,6,h);box(4,2,12,7);r(5,5,10,3,base);
        r(9,6,2,3,shadow);r(5,2,10,2,shadow);r(9,3,2,1,gold);
      }break;
    }
    case 'underwear':
      box(2,5,16,6);box(5,9,10,4);box(7,11,6,5);r(6,8,8,4,base);r(8,9,4,5,base);break;
    case 'vest':
      box(5,3,4,10);box(11,3,4,10);box(4,7,12,10);r(6,6,2,5,base);r(12,6,2,5,base);r(6,14,7,1,shadow);break;
    default:
      box(1,5,6,slot==='coat'?11:8);box(13,5,6,slot==='coat'?11:8);
      box(4,3,12,15);r(6,4,8,11,base);r(8,3,4,3,ink);r(9,6,2,2,shadow);
      r(5,6,2,7,light);r(12,6,2,10,shadow);
      if(slot==='coat'){r(9,7,2,11,ink);r(8,6,1,11,light);r(11,6,1,11,light);r(9,8,2,2,gold)}
      else{r(9,8,1,5,shadow);r(10,9,1,1,ink)}
  }
  if(cache.size>=96)cache.clear();
  const uri=c.toDataURL();cache.set(key,uri);return uri;
}

// Flat pixel colors from the face palette fill unoccupied layers.
function paperDoll(a,defs){
  const {c,ctx,r}=surface(64,80),g=a.gear;
  const skin=['#ffcf95','#ffcea1','#ffcd9d','#ffcb93','#d9996b','#efb181'][a.look];
  const color=slot=>g[slot]?dye(slot,g[slot],defs[g[slot]]):skin;
  const shirt=g.coat?color('coat'):g.body?color('body'):color('vest');
  const legs=g.legs?color('legs'):g.lining&&g.lining!=='shorts'?color('lining'):skin;
  const dark=tint(shirt,.66),light=tint(shirt,1.18);
  const boots=g.feet?color('feet'):skin;
  if(g.coat){
    r(14,43,36,23,ink);r(16,45,32,19,dark);r(18,47,28,17,tint(shirt,.48));
  }
  for(const x of [19,33]){
    r(x,54,12,19,ink);r(x+2,56,8,15,legs);r(x+2,56,2,12,tint(legs,1.23));
    r(x-1,66,14,10,ink);r(x+1,67,10,7,boots);r(x+2,71,5,2,tint(boots,1.48));
    if(g.feet){r(x+1,66,10,2,tint(boots,.67));r(x+6,66,3,2,gold)}
  }
  if(g.legs==='skirt'){
    r(17,55,30,10,ink);r(19,55,26,8,legs);
    for(let i=22;i<44;i+=5)r(i,56,2,7,tint(legs,.72));
  }
  r(13,40,38,17,ink);r(11,44,42,14,ink);r(15,41,34,14,shirt);
  r(13,46,38,8,shirt);r(18,39,28,19,ink);r(20,40,24,16,shirt);
  if(g.coat||g.body||g.vest){r(21,43,3,11,light);r(39,43,4,12,dark)}
  for(const x of [11,45]){
    r(x,53,8,9,ink);r(x+1,54,6,6,g.hands?color('hands'):skin);
    if(g.coat||g.body){r(x+1,52,6,2,dark);r(x+1,46,2,5,light)}else r(x+1,46,6,8,skin);
  }
  // Draw the hem after the torso, so a base layer remains readable on small screens.
  if(!g.legs&&(g.lining==='shorts'||!g.lining&&g.underwear)){
    const hem=g.lining?8:5;
    r(20,55,24,hem,g.lining?color('lining'):color('underwear'));
    r(20,55,24,1,ink);
  }
  if(g.ring)r(46,57,4,2,color('ring'));
  if(g.coat){
    r(27,40,10,17,ink);r(29,40,6,17,dark);
    r(25,42,2,12,light);r(37,42,2,12,light);
  }else if(g.body){
    r(31,41,2,13,dark);r(31,48,2,2,'#ffe0ab');
  }
  if(g.belt){r(19,52,26,6,ink);r(20,53,24,4,color('belt'));r(29,52,6,6,gold);r(31,54,2,2,ink)}
  if(g.neck){
    for(let i=0;i<4;i++)for(const x of [24+2*i,38-2*i])r(x,39+2*i,2,3,color('neck'));
    r(29,45,6,6,ink);r(30,46,4,4,'#68b6ad');r(30,46,2,2,'#d8fff3');
  }
  ctx.drawImage(character(a.look),0,0,24,18,8,5,48,36);
  if(g.head){
    const cap=color('head');
    r(16,1,32,16,ink);r(13,6,38,13,ink);r(18,3,28,12,cap);
    r(15,7,34,10,cap);r(19,4,23,2,tint(cap,1.36));r(15,12,34,4,tint(cap,.61));
    r(9,15,46,6,ink);r(11,16,42,3,cap);r(36,11,5,4,gold);
  }
  return c.toDataURL();
}
const rails=[
  ['head','coat','body','belt','legs','feet'],
  ['neck','hands','ring','vest','lining','underwear']
];
const compact={coat:'Outer top',body:'Top',legs:'Bottom',vest:'Base top',lining:'Base legs',underwear:'Briefs',ring:'Ring'};
export function wardrobe(a,defs,{esc,btn}){
  const rail=arr=>'<div class="rail">'+arr.map(slot=>{
    const id=a.gear[slot],item=defs[id],name=slots[slot];
    const label=name+' · '+(item?item.name+' — '+item.desc:'Empty');
    return '<button type="button" class="socket '+(item?'worn':'vacant')+'" data-slot="'+slot+
      '" data-do="entry:'+a.id+':clothes:'+slot+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+
      '<img alt="" src="'+itemSprite(slot,id,item)+'"><span><small>'+esc(compact[slot]||name)+'</small><b>'+esc(item?.name||'Empty')+'</b></span></button>';
  }).join('')+'</div>';
  const count=Object.keys(a.gear).length;
  return '<div class="wardrobe"><div class="dressTools"><h3>Wardrobe</h3><small>'+count+' / 12</small>'+
    btn('book:clothes',icon('BookOpen',17),'','Clothing catalog')+
    btn('lock:'+a.id+':clothes',icon(a.locked.clothes?'Lock':'LockOpen',16),a.locked.clothes?'active':'','Lock automatic updates')+
    btn('fill:'+a.id+':clothes',icon('WandSparkles',17)+' Fill','','Fill empty slots')+
    '</div><div class="fitting">'+rail(rails[0])+
    '<div class="mirror"><div class="crest"><i></i>'+icon('Diamond',12)+'<i></i></div>'+
    '<div class="plinth"><img alt="Outfit preview" src="'+paperDoll(a,defs)+'"></div>'+
    '<strong>'+esc(a.name)+'</strong><small>Outfit preview</small></div>'+rail(rails[1])+
    '</div><div class="garmentHint" aria-live="polite"></div></div>';
}
export function wireWardrobe(root,a,defs,esc){
  const info=root.querySelector('.garmentHint');
  const show=slot=>{
    const item=defs[a.gear[slot]],visible=visibleSlot(a,slot);
    info.innerHTML='<div><strong>'+esc(slots[slot])+' · '+esc(item?.name||'Empty')+'</strong>'+
      (item?'<small>'+icon(visible?'Eye':'EyeOff',14)+(visible?'Visible':'Covered')+'</small>':'')+
      '</div><small>'+esc(item?.desc||'Select this slot to equip an item.')+'</small>';
  };
  for(const button of root.querySelectorAll('[data-slot]')){
    button.onpointerenter=button.onfocus=()=>show(button.dataset.slot);
  }
  show(a.gear.coat?'coat':a.gear.body?'body':Object.keys(a.gear)[0]||'head');
}
