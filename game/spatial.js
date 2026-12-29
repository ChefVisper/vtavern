import {locationName,nodes,SIZE,tile,key,inBounds,doorSides} from './world.js';
import {boundary,threshold,zoneAt} from './rooms.js';
import {sightField} from './vision.js';
import {objectActions} from './objects.js';
import {bearings} from './scene.js';
import {seats} from './house.js';

// A route may continue to the centre after entering the correct room.
// Membership always comes from the occupied tile, never from the route.
export function whereabouts(s,a,c){
  if(c&&!c.on.location)return {};
  const place=locationName(s,a);
  const here={region:nodes(s)[a.node].name,place,position:[a.x,a.y]};
  if(threshold(tile(s,a.x,a.y,a.node)?.obj))here.doorway=doorSides(s,a);
  if(a.plan?.room&&(!c||c.on.activity)){
    const destination=a.plan.room;
    here.travel={destination,insideDestination:zoneAt(s,a)?.name===destination};
  }
  return here;
}

function ground(s,a,field){
  const result={underfoot:tile(s,a.x,a.y,a.node).terrain};
  for(const [dir,[dx,dy]] of Object.entries(bearings)){
    const x=a.x+dx,y=a.y+dy;
    if(!inBounds(x,y)||!field[key(x,y)])continue;
    const t=tile(s,x,y,a.node);
    if(!boundary(t.obj)&&t.terrain!==result.underfoot)result[dir]=t.terrain;
  }
  return result;
}

// Use the same sight mask as the map. For Live writing as another actor
// intersect both views. Neither observer can grant the other extra sight.
export function surroundings(s,a,c,observer=a){
  const view={objects:[]};
  if(c&&!c.on.vision)return view;
  const items=!c||c.on.items,structures=!c||c.on.structures;
  const field=sightField(s,a),limit=observer===a?null:sightField(s,observer);
  if((!c||c.on.blocks)&&field[key(a.x,a.y)]&&!limit)view.blocks=ground(s,a,field);
  if(!items&&!structures)return view;
  const candidates=[];
  for(let index=0;index<field.length;index++){
    if(!field[index]||limit&&!limit[index])continue;
    const x=index%SIZE,y=Math.floor(index/SIZE),t=tile(s,x,y,a.node),kind=t.obj;
    if(!kind||(boundary(kind)?!structures:!items))continue;
    const distance=Math.abs(x-a.x)+Math.abs(y-a.y);
    // Keep passive map detail local, even with Everything enabled.
    const verbs=objectActions(t).map(([id])=>id).filter(id=>!['cross','eat','sit'].includes(id));
    if(c&&kind==='toilet')verbs.push('toilet');
    const useful=verbs.length||seats.includes(kind)||kind==='table';
    if(!useful&&distance>6)continue;
    const priority=distance+(useful?0:4);
    candidates.push({x,y,t,distance,verbs,priority});
  }
  candidates.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
  for(const {x,y,t,distance,verbs} of candidates.slice(0,c?24:48)){
    const kind=t.obj,point={x,y,node:a.node};
    const item={kind,ref:x+','+y,distance};
    if(t.off)item.off=true;
    if(verbs.length)item.verbs=verbs;
    if(verbs.length||!boundary(kind))
      item.inReach=kind==='bed'||seats.includes(kind)?distance===0:distance===1;
    if(threshold(kind)){
      item.state=kind==='open'?'open':'closed';
      if(!c||c.on.location)item.connects=doorSides(s,point);
    }else if(!boundary(kind)&&(!c||c.on.location))item.place=locationName(s,point);
    view.objects.push(item);
  }
  return view;
}
