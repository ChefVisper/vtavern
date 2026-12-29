import {SIZE,key,inBounds,tile,perceives} from './world.js';
import {bearings,inView,sideOf,facial} from './scene.js';

// Geometry is shared by map tint, prompt, memories and model validation.
// 0 hidden, 1 forward, 2 close. Distances use tile centres.
const fields=new WeakMap(),overlays=new WeakMap();
export function invalidateVision(s){
  fields.delete(s.edits[s.node]);
  overlays.delete(s.edits[s.node]);
}
const bounded=(n,lo,hi,base)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,Math.round(n))):base;
export function visionSettings(s){
  const o=s.options;
  return {mode:['all','classic','advanced'].includes(o.vision)?o.vision:'advanced',
    partitions:o.visionPartitions!==false,radius:bounded(o.visionRadius,0,8,2),range:bounded(o.visionRange,1,32,12),
    angle:bounded(o.visionAngle,15,180,100)};
}
// Traverse grid boundaries in segment order. A wall itself is visible.
// A ray exactly through a corner is blocked by two touching walls.
function clear(s,a,x,y,partitions){
  let i=a.x,j=a.y;
  const dx=Math.abs(x-i),dy=Math.abs(y-j),sx=Math.sign(x-i),sy=Math.sign(y-j);
  const wall=(u,v)=>{
    const obj=tile(s,u,v,a.node)?.obj;
    return obj==='wall'||partitions&&(obj==='door'||obj==='lamp');
  };
  let u=1,v=1;
  while(i!==x||j!==y){
    const delta=u*dy-v*dx;
    if(delta===0&&wall(i+sx,j)&&wall(i,j+sy))return false;
    if(delta<=0){i+=sx;u+=2}
    if(delta>=0){j+=sy;v+=2}
    if((i!==x||j!==y)&&wall(i,j))return false;
  }
  return true;
}
export function sightField(s,a){
  const settings=visionSettings(s),{mode,radius,range,angle,partitions}=settings;
  const edits=s.edits[a.node],sleep=a.effects?.some(e=>e.id==='sleep');
  const signature=[a.x,a.y,a.facing,mode,radius,range,angle,partitions,!!sleep].join('/');
  let cache=fields.get(edits);
  if(!cache)fields.set(edits,cache=new Map());
  if(cache.has(signature))return cache.get(signature);
  const data=new Uint8Array(SIZE*SIZE);
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  cache.set(signature,data);
  if(sleep)return data;
  if(mode==='all')return data.fill(1);
  const [fx,fy]=bearings[a.facing||'S'],threshold=Math.hypot(fx,fy)*Math.cos(angle*Math.PI/360);
  const limit=mode==='classic'?10:Math.max(radius,range);
  for(let dx=-limit;dx<=limit;dx++)for(let dy=-limit;dy<=limit;dy++){
    const x=a.x+dx,y=a.y+dy;
    if(!inBounds(x,y))continue;
    if(mode==='classic'){
      const point={x,y,node:a.node};
      if(inView(a,point)&&perceives(s,a,point,10))data[key(x,y)]=1;
      continue;
    }
    const close=Math.max(Math.abs(dx),Math.abs(dy))<=radius;
    const length=Math.hypot(dx,dy);
    if(!close&&(length>range||dx*fx+dy*fy+1e-8<length*threshold))continue;
    if(clear(s,a,x,y,partitions))data[key(x,y)]=close?2:1;
  }
  return data;
}
export function sees(s,a,b){
  return !!a&&!!b&&a.node===b.node&&inBounds(b.x,b.y)&&!!sightField(s,a)[key(b.x,b.y)];
}
export const seesFace=(s,a,b)=>s.options.vision==='all'||sideOf(b,a)!=='back';
export function seesGesture(s,a,b,text){
  return sees(s,a,b)&&(seesFace(s,a,b)||!facial(text));
}
export function visionMap(s,actors){
  if(actors.length===1)return sightField(s,actors[0]);
  const edits=s.edits[s.node],list=actors.map(a=>sightField(s,a)),last=overlays.get(edits);
  if(last?.list.length===list.length&&list.every((field,i)=>field===last.list[i]))return last.merged;
  const merged=new Uint8Array(SIZE*SIZE);
  for(const f of list){
    for(let i=0;i<f.length;i++)if(f[i]>merged[i])merged[i]=f[i];
  }
  overlays.set(edits,{list,merged});
  return merged;
}
