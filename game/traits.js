// Definitions can travel between stories. Scores, switches and directed
// relationships always belong to one actor in one story.
import {clamp} from './director.js';
export const traitKinds=['needs','dna','feelings'];
const bucket=(a,kind,target)=>kind==='feelings'?a.life?.feelings?.[target]:a.life?.[kind];
const switchKey=(id,target)=>target?id+':'+target:id;
export function traitRows(s,a,kind,target,all=false){
  const rows=[];
  for(const [id,d] of Object.entries(s.catalog[kind]||{})){
    const enabled=!a.life?.disabled?.[switchKey(id,target)];
    if(enabled||all)rows.push({id,d,enabled,value:bucket(a,kind,target)?.[id]??d.initial});
  }
  return rows;
}
export function setTrait(a,kind,id,value,target,enabled=true){
  const life=a.life??={};
  const scores=kind==='feelings'?((life.feelings??={})[target]??={}):(life[kind]??={});
  scores[id]=clamp(value);
  const key=switchKey(id,target);
  if(!enabled)(life.disabled??={})[key]=true;
  else if(life.disabled)delete life.disabled[key];
}
export const meaning=d=>d.desc+' (0: '+d.low+', 100: '+d.high+')';
export function shiftCustom(s,a,kind,delta,target){
  let applied=false;
  if(delta)for(const {id,d,value} of traitRows(s,a,kind,target)){
    const n=delta[d.name];
    if(!Number.isInteger(n)||!n)continue;
    const next=clamp(value+clamp(n,-5,5));
    if(next!==value){setTrait(a,kind,id,next,target);applied=true}
  }
  return applied;
}
