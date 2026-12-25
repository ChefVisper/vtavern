import {SIZE,tile,key,inBounds,dirs,perceives} from './world.js';

// Integer attenuation makes a bounded priority queue sufficient. Costs are
// symmetric across the edge so the same field serves hearing and the overlay.
const ceiling=24;
const cache=new WeakMap();
const loss={wall:17,window:14,lamp:17,door:14,shelf:3,fridge:3,cupboard:3,hedge:2,dresser:2};
export function invalidateSound(s){
  cache.delete(s.edits[s.node]);overlays.delete(s.edits[s.node]);
}
export function soundField(s,listener){
  const edits=s.edits[listener.node],origin=key(listener.x,listener.y);
  let fields=cache.get(edits);
  if(!fields){fields=new Map();cache.set(edits,fields)}
  if(fields.has(origin))return fields.get(origin);
  const cost=new Uint8Array(SIZE*SIZE).fill(ceiling);
  const buckets=Array.from({length:ceiling},()=>[]);
  const damp=(x,y)=>loss[tile(s,x,y,listener.node).obj]||0;
  cost[origin]=0;buckets[0].push(origin);
  for(let d=0;d<ceiling;d++)for(const k of buckets[d]){
    if(cost[k]!==d)continue;
    const x=k%SIZE,y=k>>6,here=damp(x,y);
    for(const [dx,dy] of dirs){
      const nx=x+dx,ny=y+dy,j=key(nx,ny);
      if(!inBounds(nx,ny)||cost[j]<=d+1)continue;
      const next=d+1+Math.ceil((here+damp(nx,ny))/2);
      if(next<cost[j]){cost[j]=next;buckets[next].push(j)}
    }
  }
  if(fields.size>=16)fields.delete(fields.keys().next().value);
  fields.set(origin,cost);return cost;
}
export function probability(cost){
  return cost<=5?1:cost>=ceiling?0:(ceiling-cost)/(ceiling-5);
}
export function chance(s,listener,source){
  if(listener===source)return 1;
  if(s.options.hearing==='all')return 1;
  if(listener.node!==source.node||listener.effects.some(e=>e.id==='sleep'))return 0;
  if(s.options.hearing!=='flow')return Number(perceives(s,listener,source,9));
  return probability(soundField(s,listener)[key(source.x,source.y)]);
}
export function hearingColor(p){
  if(!p)return 'rgba(8,20,80,.74)';
  if(p===1)return 'rgba(38,221,111,.45)';
  return 'hsla('+Math.round(p*125)+',92%,55%,.48)';
}
// Render one precomputed field per distinct listener configuration. This
// avoids recalculating a flood for every pixel while panning a crowded map.
const overlays=new WeakMap();
export function hearingMap(s,ears){
  const edits=s.edits[s.node];
  const signature=s.options.hearing+':'+ears.map(a=>key(a.x,a.y)+(a.effects.some(e=>e.id==='sleep')?'z':'')).join(',');
  const previous=overlays.get(edits);
  if(previous?.signature===signature)return previous.colors;
  const best=new Float32Array(SIZE*SIZE);
  for(const listener of ears){
    if(s.options.hearing==='all'){best.fill(1);break}
    if(listener.effects.some(e=>e.id==='sleep'))continue;
    if(s.options.hearing==='flow'){
      const costs=soundField(s,listener);
      for(let i=0;i<best.length;i++)best[i]=Math.max(best[i],probability(costs[i]));
    }else{
      for(let y=listener.y-9;y<=listener.y+9;y++)for(let x=listener.x-9;x<=listener.x+9;x++){
        if(inBounds(x,y)&&perceives(s,listener,{x,y,node:s.node},9))best[key(x,y)]=1;
      }
    }
  }
  const colors=Array.from(best,hearingColor);
  overlays.set(edits,{signature,colors});
  return colors;
}
