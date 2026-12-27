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
export const native=k=>k==='kobold'||k==='horde';
export function supported(provider,type){
  if(type==='native')return native(provider);
  if(type==='sampler')return native(provider)||['openrouter','completion','custom','nano','together'].includes(provider);
  if(type==='chat')return !native(provider);
  return true;
}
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
function fit(system,template,data,budget){
  let view=data;
  const render=()=>template.replace(sceneTemplate,()=>JSON.stringify(view));
  let input=render();
  const cost=()=>estimate(system+'\nScene data\n'+input+'\nJSON response\n');
  const before=cost();
  if(before>budget&&data?.self){
    view=structuredClone(data);
    // Keep all names but drop clothing descriptions for background actors first.
    const focus=view.request?.from||view.activity?.with||view.controlled;
    for(const b of view.nearby)if(b.id!==focus){
      for(const item of Object.values(b.clothing||{}))delete item.detail;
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
    const [x,y]=view.position;
    const dist=o=>{const [i,j]=o.ref.split(',').map(Number);return Math.abs(i-x)+Math.abs(j-y)};
    const priority=o=>o.verbs?.length||['chair','table','sofa'].includes(o.kind)?0:1;
    view.objects.sort((a,b)=>priority(a)-priority(b)||dist(a)-dist(b));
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
  }
  const tokens=cost();
  if(tokens>budget)throw Error('Context too small. Increase Max context or lower Max output.');
  return {input,tokens,trimmed:tokens<before,view};
}
export function prepare(c,system,data,roleplay=false){
  const k=c.provider,opts=optionsFrom(c.generation||{});
  if(roleplay)system=(opts.systemPrompt||rules)+'\n\n'+actionRequirement;
  const thinking=['openrouter','nano'].includes(k)&&['low','medium','high'].includes(c.effort);
  const limit=opts.context??(thinking?({low:8192,medium:12288,high:16384})[c.effort]:8192);
  const output=opts.maxTokens??(thinking?{low:1800,medium:3200,high:5200}[c.effort]:k==='horde'?440:k==='kobold'?560:620);
  const template=roleplay&&opts.rawPrompt||sceneTemplate;
  if(roleplay&&data?.self)data={...data,replyStyle:replyStyles[opts.replyStyle||'detailed']};
  const {input,tokens,trimmed,view}=fit(system,template,data,limit-output);
  const prompt=system+'\nScene data\n'+input+'\nJSON response\n';
  const sampling={};
  for(const [id,,,,,type] of parameters){
    if(['context','maxTokens'].includes(id)||!supported(k,type)||opts[id]==null||id==='seed'&&opts.seed===-1)continue;
    const key=id==='rep_pen'&&!native(k)?'repetition_penalty':id;
    sampling[key]=opts[id];
  }
  if(opts.stops)sampling[native(k)?'stop_sequence':'stop']=opts.stops.split(/\r?\n/).filter(Boolean);
  let body;
  if(native(k)){
    const params={max_length:output,max_context_length:limit,temperature:.7,...sampling};
    body=k==='horde'?{prompt,models:c.model?[c.model]:[],params:{...params,n:1}}:{prompt,...params};
  }else{
    body={model:c.model,stream:false,max_tokens:output,...sampling};
    if(k==='completion')body.prompt=prompt;
    else body.messages=[{role:'system',content:system},{role:'user',content:input}];
    if(thinking)body.reasoning={effort:c.effort,exclude:true};
  }
  return {body,tokens,limit,output,trimmed,view};
}
