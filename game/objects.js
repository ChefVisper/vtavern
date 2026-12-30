import {clock} from './scene.js';
import {objects,tile,paint,record,occupant,distance,playerOf,key} from './world.js';
import {seats} from './house.js';
export function objectActions(t){
  if(!t?.obj)return [];
  if(seats.includes(t.obj))return [['sit','Sit']];
  switch(t.obj){
    case 'open':return [['close','Close door'],['cross','Walk through']];
    case 'door':return [['open','Open door'],['cross','Walk through']];
    case 'table':return [['eat','Sit and eat']];
    case 'bed':return [['rest','Lie down']];
    case 'shower':case 'sink':case 'bath':return [['wash','Wash']];
    case 'well':case 'fridge':case 'bar':return [['drink','Get a drink']];
    case 'lamp':case 'light':case 'hearth':case 'fire':case 'tv':
      return [[t.off?'on':'off',t.off?'Switch on':'Switch off']];
    case 'mirror':return [['check','Check appearance']];
    case 'desk':return [['write','Write a note']];
    case 'plant':case 'flowers':return [['tend','Tend plants']];
    case 'oven':return [['cook','Cook a meal']];
    case 'clock':return [['time','Check time']];
    case 'shelf':return [['read','Read a book']];
    default:return [];
  }
}
export function interact(s,a,plan){
  const t=tile(s,plan.x,plan.y);
  if(distance(a,plan)!==(plan.verb==='rest'?0:1)||!objectActions(t).some(([id])=>id===plan.verb))return false;
  const verb=plan.verb;
  if(verb==='open'||verb==='close'){
    if(occupant(s,plan.x,plan.y)||!paint(s,plan.x,plan.y,verb==='open'?'open':'door'))return false;
  }else if(verb==='off'||verb==='on'){
    s.edits[s.node][key(plan.x,plan.y)]={...t,off:verb==='off'};
  }else if(verb==='rest'||verb==='wash'){
    if(verb==='rest'){a.seated=false;a.lying=true}
    a.effects=a.effects.filter(e=>e.infinite||e.id!==(verb==='rest'?'tired':'wet'));
    a.mood=verb==='rest'?'Rested':'Refreshed';
  }else if(verb==='drink')a.mood='Refreshed';
  else if(verb==='read')a.mood='Absorbed';
  else if(verb==='tend')a.mood='Calm';
  else if(verb==='cook')a.mood='Content';
  const item=objects[t.obj].toLowerCase();
  const words={open:'opens the door.',close:'closes the door.',off:'switches off the '+item+'.',on:'switches on the '+item+'.',
    rest:'lies down on the bed.',check:'checks the mirror.',write:'writes a note at the desk.',tend:'tends the plants.',cook:'prepares a meal at the stove.',time:'checks the clock. It reads '+clock(s).time+'.',wash:'washes up.',drink:'gets a drink.',read:'leafs through a book.'};
  record(s,a,words[verb],'act');return true;
}
