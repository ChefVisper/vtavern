import {playerResponse} from './writing.js';
import {traitRows,meaning} from './traits.js';
import {narrator,fixNarration,godKnowledge,restrictBeat,eventText,pendingActions,factText} from './perspective.js';
import {deliveredRequest} from './schedule.js';
import {proposal,sceneV2} from './life.js';
import {sees,seesFace,sightField,visionSettings} from './vision.js';
import {bearings,clock,direction,identity,mainId,sideOf} from './scene.js';
import {matchAction,namedAction,temporaryAction} from './actions.js';
import {activityList,activityState,actionName,interruption} from './interactions.js';
import {local,SIZE,tile,relation,dimensions,locationName,distance} from './world.js';
import {zones,invitation} from './rooms.js';
import {remaining,addEffect} from './engine.js';
import {objectActions} from './objects.js';
import {rules} from './prompt.js';
import {recall,modelReply} from './roleplay.js';
import {outfit,socialCues,clothingLore} from './appearance.js';
import {request} from './providers.js';
export {defaults,endpoint} from './providers.js';

const short=(v,n=260)=>typeof v==='string'?v.trim().slice(0,n):'';
function biography(s,a){
  if(!a.include)return;
  return {id:a.id,name:identity(s,a),age:a.age,heightCm:a.height,weightKg:a.weight,
    description:short(a.raw,6000),personality:short(a.personality,1200),mannerisms:short(a.mannerisms,1200),exampleDialogue:short(a.example,1200)};
}
function card(s,a,lore=false){
  const c=s.catalog;
  return {id:a.id,name:identity(s,a),age:a.age,height:a.height,weight:a.weight,mood:a.mood,facing:a.facing,lying:!!a.lying,
    goal:a.goal,motivation:a.motivation,characterDescription:biography(s,a),
    traits:a.perks.map(p=>{
      const def=c.perks[p.id];
      return {trait:def.name,meaning:def.desc,level:def.levels[p.tier-1],mode:p.mode};
    }),
    conditions:a.effects.map(e=>({meaning:c.effects[e.id].desc,remaining:e.left})),
    outfit:lore?clothingLore(s,a,true):outfit(s,a,true)};
}
function feelings(s,a,id,c){
  const scores=relation(a,id);
  const active=dimensions.map((key,i)=>c&&a.life?.disabled?.[key+':'+id]?undefined:scores[i]);
  const attitude=Object.fromEntries(dimensions.flatMap((k,i)=>active[i]==null?[]:[[k,active[i]]]));
  if(c)for(const {d,value} of traitRows(s,a,'feelings',id))attitude[d.name]=value;
  return {attitude,disposition:socialCues(active)};
}
export function perception(s,a,asked,check,director){
  const c=director?.version===2?director:null;
  const see=!c||c.on.vision,hear=!c||c.on.hearing,lore=s.options.clothing&&(!c||c.on.identity);
  const visible=!see?[]:local(s).filter(b=>a!==b&&sees(s,a,b));
  const nearby=visible.map(b=>({
    id:b.id,name:identity(s,b),x:b.x,y:b.y,distance:distance(a,b),sitting:b.seated,lying:!!b.lying,
    facing:b.facing,sideSeen:sideOf(b,a),faceVisible:seesFace(s,a,b),
    characterDescription:b.publicCard&&(!c||c.on.identity)?biography(s,b):undefined,
    ...(c&&!c.on.relations?{}:feelings(s,a,b.id,c)),
    visible:b.perks.filter(p=>s.catalog.perks[p.id].body).map(p=>s.catalog.perks[p.id].name),
    clothing:lore?clothingLore(s,b):outfit(s,b)
  }));
  const field=see?sightField(s,a):[],seen=[],vision=visionSettings(s);
  for(let index=0;index<field.length;index++){
    if(!field[index])continue;
    const x=index%SIZE,y=Math.floor(index/SIZE),t=tile(s,x,y,a.node),obj=t?.obj;
    if(!obj)continue;
    const verbs=objectActions(t).map(([id])=>id).filter(id=>!['cross','eat','sit'].includes(id));
    if(c&&obj==='toilet')verbs.push('toilet');
    if(c&&!verbs.length&&!['chair','table','sofa','bed'].includes(obj))continue;
    const entry={kind:obj,off:t.off||undefined,ref:x+','+y,verbs:verbs.length?verbs:undefined};
    if(c)entry.distance=Math.abs(x-a.x)+Math.abs(y-a.y);
    seen.push(entry);
  }
  // Everything can cover 4096 tiles. Prioritize nearby usable fixtures in the prompt.
  if(c){
    if(seen.length>24){seen.sort((u,v)=>u.distance-v.distance);seen.length=24}
    for(const o of seen)delete o.distance;
  }else if(seen.length>96){
    const score=o=>{
      const [x,y]=o.ref.split(',').map(Number);
      return Math.hypot(x-a.x,y-a.y)+(o.verbs||['chair','table','sofa'].includes(o.kind)?0:10);
    };
    seen.sort((u,v)=>score(u)-score(v));seen.length=96;
  }
  // Event IDs exist for editing. Send the combined text just once.
  const pending=deliveredRequest(s,a,c);
  if(c&&!pending)asked=false;
  const request=pending&&{from:pending.from,speech:pending.speech,actions:pendingActions(s,pending),directive:pending.directive,room:pending.room};
  const voices=!hear?[]:[...new Set([...(request?.speech?[request.from]:[]),...a.memory.filter(e=>e.kind==='say'&&e.turn===s.turn&&e.from!==a.id&&s.people[e.from]).map(e=>e.from)])];
  const heard=voices.filter(id=>s.people[id]&&!nearby.some(b=>b.id===id)).map(id=>({
    id,name:identity(s,s.people[id]),...(c&&!c.on.relations?{}:feelings(s,a,id,c))
  }));
  const rooms=zones(s);
  const hint=request&&matchAction(s,[request.actions,request.speech].join(' '));
  const catalog=Object.entries(s.catalog.actions).sort(([,a],[,b])=>Number(b===hint)-Number(a===hint));
  const pov=s.people[mainId(s)];
  const own=a.memory.filter(e=>e.from===a.id&&e.turn>=s.turn-2);
  const lastWords=own.findLastIndex(e=>e.kind==='say');
  const active=activityState(s,a);
  // Give silent observations, unaddressed turns and replies distinct defaults.
  const direct=!!asked&&(pending?.directed!==false||!!pending?.directive);
  const continueScene=!!c?.flags.aiOnWait&&!request&&!s.people[s.controlled].acted;
  const turnFocus=request&&!direct?'You noticed this nearby. You were not singled out. Stay quiet unless personally involved.':
    request?.speech?'Respond to what reached you. Act on the request if you agree.':
    request?.actions?'You witnessed an action. Prefer a physical response.':
    active?.status==='active'?'Advance the shared activity with one concrete move.':
    a.plan?'Continue or reconsider the route quietly.':
    continueScene?
    'Continue the scene from what you personally perceived. Take a concrete action or speak in character. Do not invent a request or repeat the last exchange.':
    'Pursue your own goal. No one needs a courtesy reply.';
  const recentTalk=lastWords>=0&&!own.slice(lastWords+1).some(e=>e.kind==='act');

  const view={worldContext:s.worldContext||'',clock:clock(s),vision:vision.mode==='advanced'?vision:{mode:vision.mode},turnFocus,
    performance:recentTalk?'Your last contribution was speech. Change something physically before speaking again.':'Show a choice in action. Silence is fine.',
    perspective:{mainCharacter:pov.id,name:identity(s,pov),pronoun:'you',controlled:s.controlled},
    self:card(s,a,lore),place:locationName(s,a),rooms:rooms.map(r=>r.name),
    roomGuide:rooms.map(({name,description})=>({name,description})),
    controlled:s.controlled,pace:s.options.pace,tone:s.options.tone,request,possibleDestination:request?.directive?request.room:request&&invitation(s,request.speech||request.actions)?.name,
    actionCatalog:catalog.map(([id,{name,desc,duration,range,self}])=>({id,name,desc,duration,range,self})),
    currentAction:s.activities?.find(pair=>pair.ids.includes(a.id))?.definition,
    activity:active,latestInstruction:request?.directive||interruption(request?.speech||''),
    commitment:a.task,route:a.plan,variation:s.retry,direction:short(s.direction,800),
    voices,heard:heard.length?heard:undefined,
    notes:short(s.notes,1800),pinned:short(a.pins,2000),recall:c?[]:recall(a).map(f=>({text:factText(s,f),turn:f.turn})),sitting:a.seated,turn:s.turn,position:[a.x,a.y],movement:remaining(a,s),
    directlyAddressed:direct,nearby,objects:seen,history:c&&!c.on.history?[]:a.memory.slice(c?-32:-12).map(({id,pov,...e})=>({...e,previousPOV:pov&&pov!==mainId(s)?pov:undefined,
      name:s.people[e.from]?identity(s,s.people[e.from]):e.name,text:short(eventText(s,{...e,pov}),1300)})),
    allowedEffects:check&&!a.locked.effects?Object.entries(s.catalog.effects).map(([id,v])=>[id,v.desc]):[]};
  if(!c||c.on.activity)view.activeActions=activityList(s,a);
  if(s.options.allowControl&&nearby.some(b=>b.id===s.controlled))view.playerResponse=s.controlled;
  if(s.options.rp){
    view.narration=narrator(s,a);
    // Only self supplies a voice example. Another person's card can provide
    // background but must not become a competing demonstration of dialogue.
    for(const other of nearby)if(other.characterDescription)delete other.characterDescription.exampleDialogue;
  }
  if(s.options.rp==='god'&&s.controlled===a.id)view.godKnowledge=godKnowledge(s,a);
  if(continueScene){
    view.continueScene=true;
    view.performance='Give one fresh, observable beat. Dialogue is optional.';
  }
  if(c?.on.relations)for(const d of Object.values(s.catalog.feelings||{})){
    if([...nearby,...heard].some(b=>Object.hasOwn(b.attitude,d.name)))(view.feelingGuide??={})[d.name]=meaning(d);
  }
  return c?sceneV2(s,a,c,view):view;
}
export async function choose(config,s,a,asked,check,signal){
  const c=config.director?.version===2?config.director:null;
  let view=perception(s,a,asked,check,c);
  const v=await request({...config,inspect:payload=>{
    view=payload.view;config.inspect?.(payload,a);
  }},rules,view,signal,true);
  // An unusable command should not discard the rest of the round. Only
  // resolve identifiers supplied to this model, never a hidden world lookup.
  const known=[...view.nearby,...(view.heard||[])];
  const resolve=value=>{
    const name=short(value,128).toLowerCase();
    if(!name)return '';
    const hits=known.filter(b=>b.name.toLowerCase()===name);
    return known.find(b=>b.id.toLowerCase()===name)?.id||(hits.length===1?hits[0].id:'');
  };
  if(view.narration){
    const speakers=[view.self,...known];
    const who=label=>speakers.find(b=>b.id===label||b.name.toLowerCase()===label.toLowerCase());
    const declared=who(short(v.actorId)||short(v.speaker));
    if(declared&&declared.id!==a.id)throw Error('Model replied as another character. Retry the turn.');
    for(const key of ['say','beat','after','act','reply','narration','behavior']){
      if(typeof v[key]!=='string')continue;
      const label=v[key].match(/^\s*([^:\n]{1,48}):\s*/);
      const named=label&&who(label[1].trim());
      if(!named)continue;
      if(named.id!==a.id)throw Error('Model used another character’s speaker label. Retry the turn.');
      v[key]=v[key].slice(label[0].length);
    }
  }
  const cmd=short(v.action,32).toLowerCase();
  const allowed=['self','wait','face','approach','away','hug','sit','stand','eat','exit','visit','use','cancel','interact','end'];
  if(c?.on.inventory)allowed.push('give','consume');
  const action=allowed.includes(cmd)?cmd:'wait';
  const target=resolve(v.target||view.request?.from||view.activity?.with);
  const present=id=>view.nearby.some(b=>b.id===id);
  const plan={action,target,...modelReply(v),
    mood:short(v.mood,48),remember:short(v.remember,220),
    accept:typeof v.accept==='boolean'?v.accept:undefined,goal:short(v.goal,180),nextGoal:short(v.nextGoal,180),
    effect:view.allowedEffects.some(([id])=>id===v.effect)?v.effect:''};
  if(s.options.rp){
    for(const part of plan.parts)if(part.kind==='act')part.text=restrictBeat(s,a,fixNarration(s,a,part.text));
    plan.parts=plan.parts.filter(p=>p.text);
    plan.act=plan.parts.filter(p=>p.kind==='act').map(p=>p.text).join(' ');
    const response=playerResponse(s,a,v,view);
    if(response)plan.playerResponse=response;
  }
  if(c){
    Object.assign(plan,proposal(v,c,view));
    plan.remember='';
    if(v.remember&&!plan.memory&&c.on.memory&&c.flags.journal&&c.flags.episode)
      plan.memory={kind:'episode',text:short(v.remember,220),importance:50,confidence:70};
    if(!c.flags.mood)plan.mood='';
    if(!c.on.intentions)plan.goal=plan.nextGoal='';
    if(!allowed.includes(cmd))plan.rejection='Unknown command';
    if(['give','consume'].includes(action)&&(!plan.item||action==='give'&&!present(target)))
      return {...plan,action:'wait',rejection:'Missing item or recipient'};
  }
  const other=resolve(v.relationship?.target);
  if((!c||c.on.relations&&c.flags.bonds)&&present(other)&&v.relationship?.delta){
    const delta=Object.fromEntries(Object.keys(view.nearby.find(b=>b.id===other).attitude).filter(k=>Number.isInteger(v.relationship.delta[k])).map(k=>[k,v.relationship.delta[k]]));
    plan.relationship={target:other,delta,...(c&&short(v.relationship.reason)?{reason:short(v.relationship.reason,180)}:{})};
  }
  const face=short(v.facing,12).toUpperCase();
  if(Object.hasOwn(bearings,face))plan.facing=face;
  const source=target?s.people[target]:null;
  const localVoice=source?.node===a.node&&view.voices.includes(target);
  const hold=()=>({...plan,action:'wait',...(c?{rejection:'Unavailable '+action+' target, verb or activity'}:{})});
  const selected=view.actionCatalog.find(o=>o.id===v.actionId);
  if(action==='self'||action==='interact'&&selected?.self){
    if(!selected)return hold();
    return {...plan,action:'self',target:'',label:selected.name,definition:{...s.catalog.actions[selected.id],self:true}};
  }
  if(action==='end'&&v.activityKey){
    if(!view.activeActions?.some(o=>o.key===v.activityKey))return hold();
    plan.activityKey=v.activityKey;
  }
  if(action==='face'&&!plan.facing){
    if(!source||source.node!==a.node)return hold();
    plan.facing=direction(a,source);
  }
  if(['approach','away','hug','interact'].includes(action)&&!present(target)){
    if(localVoice){
      plan.facing=direction(a,source);
      if(action==='approach'&&view.latestInstruction==='recall'&&target===view.request?.from)return plan;
    }
    return hold();
  }
  if(action==='interact'){
    const entry=view.actionCatalog.find(o=>o.id===v.actionId);
    if(v.actionId&&!entry)return hold();
    const label=entry?.name||actionName(v.label);
    if(!label)return hold();
    try{
      const definition=entry?s.catalog.actions[entry.id]:namedAction(s,label)||temporaryAction(label,{
        range:v.range,duration:v.duration,desc:short(v.description||v.desc,500),aliases:short(v.aliases,240)});
      plan.label=definition.name;plan.definition={...definition};
    }catch{return hold()}
  }
  if(action==='end'&&!['active','approaching'].includes(view.activity?.status))return hold();
  if(action==='visit'||action==='use'){
    const room=view.rooms?.find(r=>r.toLowerCase()===short(v.room).toLowerCase());
    if(action==='visit'&&room)plan.room=room;
    else{
      const obj=view.objects.find(o=>o.ref===v.objectRef);
      if(!obj)return hold();
      if(action==='use'){
        if(!obj.verbs?.includes(v.verb))return hold();
        plan.verb=v.verb;
      }
      [plan.x,plan.y]=obj.ref.split(',').map(Number);plan.object=obj.kind;
    }
  }
  return plan;
}
export async function fill(config,s,a,section,signal){
  if(a.locked[section]||!a.include&&!a.memory.length)return 0;
  const defs=s.catalog[section];
  const options=defs?Object.entries(defs).map(([id,o])=>[id,o.name,o.desc,o.slot]):[];
  const found=await request(config,'Use characterDescription and witnessed events as evidence. Return just JSON. For profile give {"name":"","age":"","height":"","weight":""} in years, cm and kg. Otherwise give {"ids":[]} with matching option IDs only. Never invent missing details.',
    {section,character:card(s,a),events:a.memory.slice(-6),options},signal);
  let changes=0;
  if(section==='profile'){
    for(const k of ['name','age','height','weight'])if(!a[k]&&found[k]){
      const val=k==='name'?short(found[k],24):Math.trunc(Number(found[k]));
      if(k==='name'?!!val:val>0&&val<1000){a[k]=val;changes++}
    }
  } else if(Array.isArray(found.ids)){
    for(const id of found.ids){
      if(typeof id!=='string'||!Object.hasOwn(defs,id))continue;
      if(section==='clothes'){
        const slot=defs[id].slot;if(a.gear[slot])continue;
        a.gear[slot]=id;
      }else{
        if(a[section].some(v=>v.id===id))continue;
        if(section==='effects')addEffect(s,a,id);
        else a.perks.push({id,tier:1,mode:'Active'});
      }
      changes++;
    }
  }
  return changes;
}
