import {request} from './providers.js';
import {slots} from './world.js';

const descriptions={
  perks:'A personality or physical trait. Include "body" (boolean) and "levels" (an empty array or exactly five distinct English strings in increasing strength, I–V). Use five only when intensity is meaningful.',
  effects:'A temporary status effect. Include "duration" as an integer from 1 to 9999 in game turns.',
  clothes:'A single clothing item. Include "slot" using one exact key from the supplied slots.'
};
function clean(v,n){
  if(typeof v!=='string'||!v.trim())throw Error('The draft is incomplete. Try generating again.');
  return v.trim().slice(0,n);
}
export async function generateDefinition(config,kind,brief,signal){
  if(!Object.hasOwn(descriptions,kind))throw Error('Unknown catalog.');
  const system='Design one original RPG catalog entry in English from the supplied idea, which may be in any language. Return one JSON object only. Include "name" (up to 40 characters), "desc" (1–3 concrete sentences explaining the item or its influence in scenes), and "color" (#RRGGBB). Use plain text. Do not claim unimplemented game mechanics. '+descriptions[kind];
  const v=await request(config,system,{idea:clean(brief,1600),slots:kind==='clothes'?slots:undefined},signal);
  const item={name:clean(v.name,40),desc:clean(v.desc??v.description,4000),color:/^#[0-9a-f]{6}$/i.test(v.color)?v.color:'#eac37d'};
  if(kind==='perks'){
    const levels=v.levels??[];
    if(!Array.isArray(levels)||![0,5].includes(levels.length))throw Error('A leveled perk needs five tiers. Try again.');
    item.body=v.body===true;item.levels=levels.map(t=>clean(t,180));
  }else if(kind==='effects'){
    if(!Number.isInteger(v.duration)||v.duration<1||v.duration>9999)throw Error('Invalid effect duration. Try again.');
    item.duration=v.duration;
  }else{
    if(typeof v.slot!=='string'||!Object.hasOwn(slots,v.slot))throw Error('Unknown clothing slot. Try again.');
    item.slot=v.slot;
  }
  return item;
}
