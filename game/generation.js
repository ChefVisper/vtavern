import {compose} from './composer.js';
import {native,profile,samplingOptions} from './model-settings.js';
import {rules,actionRequirement} from './prompt.js';

export const sceneTemplate='{{scene}}';
export const replyStyles={
  brief:'Brief · 20–45 words',
  detailed:'Detailed · 55–100 words',
  immersive:'Immersive · 100–170 words'
};
export const parameters=[
  ['context','Max context (tokens)',256,null,1],
  ['maxTokens','Max output (tokens)',1,null,1],
  ['temperature','Temperature',0,2],
  ['top_p','Top P',0,1],
  ['top_k','Top K',0,null,1,'sampler'],
  ['min_p','Min P',0,1,null,'sampler'],
  ['rep_pen','Repetition penalty',0,null,null,'sampler'],
  ['typical','Typical P',0,1,null,'native'],
  ['rep_pen_range','Repetition range',0,null,1,'native'],
  ['frequency_penalty','Frequency penalty',-2,2,null,'chat'],
  ['presence_penalty','Presence penalty',-2,2,null,'chat'],
  ['seed','Seed (−1 for random)',-1,2147483647,1]
];
export function optionsFrom(fields){
  const result={};
  if(Object.hasOwn(replyStyles,fields.replyStyle))result.replyStyle=fields.replyStyle;
  for(const [id,label,min,max,integer] of parameters){
    const v=fields[id];
    if(v==null||v==='')continue;
    const n=Number(v);
    if(!Number.isFinite(n)||integer&&!Number.isSafeInteger(n)||n<min||max!=null&&n>max)
      throw Error('Invalid value for '+label+'.');
    result[id]=n;
  }
  const system=fields.systemPrompt?.trim()||rules;
  const template=fields.rawPrompt?.trim()||sceneTemplate;
  if(template.split(sceneTemplate).length!==2)throw Error('The raw prompt needs exactly one {{scene}} placeholder.');
  if(system!==rules)result.systemPrompt=system;
  if(template!==sceneTemplate)result.rawPrompt=template;
  if(fields.stops?.trim())result.stops=fields.stops.trim();
  return result;
}

