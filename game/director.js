import {placeRule,itemRule,structureRule,blockRule} from './prompt.js';
// Device-wide V2 preferences. Character state lives only in the active save.
export const prefKey='vtavern:director:2';
export const axes={
  extraversion:['Prefer solitude','Seek company'],confidence:['Second-guess yourself','Act decisively'],
  empathy:['Prioritize your interests','Notice and respond to distress'],impulsiveness:['Think before acting','Act on impulse'],
  honesty:['Conceal inconvenient truths','Be candid'],curiosity:['Avoid distractions','Investigate mysteries'],
  patience:['Lose patience easily','Give people time'],talkativeness:['Speak sparingly','Enjoy long conversations']
};
export const rates={hunger:9,thirst:12,fatigue:6,hygiene:5,loneliness:6,boredom:7,bladder:8,discomfort:4,stress:3,privacy:5};
export const kinds=['episode','knowledge','belief','secret','rumor','promise','suspicion'];
export const modules={
  main:['Main prompt','Live your own life. Accept, refuse, initiate, change course or stay silent as the situation warrants.'],
  identity:['Character card','Stay in character. Use the voice examples without repeating them.'],
  dna:['Personality DNA','Use these tendencies as biases, never as absolute rules.'],
  style:['Writing style','Use concrete physical detail. Vary gestures and avoid filling quiet moments with dialogue.'],
  world:['World & author notes','Respect the setting and current scene direction.'],
  location:['Location & zones',placeRule],
  vision:['Visual context','Use only visible objects and people. Respect faceVisible and covered clothing.'],
  items:['Items & furniture',itemRule],
  blocks:['Ground blocks',blockRule],
  structures:['Structure blocks',structureRule],
  hearing:['Audible context','A voice implies no visible gesture or exact location.'],
  relations:['Relationships','Treat each person differently. Mixed feelings can coexist.'],
  history:['Recent observations','React to the newest change. Avoid repeating recent beats.'],
  memory:['Long-term memory','Distinguish witnessed events from opinions and hearsay. Keep private information private unless deliberately disclosing it.'],
  intentions:['Intentions','Pursue a concrete goal. Reconsider it when interrupted.'],
  needs:['Needs','High values signal discomfort. Weigh them against your priorities.'],
  routines:['Daily routine','Follow the schedule when convenient. You can defer it.'],
  inventory:['Inventory','Respect ownership. You can only exchange items within reach.'],
  weather:['Weather','Let the conditions affect behavior when relevant.'],
  activity:['Activity details','Respect ongoing activities, physical limits and interruptions.'],
  thoughts:['Private monologue','Write at most one short fictional first-person thought, separate from observable behavior.'],
  actions:['Action guidance','Choose a useful physical command when accepting a request. Do not claim success in advance.']
};
// Leave room for the 22 custom blocks supported before map layers were added.
export const blockLimit=Object.keys(modules).length+22;
export const switches={
  aiOnWait:'AI on empty End Turn',
  gossip:'Spoken rumors',climateEffects:'Weather discomfort',inspector:'AI Inspector',initiative:'Independent initiative',autopilot:'Local routine actions',
  staged:'Multi-turn cooking',mood:'Mood changes',bonds:'AI bond updates',effects:'AI status suggestions',
  modifiers:'Trait & mood modifiers',journal:'New AI memories',pinned:'Pinned facts',
  ...Object.fromEntries(kinds.map(k=>[k,k[0].toUpperCase()+k.slice(1)+' memories'])),
  ...Object.fromEntries(Object.keys(rates).map(k=>[k,k[0].toUpperCase()+k.slice(1)]))
};
export const limits={
  calls:['Responses / turn',1,128,1],background:['Background / turn',0,128,1],parallel:['Simultaneous requests',1,8,1],
  interval:['Idle decision every N turns',1,100,4],input:['Input / request',256,1000000,5500],
  output:['Output / request',1,1000000,768],round:['Total tokens / turn',0,10000000,0],
  recall:['Memory tokens',0,100000,650],historySize:['History tokens',0,100000,850],
  speed:['Needs speed (%)',0,1000,100],threshold:['Needs threshold',1,100,60],
  realism:['Realism',0,100,60],detail:['Detail',0,100,50],speech:['Dialogue',0,100,45],drive:['Initiative',0,100,50]
};
export const clamp=(n,min=0,max=100,base=50)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):base;
export const clean=(str,n=200)=>typeof str==='string'?str.trim().slice(0,n):'';
export function settings(raw={}){
  const c={version:raw?.version===2?2:1,mode:['full','economy'].includes(raw?.mode)?raw.mode:'hybrid',
    climate:['clear','rain','storm','snow','fog'].includes(raw?.climate)?raw.climate:'auto',
    blocks:[],flags:{},rates:{}};
  for(const [k,[,min,max,value]] of Object.entries(limits))c[k]=clamp(Math.round(raw?.[k]??value),min,max,value);
  for(const k of Object.keys(switches))c.flags[k]=raw?.flags?.[k]??!['autopilot','staged','climateEffects'].includes(k);
  for(const k in rates)c.rates[k]=clamp(raw?.rates?.[k],0,100,rates[k]);
  const seen=new Set();
  for(const b of [...(Array.isArray(raw?.blocks)?raw.blocks.slice(0,blockLimit):[]),...Object.keys(modules).map(id=>({id}))]){
    const id=b?.id,custom=/^custom\d+$/.test(id);
    if(seen.has(id)||!custom&&!Object.hasOwn(modules,id))continue;
    seen.add(id);
    c.blocks.push({id,on:b.on!==false,text:typeof b.text==='string'?b.text.slice(0,4000):modules[id]?.[1]||'',
      label:custom?clean(b.label,48)||'Custom':modules[id][0]});
  }
  c.on=Object.fromEntries(c.blocks.map(b=>[b.id,b.on]));
  return c;
}
export function preset(name){
  const c=settings({version:2});
  if(name==='casual'){
    Object.assign(c,{realism:15,detail:30,speech:70,mode:'economy'});
    for(const b of c.blocks)if(['weather','needs','routines','inventory','thoughts'].includes(b.id))b.on=false;
  }else if(name==='novel')Object.assign(c,{detail:90,output:1024,speech:55,realism:45});
  else if(name==='simulation'){
    Object.assign(c,{realism:95,detail:60,drive:85,interval:2});
    c.flags.autopilot=c.flags.staged=true;
  }else if(name==='fast')Object.assign(c,{mode:'economy',input:3300,output:384,recall:280,historySize:430,detail:20});
  return settings(c);
}
export function personality(a,c,values={}){
  const out=[];
  for(const [key,pair] of Object.entries(axes)){
    if(a.life?.disabled?.[key])continue;
    let n=clamp(baseDNA(a,key));
    if(c.flags.modifiers){
      for(const p of a.perks){
        if(p.mode==='Resisted')continue;
        const delta={kind:{empathy:10},hot:{patience:-10},quiet:{talkativeness:-10},gambler:{impulsiveness:10}}[p.id]?.[key];
        if(delta)n+=delta*p.tier;
      }
      if(key==='patience'&&/irritat|angry|upset/i.test(a.mood))n-=25;
      if(key==='confidence'&&a.effects.some(e=>e.id==='drunk'))n+=25;
      if(key==='talkativeness'&&a.effects.some(e=>e.id==='tired'))n-=25;
    }
    values[key]=n=clamp(n);
    if(Math.abs(n-50)>=15)out.push((Math.abs(n-50)>=35?'Strongly: ':'')+pair[Number(n>50)]);
  }
  return out;
}
export function baseDNA(a,key){
  return a.life?.dna?.[key]??({alice:{curiosity:82,empathy:85,talkativeness:28},katie:{extraversion:82,impulsiveness:78,patience:28}}[a.id]?.[key]??50);
}
