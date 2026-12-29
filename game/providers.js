import {prepare} from './generation.js';
// Adapted from the vChat provider adapters in this repository's original source.
export const providers={
  openrouter:['OpenRouter','https://openrouter.ai/api/v1'],
  nano:['NanoGPT','https://nano-gpt.com/api/v1'],
  openai:['OpenAI','https://api.openai.com/v1'],
  gemini:['Gemini','https://generativelanguage.googleapis.com/v1beta/openai'],
  groq:['Groq','https://api.groq.com/openai/v1'],
  mistral:['Mistral','https://api.mistral.ai/v1'],
  deepseek:['DeepSeek','https://api.deepseek.com/v1'],
  together:['Together AI','https://api.together.xyz/v1'],
  kobold:['KoboldCpp','http://127.0.0.1:5001'],
  horde:['AI Horde','https://aihorde.net'],
  completion:['OpenAI-compatible text','http://127.0.0.1:1234/v1'],
  custom:['Custom chat completions','http://127.0.0.1:1234/v1']
};
export const defaults={provider:'openrouter',url:providers.openrouter[1],key:'',model:'',effort:'default'};
export function base(url){
  const u=new URL(url);
  if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||
   u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Use HTTPS or a local server.');
  return u.href.replace(/\/+$/,'').replace(/\/(?:(?:chat\/)?completions|models)$/i,'');
}
export function endpoint(url){return base(url)+'/chat/completions'}
function options(c,signal,body){
  const headers={};
  if(c.provider==='horde'){
    headers.apikey=c.key||'0000000000';headers['Client-Agent']='vTavern:2.0:local';
  }else if(c.key)headers.Authorization='Bearer '+c.key;
  if(body)headers['Content-Type']='application/json';
  return {signal,headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error'};
}
// Provider errors can quote entire private requests. Surface only a local
// diagnosis and recognized option names, including Gemini's nested fields.
function rejection(detail){
  const text=detail.replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase();
  if(/api[ _-]?key|unauthenticated|invalid credential|permission denied/.test(text))return 'credentials';
  if(/quota|rate limit|insufficient credit/.test(text))return 'quota';
  if(/safety|blocked|content.filter|policy violation/.test(text))return 'blocked';
  if(/model.{0,90}(?:not found|does not exist|not available)|unknown model|invalid model/.test(text))return 'model';
  if(/context[_ ](?:window|length|limit)|too many (?:input )?tokens|(?:input|prompt).{0,80}(?:too long|too large|exceeds|token limit)|maximum number of tokens allowed/.test(text))return 'context';
  if(/unsupported|not support|not permitted|not allowed|unrecognized|unknown (?:name|field|parameter|argument)|extra_forbidden|only (?:the )?default|not available|invalid|must be|cannot be set/.test(text)){
    if(/thinking[_ .]?(?:config|level|budget)|reasoning[_ .]?effort/.test(text))return 'reasoning_effort';
    if(/stop_sequences?/.test(text))return 'stop';
    const field=text.match(/\b(max_completion_tokens|max_tokens|temperature|top_p|top_k|min_p|repetition_penalty|frequency_penalty|presence_penalty|random_seed|seed|stop|reasoning|thinking)\b/);
    if(field)return field[1];
    if(/invalid[_ ]argument|argument.{0,12}invalid|invalid generation[_ ]config/.test(text))return 'parameters';
  }
  return '';
}
const diagnoses={
  credentials:'Check your API key and access.',quota:'Check provider quota or credit.',
  model:'Check the model ID and endpoint.',blocked:'The provider declined this request.',
  context:'Input too long. Reduce context, history or memory limits.',
  parameters:'Invalid generation options. Check Thinking effort and model parameters.'
};
async function json(url,init){
  const response=await fetch(url,init);
  if(!response.ok){
    const hint={400:'Check the model and parameters.',401:'Check your API key.',402:'Check provider credit.',403:'Check model access.',404:'Check the endpoint and model ID.',429:'Rate or quota limit reached.',502:'Provider gateway failed.',503:'Service unavailable.'};
    let rejected='';
    if(response.status===400||response.status===422){
      const raw=(await response.text().catch(()=>'')).slice(0,12000);
      rejected=rejection(raw);
      if(response.status===400&&/^(?:bad request|\{\})?$/i.test(raw.trim()))rejected='parameters';
    }
    const hintText=diagnoses[rejected]||(rejected?'Check '+rejected+'.':hint[response.status]||'Request rejected.');
    throw Object.assign(Error('Provider HTTP '+response.status+' · '+hintText),{rejected});
  }
  const data=await response.json();
  if(data?.error){
    const raw=String(data.error.code??data.code??'');
    const code=/^\d{3}$/.test(raw)?raw:'AI_ERROR';
    throw Error('Provider '+code+' · Request rejected. Check model access, quota and settings.');
  }
  return data;
}
const catalogs=new Map();
export function modelMetadata(c,saved={}){
  const name=(c.model||'').trim(),url=(c.url||'').trim();
  const row=catalogs.get(c.provider+'\n'+url)?.get(name);
  if(row)return row;
  if(c.provider===saved.provider&&url===saved.url&&name===saved.model)return saved.capabilities;
}
const limit=n=>Number.isSafeInteger(n)&&n>0?n:undefined;
export async function listModels(c,signal=AbortSignal.timeout(16000)){
  const k=c.provider;
  const path=k==='horde'?'/api/v2/status/models?type=text':k==='kobold'?'/api/v1/model':'/models';
  const data=await json(base(c.url)+path,options(c,signal));
  const rows=k==='kobold'?[data.result]:data.data||data.models||data;
  if(!Array.isArray(rows))throw Error('Invalid model list.');
  const models=new Map();
  for(const row of rows){
    const model=typeof row==='string'?row:row?.id||row?.name;
    if(typeof model!=='string'||!model.trim()||row.capabilities?.completion_chat===false)continue;
    if(k==='openai'&&/^(?:text-embedding|whisper|tts-|dall-e|gpt-image|sora|omni-moderation|babbage-|davinci-)|-(?:realtime|transcribe|tts|image|deep-research|codex)(?:-|$)/i.test(model))continue;
    if(k==='gemini'&&Array.isArray(row.supportedGenerationMethods)&&!row.supportedGenerationMethods.includes('generateContent'))continue;
    const modalities=row.architecture?.output_modalities;
    if(Array.isArray(modalities)&&!modalities.includes('text'))continue;
    const params=row.supported_parameters;
    models.set(model.trim(),{
      params:Array.isArray(params)?params.filter(x=>typeof x==='string'):undefined,
      context:limit(row.context_length)||limit(row.context_window)||limit(row.max_context_length),
      output:limit(row.top_provider?.max_completion_tokens)||limit(row.max_completion_tokens)||limit(row.outputTokenLimit)
    });
  }
  catalogs.set(k+'\n'+c.url.trim(),models);
  const ids=[...models.keys()];
  if(!ids.length)throw Error('No models found.');
  return [...new Set(ids)].sort((a,b)=>a.localeCompare(b));
}
async function horde(c,body,signal){
  const root=base(c.url)+'/api/v2/generate/text/';
  const job=await json(root+'async',options(c,signal,body));
  if(!job.id)throw Error('No job ID');
  const url=root+'status/'+encodeURIComponent(job.id);
  try{
    while(true){
      signal.throwIfAborted();
      const status=await json(url,options(c,signal));
      if(status.faulted)throw Error('Generation failed');
      if(status.done)return status.generations?.[0]?.text;
      await new Promise(resolve=>setTimeout(resolve,1400));
    }
  }finally{
    if(signal.aborted)fetch(url,{...options(c,AbortSignal.timeout(3000)),method:'DELETE'}).catch(()=>{});
  }
}
export function configured(c){
  return !!c.model?.trim()||['horde','kobold'].includes(c.provider);
}
export function errorMessage(err){
  if(err?.name==='TimeoutError')return 'TIMEOUT · Provider did not respond in time.';
  if(err instanceof SyntaxError)return 'INVALID_JSON · The provider returned incomplete or invalid JSON. Check the output limit.';
  if(err instanceof TypeError)return 'NETWORK · Check the endpoint, network and browser access.';
  const msg=err?.message||'Request failed.';
  return msg.startsWith('Provider ')?msg:'AI_ERROR · '+msg.slice(0,200);
}
// Retry a rejected request at most once, without mutating the user's
// settings. A smaller prompt is rebuilt from the same actor's filtered data.
function correction(c,payload,key,system,roleplay,prose){
  const {body,view}=payload;
  if(!key||Object.hasOwn(diagnoses,key)&&key!=='parameters'&&key!=='context')return;
  const gemini=c.provider==='gemini'||/gemini[-_ ]?4/i.test(c.model||'');
  if(key==='context'&&(roleplay||prose)){
    const compact=structuredClone(view);
    if(roleplay){
      compact.history=compact.history.slice(-3);
      compact.recall=compact.recall.slice(0,2);
      compact.objects=compact.objects.slice(0,6);
      compact.actionCatalog=compact.actionCatalog.slice(0,4);
      delete compact.roomGuide;
      for(const b of compact.nearby)delete b.characterDescription;
      const bio=compact.self.characterDescription;
      if(bio)for(const field of ['description','personality','mannerisms','exampleDialogue']){
        if(bio[field])bio[field]=bio[field].slice(0,360);
      }
    }else{
      compact.recent=compact.recent.slice(-3);
      if(compact.godKnowledge)compact.godKnowledge=compact.godKnowledge.map(({id,name,goal,mood})=>({id,name,goal,mood}));
    }
    const retry=prepare(c,system,compact,roleplay,prose);
    if(retry.tokens>=payload.tokens)return;
    return {...retry,trimmed:true,corrected:key};
  }
  const next={...body};
  if(gemini&&key==='parameters'){
    // Some compatible gateways send only INVALID_ARGUMENT. Keep model,
    // messages, output cap, stop sequences and stream mode unchanged.
    const optional=['reasoning','reasoning_effort','thinking','temperature','top_p','top_k','min_p',
      'repetition_penalty','frequency_penalty','presence_penalty','seed'];
    if(!optional.some(k=>Object.hasOwn(body,k)))return;
    for(const k of optional)delete next[k];
  }else if(['thinking','reasoning_effort','reasoning'].includes(key)){
    if(!body.thinking&&!body.reasoning_effort&&!body.reasoning)return;
    delete next.thinking;delete next.reasoning_effort;delete next.reasoning;
  }else{
    if(!Object.hasOwn(body,key))return;
    delete next[key];
    if(key==='max_tokens'||key==='max_completion_tokens')
      next[key==='max_tokens'?'max_completion_tokens':'max_tokens']=body[key];
  }
  return {...payload,body:next,corrected:key};
}
// Continue is free-form prose. Accept the previous single-field envelope too,
// including legacy replies with unescaped dialogue quotes or literal line breaks.
function continuation(fenced){
  if(!fenced.startsWith('{')&&!fenced.startsWith('['))return fenced;
  let parsed;
  try{parsed=JSON.parse(fenced)}
  catch{
    const legacy=fenced.match(/^\{\s*"(?:suffix|continuation|text)"\s*:\s*"([\s\S]*)"\s*[,]?\s*\}$/i);
    if(legacy&&!/"\s*,\s*"[^"]+"\s*:/.test(legacy[1]))return legacy[1].replace(/\\(["\\nrt])/g,(_,c)=>({n:'\n',r:'\r',t:'\t'}[c]??c));
  }
  for(const key of ['suffix','continuation','text']){
    if(typeof parsed?.[key]==='string')return parsed[key];
  }
  if(!parsed&&fenced.startsWith('[')&&!/^\[\s*[{"]/.test(fenced))return fenced;
  throw Error('Incomplete continuation. Your draft is unchanged.');
}
function decode(answer,roleplay,prose){
  if(typeof answer!=='string'||!answer.trim())throw Error('Empty model response. Check Max output and Thinking effort.');
  const text=answer.replace(/<think>[\s\S]*?<\/think>/gi,'').trim().replace(/^\x60{3}(?:json|text|plaintext|markdown|md)?\s*|\s*\x60{3}$/gi,'').trim();
  if(!text||/<\/?think>/i.test(text))throw Error('Incomplete reply. Increase Max output or reduce Thinking effort.');
  if(prose)return continuation(text);
  if(roleplay&&!/[{}]/.test(text)&&!text.startsWith('[')&&!text.startsWith('\x60')){
    if(/^(?:no (?:sight|action)|target out of sight|wait|none)[.!]?$/i.test(text))return {action:'wait'};
    return {action:'wait',reply:text};
  }
  const out=JSON.parse(text);
  if(!out||typeof out!=='object'||Array.isArray(out))throw Error('Expected a JSON object');
  return out;
}
export const requestProse=(c,system,data,signal)=>generate(c,system,data,signal,false,true);
export const request=(c,system,data,signal,roleplay=false)=>generate(c,system,data,signal,roleplay,false);
async function generate(c,system,data,abort=new AbortController().signal,roleplay,prose){
  const k=c.provider,signal=AbortSignal.any([abort,AbortSignal.timeout(k==='horde'||['high','max'].includes(c.effort)?90000:45000)]);
  const payload=prepare(c,system,data,roleplay,prose);
  const {body}=payload;
  if(roleplay){
    c.reserve?.(payload);
    c.inspect?.(payload);
  }
  const start=performance.now();
  let usage;
  let answer;
  if(k==='horde')answer=await horde(c,body,signal);
  else if(k==='kobold'){
    const response=await json(base(c.url)+'/api/v1/generate',options(c,signal,body));
    answer=response.results?.[0]?.text;
  }else{
    const text=k==='completion';
    const url=text?base(c.url)+'/completions':endpoint(c.url);
    let response;
    try{response=await json(url,options(c,signal,body))}
    catch(err){
      const revised=correction(c,payload,err.rejected,system,roleplay,prose);
      if(!revised)throw err;
      if(roleplay)c.inspect?.(revised);
      response=await json(url,options(c,signal,revised.body));
    }
    usage=response.usage;
    const choice=response.choices?.[0];
    if(choice?.finish_reason==='length')throw Error('Output truncated. Raise Max output or reduce Thinking effort.');
    if(choice?.message?.refusal||choice?.finish_reason==='content_filter')throw Error('The provider declined this request.');
    answer=text?choice?.text:choice?.message?.content;
    if(Array.isArray(answer))answer=answer.filter(p=>p?.type==='text'||p?.type==='output_text').map(p=>p.text).join('');
  }
  const result=decode(answer,roleplay,prose);
  if(roleplay&&c.received){
    const allowed=['action','beat','sound','say','after','reply','act','target','verb','room','objectRef','actionId','label','item','facing','accept','goal','nextGoal','remember','effect','relationship','needChanges','playerResponse','mood','intention','thought','memory','shareRumor'];
    c.received({response:Object.fromEntries(allowed.filter(k=>Object.hasOwn(result,k)).map(k=>[k,result[k]])),
      latencyMs:Math.round(performance.now()-start),inputTokens:limit(usage?.prompt_tokens),outputTokens:limit(usage?.completion_tokens)});
  }
  return result;
}
