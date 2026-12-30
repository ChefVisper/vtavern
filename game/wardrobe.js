import {itemSprite,paperDoll} from './actors.js';
export {itemSprite};
import {visibleSlot} from './appearance.js';
import {slots} from './world.js';
import {icon} from './icons.js';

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
