import {direction} from './scene.js';
import {dirs,inBounds,SIZE,key,local,tile,distance,occupant} from './world.js';
import {seats} from './house.js';
import {zones} from './rooms.js';

const directions=[...dirs,[1,1],[-1,1],[-1,-1],[1,-1]];
const passable=['','open','door','bed',...seats];
export const walkable=(s,x,y,a,n=s.node)=>passable.includes(tile(s,x,y,n)?.obj);
const flank=(s,x,y)=>['','open'].includes(tile(s,x,y)?.obj);
export function canStep(s,x,y,dx,dy){
  return walkable(s,x+dx,y+dy)&&(!dx||!dy||flank(s,x+dx,y)&&flank(s,x,y+dy));
}
// Uniform eight-direction movement. No diagonal cuts across blocked corners.
// Prefer an unoccupied route, then permit a swap in narrow passages.
export function route(s,a,goal,limit=SIZE*SIZE,allowSwap=true){
  const source=key(a.x,a.y);
  const occupied=new Set(local(s).filter(b=>b!==a).map(b=>key(b.x,b.y)));
  for(const avoid of allowSwap?[true,false]:[true]){
    const prev=new Int32Array(SIZE*SIZE).fill(-1),queue=[source];
    prev[source]=source;
    for(let i=0;i<queue.length&&i<limit;i++){
      const k=queue[i],x=k%SIZE,y=k>>6;
      if(goal({x,y})){
        const path=[];
        for(let j=k;j!==source;j=prev[j])path.push({x:j%SIZE,y:j>>6});
        return path.reverse();
      }
      if(k!==source&&(seats.includes(tile(s,x,y).obj)||tile(s,x,y).obj==='bed'))continue;
      for(const [dx,dy] of directions){
        const nx=x+dx,ny=y+dy,j=key(nx,ny);
        if(!inBounds(nx,ny)||prev[j]!==-1||avoid&&occupied.has(j)||!canStep(s,x,y,dx,dy))continue;
        prev[j]=k;queue.push(j);
      }
    }
    if(!occupied.size)break;
  }
  return null;
}
export function pathTo(s,a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))===1&&canStep(s,a.x,a.y,dx,dy))return [{x:b.x,y:b.y}];
  return route(s,a,q=>q.x===b.x&&q.y===b.y);
}
export function roomPath(s,a,name){
  const room=zones(s).find(z=>z.name===name);
  if(!room)return null;
  const occupied=new Set(local(s).filter(b=>b!==a).map(b=>key(b.x,b.y)));
  const scores=new Map();
  for(const k of room.tiles){
    const x=k%SIZE,y=k>>6;
    if(tile(s,x,y).obj)continue;
    const door=dirs.some(([dx,dy])=>['door','open'].includes(tile(s,x+dx,y+dy)?.obj));
    scores.set(k,(x-room.cx)**2+(y-room.cy)**2+(door?4000:0)+(occupied.has(k)?10000:0));
  }
  if(!scores.size)return null;
  let best,score=Infinity,minimum=Infinity;
  for(const value of scores.values())minimum=Math.min(minimum,value);
  // A center tile might be sealed off by a later build. Choose the best
  // reachable alternative in one search rather than retrying every tile.
  route(s,a,q=>{
    const cost=scores.get(key(q.x,q.y));
    if(cost<score){best=q;score=cost}
    return score===minimum;
  });
  return best?pathTo(s,a,best):null;
}
export function swapStep(s,a,q){
  const other=occupant(s,q.x,q.y);
  if(other&&other!==a){
    Object.assign(other,{facing:direction(other,a),x:a.x,y:a.y,seated:false,lying:false});
  }
  Object.assign(a,{facing:direction(a,q),x:q.x,y:q.y,seated:false,lying:false});
}
export function interactionPath(s,a,plan){
  const obj=tile(s,plan.x,plan.y)?.obj;
  if(!obj||obj!==plan.object)return null;
  if(obj==='bed'&&plan.verb==='rest'){
    const other=occupant(s,plan.x,plan.y);
    return other&&other!==a?null:pathTo(s,a,plan);
  }
  return route(s,a,q=>distance(q,plan)===1&&!seats.includes(tile(s,q.x,q.y).obj));
}
