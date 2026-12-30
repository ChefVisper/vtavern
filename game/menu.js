import {drawTerrain,character,portrait,colors} from './art.js';
import {local,playerOf,nodes,newWorld} from './world.js';
import {icon} from './icons.js';

const terrainLabel={inn:'Tavern & village',home:'Furnished home',blank:'Open meadow'};
const date=new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
// A cropped view of the actual starting layout, painted only on menu changes.
function preview(canvas,s){
  const ctx=canvas.getContext('2d'),z=24,w=canvas.width,h=canvas.height;
  const p=playerOf(s),lights=[];
  const cx=Math.max(11,Math.min(53,p.x-3)),cy=Math.max(6,Math.min(58,p.y-1));
  const left=w/2-cx*z,top=h/2-cy*z;
  ctx.imageSmoothingEnabled=false;
  for(let x=0;x<64;x++)for(let y=0;y<64;y++){
    const i=left+x*z,j=top+y*z;
    if(i<w&&j<h&&i>=-z&&j>=-z)drawTerrain(ctx,s,x,y,s.node,i,j,z,lights);
  }
  ctx.fillStyle='#140f2244';ctx.fillRect(0,0,w,h);
  for(const [x,y,r] of lights){
    const g=ctx.createRadialGradient(x,y,0,x,y,z*r);
    g.addColorStop(0,'#ffbf6390');g.addColorStop(1,'#f28e3200');
    ctx.fillStyle=g;ctx.fillRect(x-r*z,y-r*z,2*r*z,2*r*z);
  }
  for(const a of local(s))ctx.drawImage(character(a.look,a,s.catalog.clothes),left+a.x*z-1,top+a.y*z-13,26,37);
}
export function menuContents(root,archive,selected,{esc,btn}){
  const worlds=archive.worlds(),active=worlds.find(w=>w.id===selected)||worlds[0];
  const design=active.unavailable?newWorld(active.id):archive.design(active.id),saves=archive.list(active.id),latest=saves[0];
  const count=nodes(design).length;
  const cards=worlds.map(w=>btn('world:'+w.id,
    '<span class="emblem">'+icon(w.base==='home'?'Castle':w.base==='inn'?'Beer':'Trees',22)+'</span><span><strong>'+esc(w.name)+
    '</strong><small>'+terrainLabel[w.base]+'</small></span>'+icon('ChevronRight',16),active.id===w.id?'selected':'')).join('');
  const heroes=design.order.slice(0,5).map(id=>'<img alt="" title="'+esc(design.people[id].name)+'" src="'+portrait(design.people[id].look,design.people[id],design.catalog.clothes)+'">').join('');
  const slots=saves.map((save,i)=>btn('loadGame:'+save.id,
    '<img class="avatar" style="--tone:'+colors[save.look]+'" alt="" src="'+portrait(save.look)+'">'+
    '<span><strong>'+esc(save.name)+(i===0?' <em>Latest</em>':'')+'</strong><small>Turn '+save.turn+' · '+esc(save.actor)+(save.updated?' · '+date.format(save.updated):'')+'</small></span>'+icon('ChevronRight',19),'slot')).join('');
  root.innerHTML='<div class="menuBox">'+
    '<div class="mast"><div class="logo"><img alt="" src="/game/mug.svg">vTavern</div>'+
    '<span>0.10.2</span>'+btn('menuSettings',icon('Settings',18)+' Settings')+'</div>'+
    (archive.unreadable.size?'<p role="status">Some local data could not be read. The original data has been left untouched.</p>':'')+
    '<div class="shelves"><div class="worldList"><div class="sectionTitle"><h2>Worlds</h2>'+
    btn('newWorld',icon('Plus',16)+' New world','outline')+'</div><div class="worldCards">'+cards+'</div></div>'+
    '<div class="detail"><div class="landscape"><canvas width="552" height="216"></canvas><div class="coverText">'+
    '<div class="overline">'+icon('MapPin',14)+' '+count+' region'+(count===1?'':'s')+' · '+design.order.length+' character'+(design.order.length===1?'':'s')+'</div>'+
    '<h1>'+esc(active.name)+'</h1><div class="heroCast">'+heroes+'</div>'+
    '<div class="startButtons">'+(latest?btn('loadGame:'+latest.id,icon('ArrowRight',18)+' Continue','primary continueGame'):'')+
    btn('startGame',icon('Plus',17)+' New game',latest?'outline':'primary')+'</div></div></div>'+
    '<div class="designBar">'+btn('design:build',icon('Hammer',17)+' Build')+
    btn('design:characters',icon('Users',17)+' Characters')+btn('design:catalog',icon('BookOpen',17)+' Catalog')+btn('design:story',icon('NotebookText',17)+' Story')+'</div>'+
    '<small class="designHelp">World edits apply to new games. Existing saves stay separate.</small>'+
    '<div class="sectionTitle"><h2>Saved games</h2><small>'+saves.length+' local</small></div><div class="slotList">'+
    (slots||'<div class="emptySave">'+icon('BookMarked',22)+'<span>Start a new game to create your first save.</span></div>')+
    '</div></div></div></div>';
  if(active.unavailable){
    for(const b of root.querySelectorAll('[data-do^="design:"],[data-do=startGame],[data-do=menuSettings]'))b.disabled=true;
  }
  preview(root.querySelector('canvas'),design);
  root.querySelector('.selected').scrollIntoView({block:'nearest',inline:'nearest'});
  return active.id;
}
