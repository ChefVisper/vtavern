import {cleanAction} from './actions.js';
import {request} from './providers.js';
import {slots} from './world.js';

const descriptions={
  actions:'A self or shared action. Set self true for a solo activity. Include duration (instant or continuous), minDistance and maxDistance for shared actions (inclusive whole tiles, minDistance >= 0, maxDistance >= 1 and >= minDistance), and aliases as a comma-separated string of short English or Turkish triggers.',
  perks:'A personality or physical trait. Include "body" (boolean) and "levels" (an empty array or exactly five distinct English strings in increasing strength, I–V). Use five only when intensity is meaningful.',
  effects:'A status effect. Include "duration" as an integer from 1 to 9999 in game turns. Set "infinite" to true only if the user asks for a lasting effect with no expiry. duration then sets the timer if switched back.',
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
  if(kind==='actions')return cleanAction({...item,self:v.self===true,duration:v.duration,minDistance:v.minDistance,maxDistance:v.maxDistance,range:v.range,aliases:v.aliases});
  if(kind==='perks'){
    const levels=v.levels??[];
    if(!Array.isArray(levels)||![0,5].includes(levels.length))throw Error('A leveled perk needs five tiers. Try again.');
    item.body=v.body===true;item.levels=levels.map(t=>clean(t,180));
  }else if(kind==='effects'){
    if(v.infinite===true){
      item.infinite=true;
      v.duration??=4;
    }
    if(!Number.isInteger(v.duration)||v.duration<1||v.duration>9999)throw Error('Invalid effect duration. Try again.');
    item.duration=v.duration;
  }else{
    if(typeof v.slot!=='string'||!Object.hasOwn(slots,v.slot))throw Error('Unknown clothing slot. Try again.');
    item.slot=v.slot;
  }
  return item;
}

export async function generateCharacter(config,brief,signal){
  const system='Create one original RPG character in English, based on the idea in the input. Return just a JSON object with name (up to 24 characters), raw (a concise paragraph about personality, backstory and voice), goal (a concrete immediate goal), and mood (a short label).';
  const v=await request(config,system,{idea:clean(brief,1600)},signal);
  return {name:clean(v.name,24),raw:clean(v.raw,3000),goal:clean(v.goal,180),mood:clean(v.mood,40)};
}