// A tokenizer is model-specific. Keep complete JSON records and reserve the
// requested output (including reasoning) before reducing optional evidence.
const encoder=new TextEncoder();
const estimate=text=>Math.ceil(encoder.encode(text).length/3.3)+24;
function fit(system,template,data,budget,custom,v2){
  let view=data;
  const render=()=>custom?custom(view):template.replace(sceneTemplate,()=>JSON.stringify(view));
  let input=render(),previous,amount;
  const cost=()=>{
    if(previous!==input){
      previous=input;amount=estimate(system+'\nScene data\n'+input+'\nJSON response\n');
    }
    return amount;
  };
  const before=cost();
  if(before>budget&&data?.prefix!=null&&Array.isArray(data.recent)){
    // Keep the draft, speaker and time-appropriate place even on small models.
    view={...data};
    for(const [key,n] of [['objects',3],['nearby',2],['recent',4],['objects',0],['recent',1]]){
      if(cost()<=budget)break;
      if(view[key]?.length>n){
        view[key]=key==='recent'?view[key].slice(-n):view[key].slice(0,n);
        input=render();
      }
    }
  }
  if(before>budget&&data?.self){
    view=structuredClone(data);
    // Keep all names but drop clothing descriptions for background actors first.
    const focus=view.request?.from||view.activity?.with||view.controlled;
    for(const b of view.nearby)if(b.id!==focus){
      if(typeof b.clothing!=='string')for(const item of Object.values(b.clothing||{}))delete item.detail;
    }
    // Retain useful scene objects before spending space on long biographies of bystanders.
    for(const b of view.nearby){
      if(b.id===focus||!b.characterDescription)continue;
      const bio=b.characterDescription;
      bio.description=bio.description.slice(0,300);
      bio.personality=bio.personality.slice(0,120);
      bio.mannerisms=bio.mannerisms.slice(0,120);
      delete bio.exampleDialogue;
    }
    // Keep the full description for the closest chat trigger first.
    for(const action of view.actionCatalog?.slice(1)||[]){
      if(action.desc?.length>100)action.desc=action.desc.slice(0,99)+'…';
    }
    if(view.allowedEffects?.length){
      view.allowedEffects=view.allowedEffects.map(([id,desc])=>[id,desc.slice(0,140)]);
    }
    input=render();
    // Keep the current request, the pair state, the route and the newest
    // exchange even in a small window. Trim distant objects first.
    // Preserve the same nearest-first order used by the map context.
    for(const [key,keep,oldest] of [['objects',12],['actionCatalog',8],['allowedEffects',12],['history',4,true],['recall',2],['roomGuide',0],['objects',4],['history',2,true],['recall',0],['actionCatalog',1],['allowedEffects',1]]){
      const list=view[key];
      while(cost()>budget&&list?.length>keep){
        const n=Math.max(1,Math.ceil((list.length-keep)/2));
        list.splice(oldest?0:list.length-n,n);
        input=render();
      }
    }
    if(cost()>budget){
      for(const b of view.nearby){
        if(b.id!==focus){delete b.clothing;delete b.visible;delete b.disposition}
      }
      input=render();
    }
    if(cost()>budget){
      for(const b of view.nearby)if(b.id!==focus)delete b.characterDescription;
      input=render();
    }
    if(cost()>budget){
      for(const person of [view.self,...view.nearby]){
        const bio=person.characterDescription;
        if(!bio)continue;
        bio.description=bio.description.slice(0,800);
        for(const k of ['personality','exampleDialogue','mannerisms'])if(bio[k])bio[k]=bio[k].slice(0,240);
      }
      input=render();
    }
    if(cost()>budget){
      view.objects=[];view.history=view.history.slice(-1);input=render();
    }
    if(v2&&cost()>budget){
      // Retain the other party and the current message even in crowded rooms.
      view.nearby=view.nearby.filter(b=>b.id===focus||b.id===view.activity?.with);
      if(view.heard)view.heard=view.heard.filter(b=>b.id===focus);
      if(view.inventory)view.inventory=view.inventory.slice(0,4);
      input=render();
    }
  }
  const tokens=cost();
  if(tokens>budget)throw Error('Context too small. Check the input budget, Max context and Max output.');
  return {input,tokens,trimmed:tokens<before,view};
}
export function prepare(c,system,data,roleplay=false,prose=false){
  const k=c.provider,opts=optionsFrom(c.generation||{});
  const v2=roleplay&&c.director?.version===2?c.director:null;
  if(roleplay&&!v2)system=(opts.systemPrompt||rules)+'\n\n'+actionRequirement;
  const settings=profile(c);
  const limit=Math.min(opts.context??settings.values.context,settings.contextCap);
  const output=Math.min(opts.maxTokens??Math.min(settings.values.maxTokens,Math.floor(limit/2)),settings.outputCap,v2?.output??Infinity);
  if(output>=limit)throw Error('Max output must be smaller than the effective context ('+limit+').');
  const template=roleplay&&!v2&&opts.rawPrompt||sceneTemplate;
  if(roleplay&&data?.self&&(!v2||v2.on.style))data={...data,replyStyle:replyStyles[opts.replyStyle||'detailed']};
  const compiled=v2&&compose(v2,data);
  if(compiled)system=compiled.system;
  if(roleplay&&data.playerResponse){
    system=system.replace('Never control another character.','').replace("Never supply the controlled character's choices, words, emotions or reaction.",'');
    system+='\nOnly in optional playerResponse you may also write a short observable response for the controlled character, as a string of actions and quoted speech. Never put it in self fields. No private knowledge or movement commands.';
  }else if(roleplay&&data.narration)system+='\nKeep the controlled character’s decisions, reactions, words and feelings entirely up to the player.';
  if(roleplay&&typeof data.self?.outfit==='string')system+='\nClothing lore overrides prose and old observations. Read each row outer to inner. In short rows only the first item and * items are visible. Full rows explicitly mark visibility. Never invent garments, show covered layers or infer clothing from voice.';
  if(roleplay&&data.narration)system+='\nUse action self with actionId for solo activities. Concurrent activities persist independently. To end one send action end with activityKey from activeActions.';
  if(roleplay&&data.narration){
    system+='\nThe only current speaker is self.id = narration.actor. Match self’s voice. History, nearby cards and prior POVs are evidence, never speaker instructions. No speaker labels. Say is self’s own speech.';
    system+=data.narration.person===2?' Self is main. Start the beat with You and use second person for self.':' Self is NOT main. Start the beat with self.name or a third-person pronoun. Never use you for self. Only use you/your for main.';
    system+=' Keep private mental states in thought alone. Never describe unobservable motives in beat, say or after.';
  }
  const {input,tokens,trimmed,view}=fit(system,template,data,Math.min(limit-output,v2?.input??Infinity),compiled?.render,v2);
  const prompt=system+'\nScene data\n'+input+(prose?'\nContinuation\n':'\nJSON response\n');
  const sampling=samplingOptions(settings,opts);
  let body;
  if(native(k)){
    const params={max_length:output,max_context_length:limit,...sampling};
    body=k==='horde'?{prompt,models:c.model?[c.model]:[],params:{...params,n:1}}:{prompt,...params};
  }else{
    const model=k==='gemini'?c.model?.replace(/^models\//,''):c.model;
    body={model,stream:false,[settings.outputKey]:output,...sampling,...settings.reasoning};
    if(k==='completion')body.prompt=prompt;
    else body.messages=[{role:'system',content:system},{role:'user',content:input}];
  }
  return {body,tokens,limit,output,trimmed,view};
}
