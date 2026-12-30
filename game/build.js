import {boundary} from './rooms.js';
import {SIZE,floors,objects,key,inBounds,tile,applyTiles,local} from './world.js';

// A footprint is authored once, around the tile under the pointer. All
// parts keep normal object IDs so navigation and interactions use real tiles.
const shapes={
  one:['1 × 1',1,1],pair:['2 × 1',2,1],row:['3 × 1',3,1],long:['5 × 1',5,1],
  square:['2 × 2',2,2],large:['3 × 2',3,2],patch:['3 × 3',3,3],corner:['L · 4',3,2]
};
const sizes={
  wall:['row','long','corner'],hedge:['row','long','corner'],rail:['row','long','corner'],
  sofa:['pair','row','corner'],bench:['pair','row'],bed:['pair','square'],bath:['pair'],
  table:['pair','row','square','large'],counter:['pair','row','corner'],bar:['pair','row','long','corner'],
  shelf:['pair','row'],dresser:['pair'],cupboard:['pair','row'],stall:['pair','row']
};
export function footprints(brush){
  const more=floors.includes(brush)?['row','square','large','patch']:sizes[brush]||[];
  return ['one',...more].map(id=>[id,shapes[id][0]]);
}
export function layout(shape,turns=0){
  const [,w,h]=shapes[shape],cells=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(shape==='corner'&&y&&x)continue;
    let dx=x,dy=y;
    for(let i=0;i<(turns&3);i++)[dx,dy]=[dy,-dx];
    cells.push({dx,dy});
  }
  return cells;
}
export function blueprint(s,x,y,brush,shape='one',rotation=0){
  if(!Number.isInteger(x)||!Number.isInteger(y)||brush!=='erase'&&!Object.hasOwn(objects,brush)||
     !footprints(brush).some(([id])=>id===shape))throw Error('Unknown building piece.');
  const at=tile(s,x,y),floor=floors.includes(brush),erase=brush==='erase';
  const cells=erase&&Array.isArray(at?.parts)?at.parts.map(k=>({x:k%SIZE,y:Math.floor(k/SIZE)})):
    layout(shape,rotation).map(({dx,dy})=>({x:x+dx,y:y+dy}));
  const taken=new Set(local(s).map(a=>key(a.x,a.y)));
  const group=cells.length>1&&!erase&&!floor&&!boundary(brush)&&brush!=='hedge';
  const parts=group?cells.map(q=>key(q.x,q.y)):undefined;
  let error='';
  const changes=new Map();
  for(const q of cells){
    const k=key(q.x,q.y),old=tile(s,q.x,q.y);
    if(!old){error='Outside map';continue}
    if(taken.has(k))error='Character in the way';
    else if(erase){
      if(!old.obj)error='Nothing to erase';
      if(at?.parts&&(!old.parts||old.parts[0]!==at.parts[0]||old.obj!==at.obj))error='Piece has changed';
    }else if(!floor&&old.obj&&!(boundary(brush)&&boundary(old.obj)&&old.obj!==brush))
      error='Tile occupied';
    const next=floor?{...old,terrain:brush}:{terrain:old.terrain,obj:erase?'':brush};
    if(group)next.parts=parts;
    changes.set(k,next);
  }
  const lookup=(s,u,v,node)=>node===s.node&&inBounds(u,v)&&changes.has(key(u,v))?changes.get(key(u,v)):tile(s,u,v,node);
  return {cells,error,lookup,changes};
}
export function construct(s,x,y,brush,shape,rotation){
  // Always recheck the entire footprint after a pan, rotation or undo.
  const plan=blueprint(s,x,y,brush,shape,rotation);
  if(!plan.error)applyTiles(s,plan.changes);
  return plan;
}
